import { announceTournament } from '../../_discord';
import { unpackDesc } from '../../_join';
import { body, json, jsonPublic, newId, num, safeUrl, str, type Ctx } from '../../_lib';
import { logAdmin } from '../../_audit';
import { guard, seesAll } from '../../_admin';

export type Row = { id: string; game_id: string; name_en: string; name_ar: string; format_en: string; format_ar: string; prize_en: string; prize_ar: string; starts_at: string; ends_at: string; filled: number; total: number; mode: string; tier?: string; register_url: string; image: string; winner_en: string; winner_ar: string; winner_members?: string; image_pos?: string; bracket?: string; stream_url?: string; stream_live?: number; published: number ; owner_id?: string; bracket_id?: string; review?: string; review_note?: string };
/** The bracket is stored as JSON text; bad/empty text just means "no bracket". */
const bracketOf = (s?: string) => { try { return s ? JSON.parse(s) : undefined; } catch { return undefined; } };
type UB = { data: string; share: number; live: number; stream_url: string; organizer: string };
export const out = (r: Row, admin = false, ub?: UB) => ({
  id: r.id, gameId: r.game_id, name: { en: r.name_en, ar: r.name_ar }, format: { en: r.format_en, ar: r.format_ar }, prize: { en: r.prize_en, ar: r.prize_ar },
  startsAt: r.starts_at, endsAt: r.winner_en || r.winner_ar ? r.ends_at : '', slots: { filled: r.filled, total: r.total }, mode: r.mode === 'team' ? 'team' : 'solo', tier: r.tier === 'major' ? 'major' : 'regular',
  registerUrl: r.register_url || undefined, image: r.image || undefined, imagePos: r.image_pos || undefined,
  winner: r.winner_en || r.winner_ar ? { en: r.winner_en || r.winner_ar, ar: r.winner_ar || r.winner_en } : undefined, winnerMembers: r.winner_members ? r.winner_members.split('\n') : undefined, published: !!r.published,
  bracket: bracketOf(ub ? ub.data : r.bracket),
  // The stream link is only public while the dashboard toggle is on.
  streamLive: ub ? !!ub.live && !!ub.stream_url : !!r.stream_live && !!r.stream_url, streamUrl: ub ? ((ub.live && ub.stream_url) || admin ? ub.stream_url || undefined : undefined) : admin || (r.stream_live && r.stream_url) ? r.stream_url || undefined : undefined,
  // Community tournament: made by a visitor with the bracket tool; the bracket and stream come from their saved bracket.
  ...(r.bracket_id ? { community: { bracketId: r.bracket_id, organizer: ub?.organizer || '', review: r.review === 'pending' || r.review === 'rejected' ? r.review : 'approved', reviewNote: r.review_note || undefined } } : {}),
});

const pair = (v: unknown, max = 200) => { const o = (v ?? {}) as Record<string, unknown>; const en = str(o.en, max), ar = str(o.ar, max); return { en: en || ar, ar: ar || en }; };
/** Picked image position, e.g. "35% 60%" (what part of the picture the card shows). */
const posOf = (v: unknown) => { const m = /^(\d{1,3})% (\d{1,3})%$/.exec(String(v ?? '')); return m && +m[1] <= 100 && +m[2] <= 100 ? `${m[1]}% ${m[2]}%` : ''; };
const isoOk = (s: string) => !Number.isNaN(Date.parse(s));

export function parse(b: Record<string, unknown>) {
  const name = pair(b.name), format = pair(b.format), prize = pair(b.prize), winner = pair(b.winner);
  const startsAt = str(b.startsAt, 40);
  if ((!name.en && !name.ar) || !isoOk(startsAt)) return null;
  // No planned end: a tournament ends when it has a winner, and that moment is its end date.
  const endsAt = winner.en || winner.ar ? (isoOk(str(b.endsAt, 40)) ? str(b.endsAt, 40) : new Date().toISOString()) : '';
  const s = (b.slots ?? {}) as Record<string, unknown>;
  const total = num(s.total, 0); // 0 = unlimited seats
  const raw = Array.isArray(b.winnerMembers) ? b.winnerMembers.join('\n') : typeof b.winnerMembers === 'string' ? b.winnerMembers : '';
  const members = raw.split(/\r?\n/).map((m) => m.trim().slice(0, 40)).filter(Boolean).slice(0, 12).join('\n');
  return {
    game_id: str(b.gameId, 60).toLowerCase(), name, format, prize, winner, startsAt, endsAt,
    filled: total > 0 ? Math.min(num(s.filled, 0), total) : num(s.filled, 0), total, mode: b.mode === 'team' ? 'team' : 'solo', tier: b.tier === 'major' ? 'major' : 'regular',
    register_url: safeUrl(b.registerUrl), image: safeUrl(b.image), image_pos: posOf(b.imagePos), members, published: b.published === false ? 0 : 1,
  };
}

/** Registration is "open" for a published tournament that has no winner yet. */
export const opens = (v: { published: number; endsAt: string; winner: { en: string; ar: string } }) => !!v.published && !v.winner.en && !v.winner.ar;

