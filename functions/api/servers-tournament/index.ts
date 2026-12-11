import { json, type Ctx } from '../../_lib';
import { ensureTeams, TEAM_CAP, type RosterTeam } from '../../_serversRoster';

export const onRequestPost = async () => json({ ok: false, error: 'registration_closed' }, 405);
export const onRequestGet = async ({ env }: Ctx) => {
  await ensureTeams(env);
  const { results } = await env.DB.prepare('SELECT id, server_id, player1, player2 FROM server_roster_teams ORDER BY id').all<RosterTeam>();
  const teams: Record<string, Omit<RosterTeam, 'server_id'>[]> = {};
  const counts: Record<string, number> = {};
  for (const r of results) {
    (teams[r.server_id] ??= []).push({ id: r.id, player1: r.player1, player2: r.player2 });
    counts[r.server_id] = (counts[r.server_id] ?? 0) + 1;
  }
  return json({ ok: true, teams, counts, cap: TEAM_CAP });
};
