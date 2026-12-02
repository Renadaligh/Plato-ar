import { addPlayers, hasResults, nameKey, MAX_PLAYERS, MAX_RR, type Bracket } from '../src/data/bracket';
import { cleanBracket } from './_bracket';
import type { Ctx } from './_lib';
import { namesMap } from './_join';

/** Who signed up for this tournament (registration link + the site's own form), as bracket names. */
export async function signupKeys(env: Ctx['env'], bracketId: string): Promise<Set<string>> {
  const out = new Set<string>();
  const add = (mode: string, plato: string, team: string) => { const n = (mode === 'team' ? team : plato).trim(); if (n) out.add(nameKey(n)); };
  try {
    const { results } = await env.DB.prepare('SELECT mode, plato_id, team_name FROM bracket_signups WHERE bracket_id = ? LIMIT 5000').bind(bracketId).all<{ mode: string; plato_id: string; team_name: string }>();
    for (const r of results ?? []) add(r.mode, r.plato_id, r.team_name);
  } catch { /* table missing */ }
  try {
    const { results } = await env.DB.prepare('SELECT mode, plato_id, team_name FROM registrations WHERE tournament_id IN (?, ?) LIMIT 5000').bind(bracketId, `u-${bracketId}`).all<{ mode: string; plato_id: string; team_name: string }>();
    for (const r of results ?? []) add(r.mode, r.plato_id, r.team_name);
  } catch { /* table missing */ }
  return out;
}

/**
 * A new registrant goes into the tree at once (an organiser's bracket or a site tournament's) (when "add automatically" is on and no match has a result yet).
 * Never throws: the registration itself has already succeeded, the organiser can always add the person by hand.
 * Returns true when the person was put in the tree.
 */
export async function autoAddRegistrant(env: Ctx['env'], id: string, name: string): Promise<boolean> {
  try {
    for (let tries = 0; tries < 3; tries++) {
      // the organiser's own bracket (community tournament), or else the tree of a site tournament (kept in `tournaments`)
      let text = '', stamp = '', site = false;
      const ub = await env.DB.prepare('SELECT data, updated_at FROM user_brackets WHERE id = ?').bind(id).first<{ data: string; updated_at: string }>();
      if (ub) { text = ub.data; stamp = ub.updated_at; }
      else {
        const t = await env.DB.prepare("SELECT bracket FROM tournaments WHERE id = ? AND COALESCE(bracket_id, '') = ''").bind(id).first<{ bracket: string | null }>().catch(() => null);
        if (!t || !t.bracket) return false;
        text = t.bracket; site = true;
      }
      let br: Bracket;
      try { br = JSON.parse(text) as Bracket; } catch { return false; }
      if (br.auto === false || !br.format || !Array.isArray(br.players) || !Array.isArray(br.matches)) return false;
      if (hasResults(br)) return false; // matches already started: adding would wipe them, the organiser decides
      if (br.players.some((p) => nameKey(p) === nameKey(name))) return true;
      if (br.players.length >= MAX_PLAYERS || (br.format === 'rr' && br.players.length + 1 > MAX_RR)) return false; // same limits as the organiser's page
      const next = cleanBracket(addPlayers(br, [name]));
      if (!next || (next as unknown as Bracket).players.length <= br.players.length) return false;
      const res = site
        ? await env.DB.prepare('UPDATE tournaments SET bracket = ? WHERE id = ? AND bracket = ?').bind(JSON.stringify(next), id, text).run()
        : await env.DB.prepare('UPDATE user_brackets SET data = ?, updated_at = ? WHERE id = ? AND updated_at = ?').bind(JSON.stringify(next), new Date().toISOString(), id, stamp).run();
      if ((res as { meta?: { changes?: number } }).meta?.changes) return true;
      // the organiser saved at the same moment: read the new copy and try again
    }
  } catch { /* never block a registration */ }
  return false;
}

/**
 * Everybody in the organiser's registrants list: link sign-ups + the site's own form + the players added by hand (anyone in the tree or on the bench).
 * Counted once per person (renamed people are matched by their new name). This is what "registered" and the seat limit mean.
 */
export async function registrantTotal(env: Ctx['env'], id: string): Promise<number> {
  const keys = new Set<string>();
  const put = (n: string) => { const k = nameKey(n.trim()); if (k) keys.add(k); };
  try {
    const link = await namesMap(env, id, 'j');
    const { results } = await env.DB.prepare('SELECT id, mode, plato_id, team_name FROM bracket_signups WHERE bracket_id = ? LIMIT 5000').bind(id).all<{ id: number; mode: string; plato_id: string; team_name: string }>();
    for (const r of results ?? []) put(link[r.id] || (r.mode === 'team' ? r.team_name : r.plato_id));
  } catch { /* table missing */ }
  for (const scope of [id, `u-${id}`]) {
    try {
      const site = await namesMap(env, scope, 'r');
      const { results } = await env.DB.prepare('SELECT id, mode, plato_id, team_name FROM registrations WHERE tournament_id = ? LIMIT 5000').bind(scope).all<{ id: number; mode: string; plato_id: string; team_name: string }>();
      for (const r of results ?? []) put(site[r.id] || (r.mode === 'team' ? r.team_name : r.plato_id));
    } catch { /* table missing */ }
  }
  try {
    const row = await env.DB.prepare('SELECT data FROM user_brackets WHERE id = ?').bind(id).first<{ data: string }>()
      ?? await env.DB.prepare("SELECT bracket AS data FROM tournaments WHERE id = ? AND bracket <> ''").bind(id).first<{ data: string }>();
    if (row?.data) { const b = JSON.parse(row.data) as { players?: unknown; bench?: unknown }; for (const list of [b.players, b.bench]) if (Array.isArray(list)) for (const n of list) if (typeof n === 'string') put(n); }
  } catch { /* no bracket yet or unreadable */ }
  return keys.size;
}
