import { sameOrigin } from '../../_auth';
import { body, json, num, str, type Ctx } from '../../_lib';
import { guardServer } from '../../_serversAccess';
import { logAdmin } from '../../_audit';

/** The signed-in editor's queue for this one server: pending team sign-ups first. `player1`/`player2` are the
 *  two teammates of that one row's team. */
export const onRequestGet = async ({ request, env, params }: Ctx) => {
  const g = await guardServer(request, env, params.serverId); if (!g.ok) return json({ error: 'forbidden' }, 403);
  try {
    const { results } = await env.DB
      .prepare("SELECT id, player1, player2, status, created_at FROM server_regs WHERE server_id=? ORDER BY (status='pending') DESC, id DESC LIMIT 2000")
      .bind(params.serverId).all();
    return json(results ?? []);
  } catch { return json([]); }
};

/**
 * Body: { action: 'approve' | 'delete', id } for one team sign-up, or { action: 'addAll' | 'removeAll' } for the
 * whole server — same four controls as the bracket tool's own registrants list: approve puts a pending team on
 * the roster, delete removes the record entirely, addAll approves every team still pending, removeAll takes
 * every already-approved team back off the roster without deleting its sign-up (it stays in the list, same as
 * the bracket tool's "take everyone out of the bracket"). addAll does not re-check the TEAM_CAP (an editor who
 * approves beyond it did so deliberately); the cap is only enforced against new public sign-ups.
 */
export const onRequestPost = async ({ request, env, params }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const g = await guardServer(request, env, params.serverId); if (!g.ok) return json({ error: 'forbidden' }, 403);
  const b = await body(request);
  const action = str(b.action, 20);
  if (action === 'addAll') {
    await env.DB.prepare("UPDATE server_regs SET status='approved', decided_at=datetime('now'), decided_by=? WHERE server_id=? AND status='pending'").bind(g.who, params.serverId).run();
    await logAdmin(env, g.who, 'servers.editor.addAll', params.serverId, '');
    return json({ ok: true });
  }
  if (action === 'removeAll') {
    await env.DB.prepare("UPDATE server_regs SET status='pending', decided_at='', decided_by='' WHERE server_id=? AND status='approved'").bind(params.serverId).run();
    await logAdmin(env, g.who, 'servers.editor.removeAll', params.serverId, '');
    return json({ ok: true });
  }
  const id = num(b.id);
  if (!id || (action !== 'approve' && action !== 'delete')) return json({ error: 'bad_request' }, 400);
  const row = await env.DB.prepare('SELECT player1, player2 FROM server_regs WHERE id=? AND server_id=?').bind(id, params.serverId).first<{ player1: string; player2: string }>();
  if (!row) return json({ error: 'not_found' }, 404);
  if (action === 'approve') {
    await env.DB.prepare("UPDATE server_regs SET status='approved', decided_at=datetime('now'), decided_by=? WHERE id=?").bind(g.who, id).run();
    await logAdmin(env, g.who, 'servers.editor.approve', `${row.player1} & ${row.player2} → ${params.serverId}`, '');
  } else {
    await env.DB.prepare('DELETE FROM server_regs WHERE id=?').bind(id).run();
    await logAdmin(env, g.who, 'servers.editor.delete', `${row.player1} & ${row.player2} → ${params.serverId}`, '');
  }
  return json({ ok: true });
};
