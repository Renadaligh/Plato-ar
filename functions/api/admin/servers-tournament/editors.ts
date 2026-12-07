import { guardOwner } from '../../../_admin';
import { logAdmin } from '../../../_audit';
import { sameOrigin, validHandle } from '../../../_auth';
import { body, json, str, type Ctx } from '../../../_lib';
import { ensureEditorsTable, isServerId } from '../../../_serversAccess';

/** Owner only: who manages each server's participants (approve, delete, add all, remove all — same controls as the bracket tool's registrants). */
export const onRequestGet = async ({ request, env }: Ctx) => {
  const a = await guardOwner(request, env); if (a instanceof Response) return a;
  await ensureEditorsTable(env);
  try {
    const { results } = await env.DB.prepare('SELECT server_id, user_id FROM servers_editors ORDER BY server_id, added_at').all<{ server_id: string; user_id: string }>();
    const out: { serverId: string; userId: string; label: string }[] = [];
    for (const r of results ?? []) {
      const u = await env.DB.prepare('SELECT handle FROM users WHERE id = ?').bind(r.user_id).first<{ handle: string }>().catch(() => null);
      if (!u) continue; // the member is gone
      out.push({ serverId: r.server_id, userId: r.user_id, label: u.handle ? `@${u.handle}` : '—' });
    }
    return json(out);
  } catch { return json([]); }
};

/** Owner only. Body: { serverId, handle } — the member is found by their bracket-tool username (@handle). */
export const onRequestPost = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const a = await guardOwner(request, env); if (a instanceof Response) return a;
  const b = await body(request);
  const serverId = str(b.serverId, 10);
  if (!isServerId(serverId)) return json({ error: 'bad_server' }, 400);
  const h = str(b.handle, 30).toLowerCase().replace(/^@/, '');
  if (!validHandle(h)) return json({ error: 'bad_handle' }, 400);
  const r = await env.DB.prepare('SELECT id, handle FROM users WHERE handle = ?').bind(h).first<{ id: string; handle: string }>();
  if (!r) return json({ error: 'no_user' }, 404);
  await ensureEditorsTable(env);
  await env.DB.prepare('INSERT OR IGNORE INTO servers_editors (server_id, user_id, added_by, added_at) VALUES (?,?,?,?)').bind(serverId, r.id, a.username, new Date().toISOString()).run();
  await logAdmin(env, a.username, 'servers.editor.add', serverId, { editor: `@${r.handle}` });
  return json({ ok: true, editor: { serverId, userId: r.id, label: `@${r.handle}` } });
};

/** Owner only. Body: { serverId, userId }. */
export const onRequestDelete = async ({ request, env }: Ctx) => {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const a = await guardOwner(request, env); if (a instanceof Response) return a;
  const b = await body(request);
  const serverId = str(b.serverId, 10), userId = str(b.userId, 60);
  if (!isServerId(serverId) || !userId) return json({ error: 'invalid' }, 400);
  try { await env.DB.prepare('DELETE FROM servers_editors WHERE server_id = ? AND user_id = ?').bind(serverId, userId).run(); } catch { /* ignore */ }
  await logAdmin(env, a.username, 'servers.editor.remove', serverId, { editor: userId });
  return json({ ok: true });
};
