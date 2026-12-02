import { body, json, safeUrl, type Ctx } from '../../../_lib';
import { guardTournament } from '../../../_share';
import { cleanBracket } from '../../../_bracket';
import { logAdmin } from '../../../_audit';
import { dataId } from '../../../_tid';
import { signupKeys } from '../../../_autoadd';
import { addPlayers, hasResults, nameKey, playersRev, type Bracket } from '../../../../src/data/bracket';

/** Admin only: the tree as it is saved now (the dashboard checks it while open, to pick up people who registered in the meantime). */
export const onRequestGet = async ({ request, env, params }: Ctx) => {
  const sc = await guardTournament(request, env, String(params.id), 'tree'); if (sc instanceof Response) return sc;
  const did = await dataId(env, String(params.id));
  let text: string | null | undefined;
  try {
    text = did !== params.id
      ? (await env.DB.prepare('SELECT data FROM user_brackets WHERE id = ?').bind(did).first<{ data: string }>())?.data
      : (await env.DB.prepare('SELECT bracket FROM tournaments WHERE id = ?').bind(params.id).first<{ bracket: string | null }>())?.bracket;
  } catch { return json({ error: 'db' }, 500); }
  let bracket: Bracket | null = null; try { bracket = text ? JSON.parse(text) as Bracket : null; } catch { /* corrupt */ }
  return json({ bracket, rev: bracket ? playersRev(bracket) : '' });
};

/** The page sent the player list it last saw (`base`); if somebody registered since, they stay in the saved tree (never when matches have results). */
async function keepNewcomers(env: Ctx['env'], bracketId: string, incoming: Bracket, base: unknown, savedText: string | null | undefined): Promise<Bracket | null> {
  if (typeof base !== 'string' || !base || !savedText) return null;
  try {
    const cur = JSON.parse(savedText) as { players?: unknown };
    if (playersRev(cur as { players?: string[] }) === base) return null; // nothing changed on the server since the page loaded
    if (hasResults(incoming)) return null;
    const have = new Set(incoming.players.map(nameKey));
    const keys = await signupKeys(env, bracketId);
    const extra = (Array.isArray(cur.players) ? cur.players as string[] : []).filter((p) => typeof p === 'string' && !have.has(nameKey(p)) && keys.has(nameKey(p)));
    if (!extra.length) return null;
    const n = cleanBracket(addPlayers(incoming, extra));
    return n ? n as unknown as Bracket : null;
  } catch { return null; }
}

/** Admin only. Body may hold any of: bracket (object, or null to remove it), streamUrl, streamLive. Only the given fields change. */
export const onRequestPut = async ({ request, env, params }: Ctx) => {
  const sc = await guardTournament(request, env, String(params.id), 'tree'); if (sc instanceof Response) return sc;
  const a = sc.admin;
  const b = await body(request);
  // An admin who was added to this tournament works on the tree only: the stream settings are not his
  if (!sc.full) { delete b.streamUrl; delete b.streamLive; }
  // The champion of the bracket is the tournament's winner, and the tournament ends at that moment (an empty string = the final was undone: the winner is cleared and it is open again)
  if (typeof b.champion === 'string') {
    const w = b.champion.trim().slice(0, 80);
    try {
      const row = await env.DB.prepare('SELECT winner_en FROM tournaments WHERE id = ?').bind(params.id).first<{ winner_en: string }>();
      if (row && (row.winner_en || '') !== w) await env.DB.prepare('UPDATE tournaments SET winner_en = ?, winner_ar = ?, winner_members = ?, ends_at = ? WHERE id = ?').bind(w, w, '', w ? new Date().toISOString() : '', params.id).run();
    } catch { /* columns missing on an older database: nothing to update */ }
  }
  // A community tournament keeps its bracket and stream in the organiser's saved bracket: the admin edits that one (it is what visitors see)
  let merged: Bracket | null = null;
  const did = await dataId(env, String(params.id));
  if (did !== params.id) {
    try {
      if ('bracket' in b && b.bracket !== null) {
        let c = cleanBracket(b.bracket); if (!c) return json({ error: 'invalid' }, 400);
        const was = (await env.DB.prepare('SELECT data FROM user_brackets WHERE id = ?').bind(did).first<{ data: string }>().catch(() => null))?.data;
        const kept = await keepNewcomers(env, did, c as unknown as Bracket, b.base, was);
        if (kept) { c = kept as unknown as typeof c; merged = kept; }
        await env.DB.prepare('UPDATE user_brackets SET data = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(c), new Date().toISOString(), did).run();
      }
      if ('streamUrl' in b) await env.DB.prepare('UPDATE user_brackets SET stream_url = ? WHERE id = ?').bind(safeUrl(b.streamUrl), did).run();
      if ('streamLive' in b) await env.DB.prepare('UPDATE user_brackets SET live = ? WHERE id = ?').bind(b.streamLive ? 1 : 0, did).run();
    } catch (e) { return json({ error: 'db', detail: String((e as Error).message).slice(0, 160) }, 500); }
    await logAdmin(env, a.username, 'tournaments.bracket', String(params.id), { community: did });
    return json({ ok: true, ...(merged ? { bracket: merged } : {}) });
  }
  const sets: string[] = [], vals: unknown[] = [];
  if ('bracket' in b) {
    if (b.bracket === null) { sets.push('bracket=?'); vals.push(''); }
    else {
      let c = cleanBracket(b.bracket); if (!c) return json({ error: 'invalid' }, 400);
      const was = (await env.DB.prepare('SELECT bracket FROM tournaments WHERE id = ?').bind(params.id).first<{ bracket: string | null }>().catch(() => null))?.bracket;
      const kept = await keepNewcomers(env, String(params.id), c as unknown as Bracket, b.base, was);
      if (kept) { c = kept as unknown as typeof c; merged = kept; }
      sets.push('bracket=?'); vals.push(JSON.stringify(c));
    }
  }
  if ('streamUrl' in b) { sets.push('stream_url=?'); vals.push(safeUrl(b.streamUrl)); }
  if ('streamLive' in b) { sets.push('stream_live=?'); vals.push(b.streamLive ? 1 : 0); }
  if (!sets.length) return json({ error: 'invalid' }, 400);
  try { await env.DB.prepare(`UPDATE tournaments SET ${sets.join(',')} WHERE id=?`).bind(...vals, params.id).run(); }
  catch (e) { return json({ error: 'db', detail: String((e as Error).message).slice(0, 160) }, 500); }
  await logAdmin(env, a.username, 'tournaments.bracket', String(params.id), { bracket: 'bracket' in b ? (b.bracket === null ? 'removed' : 'saved') : undefined, streamUrl: 'streamUrl' in b ? safeUrl(b.streamUrl) : undefined, streamLive: 'streamLive' in b ? !!b.streamLive : undefined });
  return json({ ok: true, ...(merged ? { bracket: merged } : {}) });
};
