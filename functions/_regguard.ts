import type { Ctx } from './_lib';
import { logAdmin } from './_audit';
import { captchaOn } from './_captcha';

/**
 * Protection of the public registration forms (site form + registration link).
 *  - DEFAULT_CAP: a tournament with "unlimited" seats still stops at this number (the organiser can type a bigger number himself)
 *  - tooFast(): one address may sign up only a few times, one tournament only a few per minute, and the whole tournament pauses by itself for a while
 *    when the sign-ups look like a bot (a flood, or many names that start the same way). The pause is written to the admin log.
 * A tiny table keeps the recent hits and pauses (created on first use). Never throws: if the tables cannot be used the registration goes on as before.
 */
export const DEFAULT_CAP = 512;
const PER_IP = 8, PER_TOURNAMENT = 30;
const BURST = 150;          // this many sign-ups in 10 minutes pause the tournament (no captcha on the site)
const BURST_CAPTCHA = 400;  // ...and when the captcha is on, bots are already stopped, so only an extreme flood pauses it
const SAME_START = 20;      // this many of the last 40 names with the same beginning pause it too (only while there is no captcha: a real clan signs up under one tag)
const PAUSE_MIN = 15;
const MIN = 60_000;

/** The beginning of a name that bots keep: the part before the first "_" (3+ letters), else the first 5 letters. */
const stem = (n: string) => { const s = n.toLowerCase(); const i = s.indexOf('_'); return i >= 3 ? s.slice(0, i) : s.slice(0, 5); };

/** Names of the last sign-ups (site form + registration link) for this tournament, newest first. */
async function recentNames(env: Ctx['env'], base: string): Promise<{ names: string[]; count10: number }> {
  const names: string[] = [];
  let count10 = 0;
  const since = new Date(Date.now() - 10 * MIN).toISOString().slice(0, 19).replace('T', ' ');
  try {
    const { results } = await env.DB.prepare('SELECT plato_id FROM registrations WHERE tournament_id IN (?, ?) AND created_at >= ? ORDER BY id DESC LIMIT 400').bind(base, `u-${base}`, since).all<{ plato_id: string }>();
    for (const r of results ?? []) { count10++; if (names.length < 40) names.push(r.plato_id); }
  } catch { /* no table */ }
  try {
    const { results } = await env.DB.prepare('SELECT plato_id FROM bracket_signups WHERE bracket_id = ? AND created_at >= ? ORDER BY id DESC LIMIT 400').bind(base, new Date(Date.now() - 10 * MIN).toISOString()).all<{ plato_id: string }>();
    for (const r of results ?? []) { count10++; if (names.length < 40) names.push(r.plato_id); }
  } catch { /* no table */ }
  return { names, count10 };
}

export async function tooFast(env: Ctx['env'], request: Request, tid: string): Promise<boolean> {
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS reg_hits (ip TEXT NOT NULL, tid TEXT NOT NULL, ts INTEGER NOT NULL)').run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS reg_hits_t ON reg_hits (tid, ts)').run();
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS reg_pause (tid TEXT PRIMARY KEY, until INTEGER NOT NULL, why TEXT NOT NULL DEFAULT \'\')').run();
    // Normalized to the bracket/tournament's bare id: the site form posts to /api/registrations with "u-<id>" while the
    // registration link posts to /api/join/<id> with the bare id. Keying reg_hits on whatever the caller happened to
    // pass let the two counters run side by side — the same flood split across both endpoints got roughly double the
    // allowed rate before either hard cap tripped. One shared key closes that gap.
    const base = tid.replace(/^u-/, '');
    const now = Date.now();
    const p = await env.DB.prepare('SELECT until FROM reg_pause WHERE tid = ?').bind(base).first<{ until: number }>();
    if (p && p.until > now) return true; // paused: nothing gets in
    // CF-Connecting-IP is set by Cloudflare's edge itself and can't be forged by the client. x-forwarded-for is a
    // plain header anyone can send, so it is never used here — trusting it would let one attacker spread a flood
    // over as many "IPs" as requests, defeating PER_IP entirely.
    const ip = (request.headers.get('CF-Connecting-IP') || 'unknown').split(',')[0].trim().slice(0, 64);
    const a = await env.DB.prepare('SELECT COUNT(*) AS n FROM reg_hits WHERE tid = ? AND ip = ? AND ts > ?').bind(base, ip, now - 10 * MIN).first<{ n: number }>();
    if ((a?.n ?? 0) >= PER_IP) return true;
    const b = await env.DB.prepare('SELECT COUNT(*) AS n FROM reg_hits WHERE tid = ? AND ts > ?').bind(base, now - MIN).first<{ n: number }>();
    if ((b?.n ?? 0) >= PER_TOURNAMENT) return true;
    // does it look like a bot? (a flood, or many names with the same beginning)
    const { names, count10 } = await recentNames(env, base);
    let why = '';
    const cap = captchaOn(env);
    if (count10 >= (cap ? BURST_CAPTCHA : BURST)) why = `${count10} sign-ups in 10 minutes`;
    else if (!cap && names.length >= SAME_START) {
      const by = new Map<string, number>();
      for (const n of names) by.set(stem(n), (by.get(stem(n)) ?? 0) + 1);
      const top = [...by].sort((x, y) => y[1] - x[1])[0];
      if (top && top[1] >= SAME_START) why = `${top[1]} of the last ${names.length} names start with "${top[0]}"`;
    }
    if (why) {
      await env.DB.prepare('INSERT OR REPLACE INTO reg_pause (tid, until, why) VALUES (?, ?, ?)').bind(base, now + PAUSE_MIN * MIN, why).run();
      await logAdmin(env, 'system', 'regs.autopause', base, `Registration paused for ${PAUSE_MIN} minutes: ${why}`);
      return true;
    }
    await env.DB.prepare('INSERT INTO reg_hits (ip, tid, ts) VALUES (?, ?, ?)').bind(ip, base, now).run();
    if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM reg_hits WHERE ts < ?').bind(now - 60 * MIN).run();
  } catch { /* never block a registration because of the brake itself */ }
  return false;
}
