import { guard } from '../../_admin';
import { json, type Ctx } from '../../_lib';
import { ensureTeams, type RosterTeam } from '../../_serversRoster';

// The site dashboard retains its existing read-only overview and delegation controls.
export const onRequestGet = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'regs', 'view'); if (a instanceof Response) return a;
  await ensureTeams(env);
  const { results } = await env.DB.prepare('SELECT id, server_id, player1, player2 FROM server_roster_teams ORDER BY server_id, id').all<RosterTeam>();
  return json(results);
};
export const onRequestPost = async () => json({ error: 'registration_closed' }, 405);
