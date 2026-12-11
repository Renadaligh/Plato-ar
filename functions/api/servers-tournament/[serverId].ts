import { sameOrigin } from '../../_auth';
import { body, json, num, str, validId, type Ctx } from '../../_lib';
import { guardServer } from '../../_serversAccess';
import { logAdmin } from '../../_audit';
import { ensureTeams, TEAM_CAP, type RosterTeam } from '../../_serversRoster';

export const onRequestGet = async ({ request, env, params }: Ctx) => {
  const g = await guardServer(request, env, params.serverId);
  if (!g.ok) return json({ error: 'forbidden' }, 403);
  await ensureTeams(env);
  const { results } = await env.DB.prepare('SELECT id, player1, player2 FROM server_roster_teams WHERE server_id=? ORDER BY id').bind(params.serverId).all();
  return json(results);
};
export const onRequestPost = async ({ request, env, params }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const server = params.serverId;
  const g = await guardServer(request, env, server);
  if (!g.ok) return json({ error: 'forbidden' }, 403);
  const b = await body(request), action = str(b.action, 20), id = num(b.id);
  if (!['add','edit','delete'].includes(action) || (action !== 'add' && !id)) return json({ error: 'bad_request' }, 400);
  const p1 = typeof b.player1 === 'string' ? b.player1.trim() : '';
  const p2 = typeof b.player2 === 'string' ? b.player2.trim() : '';
  if (action !== 'delete' && (!validId(p1) || !validId(p2) || p1.length>80 || p2.length>80)) return json({ error: 'bad_id' }, 400);
  if (action !== 'delete' && p1.toLowerCase() === p2.toLowerCase()) return json({ error: 'duplicate' }, 409);
  await ensureTeams(env);
  const db = env.DB;
  const row = action === 'add' ? null : await db.prepare('SELECT id, server_id, player1, player2 FROM server_roster_teams WHERE id=? AND server_id=?').bind(id, server).first<RosterTeam>();
  if (action !== 'add' && !row) return json({ error: 'not_found' }, 404);
  if (action !== 'delete') {
    // Check both members across all servers in the same SQL statement as the write.
    const clash = 'EXISTS (SELECT 1 FROM server_roster_teams t WHERE t.id!=? AND (t.player1 COLLATE NOCASE IN (?,?) OR t.player2 COLLATE NOCASE IN (?,?)))';
    const args = [action === 'add' ? 0 : id, p1, p2, p1, p2];
    const result = action === 'add' ? await db.prepare(`INSERT INTO server_roster_teams (server_id,player1,player2) SELECT ?,?,? WHERE (SELECT count(*) FROM server_roster_teams WHERE server_id=?) < ? AND NOT ${clash} RETURNING id`).bind(server,p1,p2,server,TEAM_CAP,...args).first() :
      await db.prepare(`UPDATE server_roster_teams SET player1=?,player2=? WHERE id=? AND server_id=? AND NOT ${clash} RETURNING id`).bind(p1,p2,id,server,...args).first();
    if (!result) {
      if (await db.prepare(`SELECT 1 WHERE ${clash}`).bind(...args).first()) return json({ error: 'duplicate' }, 409);
      return json({ error: action === 'add' ? 'full' : 'not_found' }, action === 'add' ? 409 : 404);
    }
  } else {
    await db.prepare('DELETE FROM server_roster_teams WHERE id=? AND server_id=?').bind(id,server).run();
  }
  await logAdmin(env,g.who,`servers.editor.${action}`,server,{ before: row ? [row.player1,row.player2] : undefined, after: action === 'delete' ? undefined : [p1,p2] });
  return json({ ok: true });
};
