import { json, type Ctx } from './_lib';
import { logAdmin } from './_audit';
import { cleanBracket } from './_bracket';
import { hasResults, nameKey, removePlayers, type Bracket } from '../src/data/bracket';

/**
 * Clean-up after spam: removes every registration made AT OR AFTER a moment (site form + registration link) and takes those names out of the bracket.
 * `dry` only counts (and shows the busiest 10-minute slots). People added by hand are never touched, and nothing is removed from the bracket once a match has a result.
 * Callers check who may do this: the organiser's route (brackets/<id>/cleanup) and the dashboard's (registrations/cleanup).
 */
const SQLTIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
type Row = { id: number; mode: string; plato_id: string; team_name: string; created_at: string };
const nameOf = (r: Row) => (r.mode === 'team' ? r.team_name : r.plato_id);

export async function cleanupRegs(env: Ctx['env'], tid: string, bid: string, b: Record<string, unknown>, actor = 'organiser'): Promise<Response> {
  const p = { tid };
  const t = typeof b.since === 'number' && Number.isFinite(b.since) ? new Date(b.since) : null; // epoch ms, UTC
  if (!t || Number.isNaN(t.getTime())) return json({ error: 'invalid' }, 400);
  const since = t.toISOString().slice(0, 19).replace('T', ' '); // how `created_at` is stored: UTC "YYYY-MM-DD HH:MM:SS"
  if (!SQLTIME.test(since)) return json({ error: 'invalid' }, 400);

  const { results: site } = await env.DB.prepare('SELECT id, mode, plato_id, team_name, created_at FROM registrations WHERE tournament_id = ? AND created_at >= ? ORDER BY id ASC LIMIT 20000').bind(p.tid, since).all<Row>();
  let link: Row[] = [];
  try { link = (await env.DB.prepare('SELECT id, mode, plato_id, team_name, created_at FROM bracket_signups WHERE bracket_id = ? AND created_at >= ? ORDER BY id ASC LIMIT 20000').bind(bid, since).all<Row>()).results ?? []; } catch { /* no table yet */ }
  // optional: only names that START with this text (the spam usually has a pattern, so real people who signed up in the same minutes are kept)
  const pre = typeof b.prefix === 'string' ? b.prefix.trim().slice(0, 40).toLowerCase() : '';
  const hit = (r: Row) => !pre || r.plato_id.toLowerCase().startsWith(pre) || r.team_name.toLowerCase().startsWith(pre);
  const site2 = (site ?? []).filter(hit);
  link = link.filter(hit);
  const rows = [...site2, ...link];

  if (b.dry === true) {
    const slots = new Map<string, number>();
    for (const r of rows) { const k = `${r.created_at.slice(0, 15)}0`; slots.set(k, (slots.get(k) ?? 0) + 1); } // 10-minute slots (UTC)
    const busiest = [...slots].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([slot, n]) => ({ slot, n }));
    const { n: total } = (await env.DB.prepare('SELECT COUNT(*) AS n FROM registrations WHERE tournament_id = ?').bind(p.tid).first<{ n: number }>()) ?? { n: 0 };
    return json({ ok: true, count: rows.length, total, busiest });
  }
  if (!rows.length) return json({ ok: true, removed: 0, fromTree: 0 });

  // 1) the registrations (and their answers)
  for (const r of site2) {
    await env.DB.prepare('DELETE FROM registrations WHERE id = ? AND tournament_id = ?').bind(r.id, p.tid).run();
    await env.DB.prepare("DELETE FROM bracket_answers WHERE src = 'r' AND signup_id = ?").bind(r.id).run().catch(() => undefined);
  }
  for (const r of link) {
    await env.DB.prepare('DELETE FROM bracket_signups WHERE id = ? AND bracket_id = ?').bind(r.id, bid).run().catch(() => undefined);
    await env.DB.prepare("DELETE FROM bracket_answers WHERE src = 'j' AND signup_id = ?").bind(r.id).run().catch(() => undefined);
  }
  await env.DB.prepare('UPDATE tournaments SET filled = (SELECT COUNT(*) FROM registrations WHERE tournament_id = ?) WHERE id = ?').bind(p.tid, p.tid).run().catch(() => undefined);

  // 2) the same names out of the bracket (players + bench), unless a match already has a result
  const names = rows.map(nameOf).filter(Boolean);
  let fromTree = 0;
  try {
    for (let tries = 0; tries < 3 && !fromTree; tries++) {
      const ub = await env.DB.prepare('SELECT data, updated_at FROM user_brackets WHERE id = ?').bind(bid).first<{ data: string; updated_at: string }>();
      let text = '', stamp = '', isSite = false;
      if (ub) { text = ub.data; stamp = ub.updated_at; }
      else {
        const tr = await env.DB.prepare("SELECT bracket FROM tournaments WHERE id = ? AND COALESCE(bracket_id, '') = ''").bind(bid).first<{ bracket: string | null }>().catch(() => null);
        if (!tr || !tr.bracket) break;
        text = tr.bracket; isSite = true;
      }
      let br: Bracket & { bench?: string[] };
      try { br = JSON.parse(text) as Bracket & { bench?: string[] }; } catch { break; }
      if (!Array.isArray(br.players) || hasResults(br)) break;
      const gone = new Set(names.map(nameKey));
      const before = br.players.length;
      let next = removePlayers(br, names) as Bracket & { bench?: string[] };
      if (Array.isArray(br.bench)) next = { ...next, bench: br.bench.filter((x) => !gone.has(nameKey(x))) };
      const clean = cleanBracket(next);
      if (!clean) break;
      const out = JSON.stringify(clean);
      const res = isSite
        ? await env.DB.prepare('UPDATE tournaments SET bracket = ? WHERE id = ? AND bracket = ?').bind(out, bid, text).run()
        : await env.DB.prepare('UPDATE user_brackets SET data = ?, updated_at = ? WHERE id = ? AND updated_at = ?').bind(out, new Date().toISOString(), bid, stamp).run();
      if ((res as { meta?: { changes?: number } }).meta?.changes) fromTree = Math.max(1, before - (clean as unknown as Bracket).players.length);
    }
  } catch { /* the registrations are already gone; the organiser can take names out of the bracket by hand */ }
  await logAdmin(env, actor, 'regs.cleanup', tid, { removed: rows.length, fromTree, since, prefix: pre, sample: names.slice(0, 5) });
  return json({ ok: true, removed: rows.length, fromTree });
}
