// Calls to the birthday page's server (/api/fear/…). No login for visitors: the server tells browsers apart with a cookie.
export interface Disc { id: string; name: string; message: string; label: string; pixels: number[]; cursed: boolean }
export interface Memory { id: string; name: string; text: string; photo: string | null }
export interface Board { cells: number[]; done: number; total: number; locked: boolean; closed: boolean; perDay: number; left: number; full: boolean }
export type Status = 'pending' | 'live' | 'removed';
export type AdminItem =
  | { kind: 'disc'; id: string; name: string; message: string; label: string; pixels: number[]; cursed: boolean; status: Status; who: string; createdAt: number }
  | { kind: 'memory'; id: string; name: string; text: string; photo: string | null; status: Status; who: string; createdAt: number };
export interface AdminList { role: 'admin' | 'team'; teamOn: boolean; items: AdminItem[]; board: { cells: number[]; full: number[]; done: number; total: number; locked: boolean; perDay: number } }
export type PaintResult = { ok: true } | { ok: false; reason: 'locked' | 'done' | 'wrong' | 'limit' | 'invalid'; needs?: number };

export class ApiError extends Error { constructor(public code: string, public status: number) { super(code); } }

const KEYS = ['fear-admin-key', 'elite-admin-key']; // the dashboard login of the main site works here too
export const adminToken = () => { try { for (const k of KEYS) { const v = sessionStorage.getItem(k); if (v) return v; } } catch { /* private mode */ } return ''; };
export const setAdminToken = (t: string) => { try { if (t) sessionStorage.setItem(KEYS[0], t); else KEYS.forEach((k) => sessionStorage.removeItem(k)); } catch { /* private mode */ } };
export const isAdmin = () => !!adminToken();
// event staff sign in with a team code instead of a dashboard account (the code is set by an admin in the control room)
const TEAM_KEY = 'fear-team-token';
export const teamToken = () => { try { return sessionStorage.getItem(TEAM_KEY) ?? ''; } catch { return ''; } };
export const setTeamToken = (t: string) => { try { if (t) sessionStorage.setItem(TEAM_KEY, t); else sessionStorage.removeItem(TEAM_KEY); } catch { /* private mode */ } };
export const hasAccess = () => !!adminToken() || !!teamToken();
export const signOutAll = () => { setAdminToken(''); setTeamToken(''); };

async function call<T>(method: string, path: string, body?: unknown, admin = false): Promise<T> {
  const headers: Record<string, string> = {};
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body; else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  if (admin) { const t = adminToken(); const tt = teamToken(); if (t) headers.authorization = `Bearer ${t}`; else if (tt) headers.authorization = `Team ${tt}`; }
  const res = await fetch(`/api/fear/${path}`, { method, headers, body: payload, credentials: 'same-origin' });
  let data: unknown = null; try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) throw new ApiError((data as { error?: string } | null)?.error ?? 'error', res.status);
  return data as T;
}

export const getDiscs = () => call<Disc[]>('GET', 'discs');
export const getMemories = () => call<Memory[]>('GET', 'memories');
/** `preview` asks for the finished picture; the server only gives it to a signed-in admin. */
export const getBoard = (preview = false) => call<Board>('GET', preview ? 'board?preview=1' : 'board', undefined, preview);
export const getNumbers = () => call<{ numbers: number[] }>('GET', 'picture').then((r) => r.numbers);
export const getMe = () => call<{ disc: boolean; left: number; perDay: number }>('GET', 'me');
export const submitDisc = (d: { name: string; message: string; label: string; pixels: number[]; cursed: boolean }) => call<{ ok: true }>('POST', 'disc', d);
export function submitMemory(m: { name: string; text: string; photo: Blob | null }) {
  const f = new FormData(); f.set('name', m.name); f.set('text', m.text); if (m.photo) f.set('photo', m.photo, 'photo.jpg');
  return call<{ ok: true }>('POST', 'memory', f);
}
export const paintPixel = (index: number, colour: number) => call<PaintResult>('POST', 'paint', { index, colour });

/** Shrinks a picked photo in the browser (max 1280 px, JPEG) so uploads stay small and fast on a phone. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    if (blob && blob.size < file.size) return blob;
  } catch { /* an image the browser cannot decode: send it as it is, the server checks it */ }
  return file;
}

// ── admin (dashboard login) ──
export async function adminLogin(username: string, password: string): Promise<'ok' | 'invalid' | 'locked' | 'must_change' | 'error'> {
  try {
    const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }) });
    const j = (await res.json().catch(() => ({}))) as { token?: string; mustChange?: boolean };
    if (res.status === 423) return 'locked';
    if (!res.ok || !j.token) return 'invalid';
    if (j.mustChange) return 'must_change';
    setAdminToken(j.token); return 'ok';
  } catch { return 'error'; }
}
export const adminList = () => call<AdminList>('GET', 'admin/list', undefined, true);
export const adminSetStatus = (kind: 'disc' | 'memory', id: string, status: Status) => call('POST', 'admin/status', { kind, id, status }, true);
export const adminDelete = (kind: 'disc' | 'memory', id: string) => call('POST', 'admin/delete', { kind, id }, true);
export const adminClear = (scope: 'discs' | 'memories' | 'all', only: 'removed' | 'everything') => call('POST', 'admin/clear', { scope, only }, true);
export const adminBoard = (changes: { locked?: boolean; perDay?: number; complete?: boolean; reset?: boolean }) => call('POST', 'admin/board', changes, true);
export const adminResetLimits = (discs: boolean) => call('POST', 'admin/reset-limits', { discs }, true);

export async function teamLogin(code: string): Promise<'ok' | 'invalid' | 'too-many' | 'error'> {
  try {
    const res = await fetch('/api/fear/team-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    const j = (await res.json().catch(() => ({}))) as { token?: string };
    if (res.status === 429) return 'too-many';
    if (!res.ok || !j.token) return 'invalid';
    setTeamToken(j.token); return 'ok';
  } catch { return 'error'; }
}
export const adminTeamCode = (code: string) => call('POST', 'admin/team-code', { code }, true);
