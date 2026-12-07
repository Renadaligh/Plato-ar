import { validId, body, json, str, type Ctx } from '../../_lib';
import { verifyCaptcha } from '../../_captcha';
import { tooFast } from '../../_regguard';
import { isServerId } from '../../_serversAccess';
const key = (s: string) => s.normalize('NFKC').trim().toLowerCase();

/** Fixed number of team slots per server — must match the cap shown in RegisterDialog.tsx and ServersTab.tsx. */
export const TEAM_CAP = 10;

/** server_regs moved from one row per solo player (`plato_id`) to one row per two-player team (`player1`,
 *  `player2` — the two members of that one team, not two different teams) — there were no real sign-ups
 *  under the old shape, so this drops and recreates the table instead of migrating data. Safe to call every
 *  request: the `player1` probe below is a no-op once the table is current. */
async function ensureTable(env: Ctx['env']) {
  try {
    await env.DB.prepare('SELECT player1 FROM server_regs LIMIT 1').first();
    return; // already on the new schema
  } catch { /* table missing, or still has the old plato_id shape */ }
  try { await env.DB.prepare('DROP TABLE IF EXISTS server_regs').run(); } catch { /* ignore */ }
  await env.DB.prepare(
    "CREATE TABLE server_regs (id INTEGER PRIMARY KEY AUTOINCREMENT, server_id TEXT NOT NULL, player1 TEXT NOT NULL, player2 TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT NOT NULL DEFAULT '', decided_by TEXT NOT NULL DEFAULT '')"
  ).run();
}

/**
 * Public: register a two-player team for one server's waitlist (teams, not solo players — each server has a
 * fixed TEAM_CAP of team slots). `player1`/`player2` are the two teammates of the SAME team, e.g. "Valy" +
 * "Vivian" register together as one team. Neither player's Plato ID may already sit in a pending/approved team,
 * for this server or any other — checked here in application code (no useful single-column unique index once a
 * row holds two names), mirroring the duplicate-detection pattern already used by functions/_join.ts. A rejected
 * row is simply ignored (doesn't count against the cap or the duplicate check), so its players may try again freely.
 */
export const onRequestPost = async ({ request, env }: Ctx) => {
  const b = await body(request);
  if (str(b.hp, 50)) return json({ ok: true }); // honeypot: pretend success to bots
  const serverId = str(b.serverId, 10), player1 = str(b.player1, 80), player2 = str(b.player2, 80);
  if (!serverId || !player1 || !player2) return json({ ok: false, error: 'required' }, 400);
  if (!isServerId(serverId)) return json({ ok: false, error: 'bad_server' }, 400);
  if (!validId(player1) || !validId(player2)) return json({ ok: false, error: 'bad_id' }, 400);
  if (key(player1) === key(player2)) return json({ ok: false, error: 'same_id' }, 400);
  if (!(await verifyCaptcha(env, b.cf, request))) return json({ ok: false, error: 'captcha' }, 403); // captcha first: bots without a token never reach the counters
  if (await tooFast(env, request, `sv-${serverId}`)) return json({ ok: false, error: 'slow' }, 429);
  await ensureTable(env);

  const { results: live } = await env.DB
    .prepare("SELECT server_id, player1, player2 FROM server_regs WHERE status != 'rejected'")
    .all<{ server_id: string; player1: string; player2: string }>();
  const k1 = key(player1), k2 = key(player2);
  const clash = (live ?? []).find((r) => [key(r.player1), key(r.player2)].some((k) => k === k1 || k === k2));
  if (clash) return json({ ok: false, error: clash.server_id === serverId ? 'duplicate' : 'duplicate_other_server', server: clash.server_id }, 409);

  const slots = (live ?? []).filter((r) => r.server_id === serverId).length;
  if (slots >= TEAM_CAP) return json({ ok: false, error: 'full' }, 409);

  await env.DB.prepare('INSERT INTO server_regs (server_id, player1, player2) VALUES (?, ?, ?)').bind(serverId, player1, player2).run();
  return json({ ok: true, status: 'pending' });
};

/** Public: the approved roster for the page — a per-server team count and the approved teams themselves (each
 *  team as its two Plato IDs), shown on the page once a server's admin approves them; no other field of
 *  server_regs is exposed here. */
export const onRequestGet = async ({ env }: Ctx) => {
  await ensureTable(env);
  const counts: Record<string, number> = {};
  const teams: Record<string, { player1: string; player2: string }[]> = {};
  try {
    const { results } = await env.DB.prepare("SELECT server_id, player1, player2 FROM server_regs WHERE status='approved' ORDER BY decided_at ASC, id ASC").all<{ server_id: string; player1: string; player2: string }>();
    for (const r of results ?? []) { counts[r.server_id] = (counts[r.server_id] ?? 0) + 1; (teams[r.server_id] ??= []).push({ player1: r.player1, player2: r.player2 }); }
  } catch { /* table not ready yet */ }
  return json({ ok: true, counts, teams, cap: TEAM_CAP });
};