export const onRequestGet = async ({ request, env }: Ctx) => {
  const all = await seesAll(request, env, 'tournaments');
  const { results } = await env.DB.prepare(`SELECT * FROM tournaments ${all ? '' : 'WHERE published = 1'} ORDER BY starts_at DESC`).all<Row>();
  // Community rows take their bracket / stream from the owner's saved bracket, and only show while its view link is published.
  const ids = results.map((r) => r.bracket_id).filter(Boolean) as string[];
  const ub = new Map<string, UB>();
  if (ids.length) {
    try {
      const q = await env.DB.prepare(`SELECT b.id, b.data, b.share, b.live, b.stream_url, u.name AS organizer FROM user_brackets b LEFT JOIN users u ON u.id = b.user_id WHERE b.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<UB & { id: string }>();
      for (const r of q.results) ub.set(r.id, r);
    } catch { /* share/live columns not added yet: community rows stay hidden */ }
  }
  const rows = results.filter((r) => !r.bracket_id || all || (ub.has(r.bracket_id) && (r.review ?? 'approved') === 'approved'));
  // The description written in the registration-link panel is shown on the site's registration card too (same text, one place to edit it).
  const desc = new Map<string, { ar: string; en: string }>();
  try { for (const d of (await env.DB.prepare("SELECT bracket_id, description FROM bracket_join WHERE description <> ''").all<{ bracket_id: string; description: string }>()).results) desc.set(d.bracket_id, unpackDesc(d.description)); } catch { /* column not added yet */ }
  const done = new Map<string, { ar: string; en: string }>();
  try { for (const d of (await env.DB.prepare("SELECT bracket_id, done_msg FROM bracket_join WHERE done_msg <> ''").all<{ bracket_id: string; done_msg: string }>()).results) done.set(d.bracket_id, unpackDesc(d.done_msg)); } catch { /* column not added yet */ }
  // Sign-ups closed from the registration-link panel (manual close or closing time passed) are closed on the site card too
  const closedIds = new Set<string>();
  try { const now = Date.now(); for (const d of (await env.DB.prepare('SELECT bracket_id, closed, closes_at FROM bracket_join WHERE closed = 1 OR closes_at > 0').all<{ bracket_id: string; closed: number; closes_at: number }>()).results) if (d.closed || (d.closes_at > 0 && now >= d.closes_at)) closedIds.add(d.bracket_id); } catch { /* table not created yet */ }
  const both = (d?: { ar: string; en: string }) => (d && (d.ar || d.en) ? { ar: d.ar || d.en, en: d.en || d.ar } : undefined);
  const data = rows.map((r) => { const k = r.bracket_id || r.id; const d = both(desc.get(k)), m = both(done.get(k)); return { ...out(r, all, r.bracket_id ? ub.get(r.bracket_id) : undefined), ...(d ? { description: d } : {}), ...(m ? { doneMsg: m } : {}), ...(closedIds.has(k) ? { registrationClosed: true } : {}) }; });
  return all ? json(data) : jsonPublic(data);
};

export const onRequestPost = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'tournaments', 'add'); if (a instanceof Response) return a;
  const v = parse(await body(request));
  if (!v) return json({ error: 'invalid' }, 400);
  const id = newId();
  // A team winner must come with the members' names.
  if ((v.winner.en || v.winner.ar) && v.mode === 'team' && !v.members) return json({ error: 'members_required' }, 400);
  const base = [id, v.game_id, v.name.en, v.name.ar, v.format.en, v.format.ar, v.prize.en, v.prize.ar, v.startsAt, v.endsAt, v.filled, v.total, v.mode, v.register_url, v.image, v.winner.en, v.winner.ar, v.published];
  const head = 'INSERT INTO tournaments (id,game_id,name_en,name_ar,format_en,format_ar,prize_en,prize_ar,starts_at,ends_at,filled,total,mode,register_url,image,winner_en,winner_ar,published';
  const q = (n: number) => `VALUES (${Array(n).fill('?').join(',')})`;
  const tries: [string, unknown[]][] = [
    [`${head},tier,winner_members,image_pos) ${q(21)}`, [...base, v.tier, v.members, v.image_pos]],
    [`${head},tier,winner_members) ${q(20)}`, [...base, v.tier, v.members]],
    [`${head}) ${q(18)}`, base],
  ];
  // Older databases lack newer columns: fall back to fewer columns instead of failing.
  for (let i = 0; i < tries.length; i++) {
    try { await env.DB.prepare(tries[i][0]).bind(...tries[i][1]).run(); break; } catch (e) { if (i === tries.length - 1) return json({ error: 'db', detail: String((e as Error).message).slice(0, 160) }, 500); }
  }
  if (v.published && opens(v)) await announceTournament(env, request, id, v);
  await logAdmin(env, a.username, 'tournaments.add', `${v.name.en || v.name.ar} (${id})`);
  return json({ ok: true, id });
};
