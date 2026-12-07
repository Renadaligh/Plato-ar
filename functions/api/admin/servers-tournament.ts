import { guard } from '../../_admin';
import { logAdmin } from '../../_audit';
import { body, json, num, str, type Ctx } from '../../_lib';

/** Admin: list every server-tournament team sign-up (pending first), newest first within each status.
 *  `player1`/`player2` are the two teammates of that one row's team. */
export const onRequestGet = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'regs', 'view'); if (a instanceof Response) return a;
  try {
    const { results } = await env.DB
      .prepare("SELECT id, server_id, player1, player2, status, note, created_at, decided_at, decided_by FROM server_regs ORDER BY (status='pending') DESC, id DESC LIMIT 5000")
      .all();
    return json(results ?? []);
  } catch { return json([]); } // table not created yet (no sign-ups so far)
};

/** Admin: approve or reject one team sign-up. Only an approved row counts as a real roster spot. */
export const onRequestPost = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'regs', 'approve'); if (a instanceof Response) return a;
  const b = await body(request);
  const id = num(b.id), action = str(b.action, 20);
  if (!id || (action !== 'approve' && action !== 'reject')) return json({ ok: false, error: 'bad_request' }, 400);
  const row = await env.DB.prepare('SELECT server_id, player1, player2, status FROM server_regs WHERE id=?').bind(id).first<{ server_id: string; player1: string; player2: string; status: string }>();
  if (!row) return json({ ok: false, error: 'not_found' }, 404);
  const status = action === 'approve' ? 'approved' : 'rejected';
  await env.DB.prepare("UPDATE server_regs SET status=?, decided_at=datetime('now'), decided_by=? WHERE id=?").bind(status, a.username, id).run();
  await logAdmin(env, a.username, `servers.${action}`, `${row.player1} & ${row.player2} → ${row.server_id}`, '');
  return json({ ok: true });
};
