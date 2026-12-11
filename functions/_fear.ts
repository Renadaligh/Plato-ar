// Server side of the birthday page (/fear): tables, visitor identity (no login) and the shared-screen rules. Not a route: it exports no handlers.
import { cookie, cookies, hex, sha256 } from './_auth';
import { BIRTHDAY, BOARD_H, BOARD_W, DEFAULT_PIXELS_PER_DAY, DISC_GRID, LEGACY_DISC_GRID, CUSTOM_PIXEL_BASE, validPixel, LABEL_COLORS } from '../src/fear/config';
import { PICTURE } from './_fearPicture';
import type { Env } from './_lib';

export const CELLS = BOARD_W * BOARD_H;
export const DEV_COOKIE = 'fear_dev';
const TABLES = [
  'CREATE TABLE IF NOT EXISTS fear_sponsors (id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS fear_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)', 
  // `photo` is created here for a fresh install, but a table that already existed before this column
  // was added never gets it from IF NOT EXISTS — ensureDiscPhotoCol below self-heals that case, the
  // same way _join.ts's ensureNameCol does for its own added-later column.
  'CREATE TABLE IF NOT EXISTS fear_discs (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, message TEXT NOT NULL, label TEXT NOT NULL, pixels TEXT NOT NULL, photo TEXT NOT NULL DEFAULT \'\', cursed INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT \'pending\', device TEXT NOT NULL DEFAULT \'\', ip TEXT NOT NULL DEFAULT \'\', created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS fear_board (k TEXT PRIMARY KEY, done TEXT NOT NULL, locked INTEGER NOT NULL DEFAULT 0, per_day INTEGER NOT NULL DEFAULT 30)',
  'CREATE TABLE IF NOT EXISTS fear_usage (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, who))',
];
let ready = false;
async function ensureDiscPhotoCol(env: Env): Promise<void> {
  try { await env.DB.prepare('SELECT photo FROM fear_discs LIMIT 1').first(); }
  catch { await env.DB.prepare('ALTER TABLE fear_discs ADD COLUMN photo TEXT NOT NULL DEFAULT \'\'').run(); }
}
/** Creates the tables the first time they are needed (so no manual SQL is required). Burning a disc
 *  and dropping a memory used to be two separate features; a disc now covers what a memory used to
 *  (a photo with no drawing), so fear_memories is no longer created here — if it already existed from
 *  before this merge, it is simply left alone and unused, not dropped. */
export async function ensure(env: Env) {
  if (ready) return;
  for (const q of TABLES) await env.DB.prepare(q).run();
  await ensureDiscPhotoCol(env);
  await env.DB.prepare('INSERT OR IGNORE INTO fear_board (k, done, locked, per_day) VALUES (\'main\', ?, 0, ?)').bind('0'.repeat(CELLS), DEFAULT_PIXELS_PER_DAY).run();
  ready = true;
}
export const closed = () => Date.now() >= BIRTHDAY.getTime();
export const dayOf = (ms = Date.now()) => new Date(ms + 3 * 3600_000).toISOString().slice(0, 10); // Riyadh day
export const dayStart = () => new Date(dayOf() + 'T00:00:00+03:00').getTime();

/** Who is asking, without a login: a random device id kept in a cookie, plus a hash of the network address.
 *  Both are only used to apply the limits (one disc, pixels per day); the address is never stored in clear. */
export async function visitor(req: Request) {
  const have = cookies(req)[DEV_COOKIE];
  const valid = /^[0-9a-f]{32}$/.test(have ?? '');
  const dev = valid ? have! : hex(16);
  const ipRaw = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? '';
  const ip = (await sha256('fear1:' + ipRaw)).slice(0, 16);
  return { dev, ip, setCookie: valid ? '' : cookie(req, DEV_COOKIE, dev, 365 * 86400) };
}

export type BoardRow = { done: string; locked: number; per_day: number };
export async function board(env: Env) {
  await ensure(env);
  return (await env.DB.prepare('SELECT done, locked, per_day FROM fear_board WHERE k = \'main\'').first<BoardRow>())!;
}
export const countDone = (done: string) => { let n = 0; for (let i = 0; i < done.length; i++) if (done[i] === '1') n++; return n; };

/** What visitors may see: for every painted pixel its colour number, 0 for the rest (the hidden picture is never sent). `full` shows everything. */
export function cells(done: string, full: boolean): number[] {
  return PICTURE.map((n, i) => (full || done[i] === '1' ? n : 0));
}
/** The numbers to paint by (the paint page needs them; the home page never does). */
export const numbers = () => PICTURE;

export async function usedToday(env: Env, who: string) {
  const r = await env.DB.prepare('SELECT n FROM fear_usage WHERE day = ? AND who = ?').bind(dayOf(), who).first<{ n: number }>();
  return r?.n ?? 0;
}
export const bump = (env: Env, who: string) => env.DB.prepare('INSERT INTO fear_usage (day, who, n) VALUES (?,?,1) ON CONFLICT(day, who) DO UPDATE SET n = n + 1').bind(dayOf(), who).run();
/** A device may paint `perDay` pixels a day; one network address (many phones share one) may paint six times that. */
export const IP_FACTOR = 6;

// ── input checks ─────────────────────────────────────────────
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const cleanName = (v: unknown, max: number) => clean(v, max);
export const cleanText = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, max) : '');
export function cleanPixels(v: unknown): string | null {
  if (!Array.isArray(v) || ![DISC_GRID ** 2, LEGACY_DISC_GRID ** 2].includes(v.length)) return null;
  if (!v.every(validPixel) || !v.some(Boolean)) return null;
  // Keep the existing compact encoding for palette-only artwork. Custom
  // colours are versioned JSON in the same TEXT column (no schema change).
  return v.some(n => n >= CUSTOM_PIXEL_BASE) ? 'rgb:' + JSON.stringify(v) : v.join('');
}
export const validLabel = (v: unknown): v is string => typeof v === 'string' && LABEL_COLORS.includes(v);
export function pixelsOut(s: string): number[] {
  if (!s) return [];
  if (s.startsWith('rgb:')) {
    try {
      const v: unknown = JSON.parse(s.slice(4));
      return Array.isArray(v) && [DISC_GRID ** 2, LEGACY_DISC_GRID ** 2].includes(v.length) && v.every(validPixel) ? v : [];
    } catch { return []; }
  }
  return [...s].map(Number);
}

export async function readSponsors(env: Env) {
  const unit = await env.DB.prepare("SELECT v FROM fear_settings WHERE k = 'sponsor_unit'").first<{ v: string }>();
  const { results } = await env.DB.prepare('SELECT id, name, amount FROM fear_sponsors ORDER BY amount DESC, created_at ASC, id ASC').all<{ id: string; name: string; amount: number }>();
  const list = results ?? [];
  return { unit: !unit?.v || unit.v.trim().toLowerCase() === 'pips' ? 'Coins' : unit.v, list, total: list.reduce((sum, s) => sum + s.amount, 0) };
}
