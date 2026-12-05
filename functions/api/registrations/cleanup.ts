import { guard } from '../../_admin';
import { body, json, str, type Ctx } from '../../_lib';
import { cleanupRegs } from '../../_cleanup';

/** Spam clean-up for a dashboard admin who may delete registrations: body { tournamentId, since, dry? }. See _cleanup.ts. */
export const onRequestPost = async ({ request, env }: Ctx) => {
  const a = await guard(request, env, 'regs', 'delete'); if (a instanceof Response) return a;
  const b = await body(request);
  const tid = str(b.tournamentId, 80);
  if (!tid) return json({ error: 'invalid' }, 400);
  return cleanupRegs(env, tid, tid.startsWith('u-') ? tid.slice(2) : tid, b, a.username);
};
