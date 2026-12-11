import { json, type Ctx } from '../../_lib';
import { ensureRoster, PLAYER_CAP, type RosterPlayer } from '../../_serversRoster';

// Registration now happens through the captain; even old cached forms cannot submit.
export const onRequestPost = async () => json({ ok: false, error: 'registration_closed' }, 405);
export const onRequestGet = async ({ env }: Ctx) => {
  await ensureRoster(env);
  const { results } = await env.DB.prepare('SELECT id, server_id, plato_id FROM server_roster_players ORDER BY id').all<RosterPlayer>();
  const players: Record<string, { id: number; username: string }[]> = {};
  const counts: Record<string, number> = {};
  for (const r of results) {
    (players[r.server_id] ??= []).push({ id: r.id, username: r.plato_id });
    counts[r.server_id] = (counts[r.server_id] ?? 0) + 1;
  }
  return json({ ok: true, players, counts, cap: PLAYER_CAP });
};
