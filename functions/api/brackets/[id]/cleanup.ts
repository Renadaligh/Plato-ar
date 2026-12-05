import { allows, bracketAccess } from '../../../_access';
import { currentUser, sameOrigin } from '../../../_auth';
import { body, denied, json, type Ctx } from '../../../_lib';
import { cleanupRegs } from '../../../_cleanup';

/** Spam clean-up for the organiser: the owner, or a co-editor with the registrants permission. See _cleanup.ts. */
export const onRequestPost = async (ctx: Ctx) => {
  if (!sameOrigin(ctx.request)) return json({ error: 'forbidden' }, 403);
  const u = await currentUser(ctx.request, ctx.env);
  if (!u) return denied();
  const acc = await bracketAccess(ctx.env, ctx.params.id, u.id);
  if (!acc || !allows(acc, 'regs')) return json({ error: 'not_found' }, 404);
  return cleanupRegs(ctx.env, acc.site ? ctx.params.id : `u-${ctx.params.id}`, ctx.params.id, await body(ctx.request));
};
