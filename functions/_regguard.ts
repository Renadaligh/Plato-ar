import type { Ctx } from './_lib';

/**
 * Brake for the public registration forms (site form + registration link): nobody needs to register dozens of people a minute.
 *  - one address: at most PER_IP sign-ups for the same tournament in 10 minutes
 *  - one tournament: at most PER_TOURNAMENT sign-ups a minute from everybody together
 * A tiny table (created on first use) keeps the recent hits. Never throws: if the table cannot be used the registration goes on as before.
 */
const PER_IP = 8, PER_TOURNAMENT = 30;
const MIN = 60_000;

export async function tooFast(env: Ctx['env'], request: Request, tid: string): Promise<boolean> {
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS reg_hits (ip TEXT NOT NULL, tid TEXT NOT NULL, ts INTEGER NOT NULL)').run();
    await env.DB.prepare('CREATE INDEX IF NOT EXISTS reg_hits_t ON reg_hits (tid, ts)').run();
    const ip = (request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0, 64);
    const now = Date.now();
    const a = await env.DB.prepare('SELECT COUNT(*) AS n FROM reg_hits WHERE tid = ? AND ip = ? AND ts > ?').bind(tid, ip, now - 10 * MIN).first<{ n: number }>();
    if ((a?.n ?? 0) >= PER_IP) return true;
    const b = await env.DB.prepare('SELECT COUNT(*) AS n FROM reg_hits WHERE tid = ? AND ts > ?').bind(tid, now - MIN).first<{ n: number }>();
    if ((b?.n ?? 0) >= PER_TOURNAMENT) return true;
    await env.DB.prepare('INSERT INTO reg_hits (ip, tid, ts) VALUES (?, ?, ?)').bind(ip, tid, now).run();
    if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM reg_hits WHERE ts < ?').bind(now - 60 * MIN).run();
  } catch { /* never block a registration because of the brake itself */ }
  return false;
}
