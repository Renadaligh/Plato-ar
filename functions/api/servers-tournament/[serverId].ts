import { sameOrigin } from '../../_auth';
import { body, json, num, str, validId, type Ctx } from '../../_lib';
import { guardServer } from '../../_serversAccess';
import { logAdmin } from '../../_audit';
import { ensureRoster, PLAYER_CAP, type RosterPlayer } from '../../_serversRoster';

export const onRequestGet = async ({ request, env, params }: Ctx) => {
  const g = await guardServer(request, env, params.serverId);
  if (!g.ok) return json({ error: 'forbidden' }, 403);
  await ensureRoster(env);
  const { results } = await env.DB.prepare('SELECT id, plato_id FROM server_roster_players WHERE server_id=? ORDER BY id').bind(params.serverId).all();
  return json(results);
};
export const onRequestPost = async ({ request, env, params }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const server = params.serverId;
  const g = await guardServer(request, env, server);
  if (!g.ok) return json({ error: 'forbidden' }, 403);
  const b = await body(request), action = str(b.action, 20), id = num(b.id);
  if (!['add','edit','delete'].includes(action) || (action !== 'add' && !id)) return json({ error: 'bad_request' }, 400);
  const username = typeof b.username === 'string' ? b.username.trim() : '';
  if (action !== 'delete' && (username.length > 80 || !validId(username))) return json({ error: 'bad_id' }, 400);
  await ensureRoster(env);
  const db = env.DB;
  const row = action === 'add' ? null : await db.prepare('SELECT id, server_id, plato_id FROM server_roster_players WHERE id=? AND server_id=?').bind(id, server).first<RosterPlayer>();
  if (action !== 'add' && !row) return json({ error: 'not_found' }, 404);
  if (action !== 'delete') {
    const duplicate = () => db.prepare('SELECT id FROM server_roster_players WHERE plato_id=? COLLATE NOCASE AND id!=?').bind(username, action === 'add' ? 0 : id).first();
    if (await duplicate()) return json({ error: 'duplicate' }, 409);
    try {
      if (action === 'add') {
        // Capacity check and insertion in one statement, so simultaneous adds cannot exceed the limit.
        const result = await db.prepare('INSERT INTO server_roster_players (server_id, plato_id) SELECT ?, ? WHERE (SELECT count(*) FROM server_roster_players WHERE server_id=?) < ? RETURNING id').bind(server, username, server, PLAYER_CAP).first();
        if (!result) return json({ error: 'full' }, 409);
      } else {
        const result = await db.prepare('UPDATE server_roster_players SET plato_id=? WHERE id=? AND server_id=? RETURNING id').bind(username, id, server).first();
        if (!result) return json({ error: 'not_found' }, 404);
      }
    } catch (e) { if (await duplicate()) return json({ error: 'duplicate' }, 409); throw e; }
  } else {
    await db.prepare('DELETE FROM server_roster_players WHERE id=? AND server_id=?').bind(id, server).run();
  }
  await logAdmin(env, g.who, `servers.editor.${action}`, server, { before: row?.plato_id, after: action === 'delete' ? undefined : username });
  return json({ ok: true });
};
