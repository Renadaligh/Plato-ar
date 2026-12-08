// Who may manage a Servers Tournament server's participants: a bracket-tool member (by handle) the owner put in
// servers_editors for that one server. Not a route: it exports no handlers.
import { currentUser } from './_auth';
import type { Ctx } from './_lib';

/** Must match the server ids used on the Servers Tournament page (src/servers/config.ts). */
export const SERVERS = ['en', 'es', 'tr', 'fr', 'in', 'ar', 'my', 'ir', 'br', 'th'] as const;
export type ServerId = (typeof SERVERS)[number];
export const isServerId = (s: string): s is ServerId => (SERVERS as readonly string[]).includes(s);

export async function ensureEditorsTable(env: Ctx['env']) {
  try { await env.DB.prepare('CREATE TABLE IF NOT EXISTS servers_editors (server_id TEXT NOT NULL, user_id TEXT NOT NULL, added_by TEXT NOT NULL DEFAULT \'\', added_at TEXT NOT NULL, PRIMARY KEY (server_id, user_id))').run(); } catch { /* already there */ }
}

/** The server ids the signed-in bracket-tool visitor may manage, or an empty list (not signed in, or assigned to none). */
export async function myServers(request: Request, env: Ctx['env']): Promise<ServerId[]> {
  const u = await currentUser(request, env);
  if (!u) return [];
  try {
    const { results } = await env.DB.prepare('SELECT server_id FROM servers_editors WHERE user_id = ?').bind(u.id).all<{ server_id: string }>();
    return (results ?? []).map((r) => r.server_id).filter(isServerId);
  } catch { return []; } // table not created yet
}

/** Endpoint guard for one server's management routes: true only when the signed-in visitor is its assigned editor. */
export async function guardServer(request: Request, env: Ctx['env'], serverId: string): Promise<{ ok: true; who: string } | { ok: false }> {
  if (!isServerId(serverId)) return { ok: false };
  const mine = await myServers(request, env);
  if (!mine.includes(serverId)) return { ok: false };
  const u = await currentUser(request, env);
  return { ok: true, who: u?.handle ? `@${u.handle}` : 'editor' };
}
