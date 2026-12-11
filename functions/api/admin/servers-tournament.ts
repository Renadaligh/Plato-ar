import { guard } from '../../_admin';
import { json, type Ctx } from '../../_lib';
import { ensureRoster, type RosterPlayer } from '../../_serversRoster';

// The site dashboard retains its existing read-only overview and delegation controls.
export const onRequestGet = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'regs', 'view'); if (a instanceof Response) return a;
  await ensureRoster(env);
  const { results } = await env.DB.prepare('SELECT id, server_id, plato_id FROM server_roster_players ORDER BY server_id, id').all<RosterPlayer>();
  return json(results);
};
export const onRequestPost = async () => json({ error: 'registration_closed' }, 405);
