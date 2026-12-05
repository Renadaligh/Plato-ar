// Shared helpers for the API (Cloudflare Pages Functions + D1). Not a route: it exports no handlers.
interface D1Stmt { bind(...v: unknown[]): D1Stmt; all<T = unknown>(): Promise<{ results: T[] }>; run(): Promise<unknown>; first<T = unknown>(): Promise<T | null> }
interface R2Obj { body: ReadableStream; size: number; httpMetadata?: { contentType?: string } }
export interface Env {
  DB: { prepare(q: string): D1Stmt };
  IMAGES?: { put(key: string, value: Uint8Array, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>; get(key: string, opts?: { range?: { offset: number; length?: number } }): Promise<R2Obj | null>; delete(key: string): Promise<unknown>; list(opts?: { cursor?: string; limit?: number }): Promise<{ objects: { key: string; size: number }[]; truncated: boolean; cursor?: string }> };
  ADMIN_PASSWORD?: string;
  DISCORD_CLIENT_ID?: string; DISCORD_CLIENT_SECRET?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string;
  TWITCH_CLIENT_ID?: string; TWITCH_CLIENT_SECRET?: string; STEAM_API_KEY?: string; RESEND_API_KEY?: string; MAIL_FROM?: string; DISCORD_WEBHOOK_URL?: string; OWNER_USERNAME?: string;
  TURNSTILE_SECRET?: string; TURNSTILE_SITEKEY?: string;
}
export type Ctx = { request: Request; env: Env; params: Record<string, string>; waitUntil?: (p: Promise<unknown>) => void };

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** Public, rarely-changing lists: the browser may reuse the answer for `secs` seconds (fewer API calls). Varies by Authorization so admins never get a cached public copy. */
export const jsonPublic = (data: unknown, secs = 30) =>
  new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${secs}`, vary: 'authorization' } });

export const denied = () => json({ error: 'unauthorized' }, 401);

export async function body(req: Request): Promise<Record<string, unknown>> {
  try { const b = await req.json(); return b && typeof b === 'object' ? (b as Record<string, unknown>) : {}; } catch { return {}; }
}
export const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const num = (v: unknown, d = 0) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? n : d; };
export const safeUrl = (v: unknown) => { const s = str(v, 600); return /^(https?:\/\/|\/)/i.test(s) ? s : ''; };
/** Plato IDs / usernames: English letters, digits and _ only (no @, decorations or spaces). `list` = several ids separated by newline , ، ; */
export const validId = (s: string) => /^[A-Za-z0-9_]+$/.test(s);
export const validIds = (list: string) => list.split(/[\n,،;]+/).map((v) => v.trim()).filter(Boolean).every(validId);
export const newId = () => crypto.randomUUID().slice(0, 8);
