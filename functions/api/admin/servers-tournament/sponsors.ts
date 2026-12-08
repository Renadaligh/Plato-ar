import { guardOwner } from '../../../_admin';
import { sameOrigin } from '../../../_auth';
import { logAdmin } from '../../../_audit';
import { body, json, type Ctx } from '../../../_lib';
import { ensureSponsorsTable, listSponsors, type Sponsor } from '../../../_serversSponsors';

export const onRequestGet = async ({ request, env }: Ctx) => {
  const a = await guardOwner(request, env); if (a instanceof Response) return a;
  try { await ensureSponsorsTable(env); return json(await listSponsors(env)); }
  catch { return json({ error: 'sponsors_unavailable' }, 503); }
};

async function mutate({ request, env }: Ctx, action: 'add' | 'edit' | 'delete') {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403);
  const a = await guardOwner(request, env); if (a instanceof Response) return a;
  const b = await body(request);
  const id = b.id;
  if (action !== 'add' && (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0)) return json({ error: 'invalid_id' }, 400);
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const amount = typeof b.amount === 'string' ? b.amount.trim() : '';
  if (action !== 'delete' && (!name || name.length > 100 || !amount || amount.length > 80)) return json({ error: 'invalid_sponsor' }, 400);
  try {
    await ensureSponsorsTable(env);
    const old = action === 'add' ? null : await env.DB.prepare('SELECT id, name, amount FROM servers_sponsors WHERE id=?').bind(id).first<Sponsor>();
    if (action !== 'add' && !old) return json({ error: 'not_found' }, 404);
    if (action === 'add') await env.DB.prepare('INSERT INTO servers_sponsors (name, amount) VALUES (?,?)').bind(name, amount).run();
    else if (action === 'edit') await env.DB.prepare('UPDATE servers_sponsors SET name=?, amount=? WHERE id=?').bind(name, amount, id).run();
    else await env.DB.prepare('DELETE FROM servers_sponsors WHERE id=?').bind(id).run();
    await logAdmin(env, a.username, `servers.sponsor.${action}`, action === 'delete' ? old!.name : name, { before: old, after: action === 'delete' ? null : { name, amount } });
    return json({ ok: true, sponsors: await listSponsors(env) });
  } catch { return json({ error: 'sponsor_write_failed' }, 503); }
}
export const onRequestPost = (ctx: Ctx) => mutate(ctx, 'add');
export const onRequestPut = (ctx: Ctx) => mutate(ctx, 'edit');
export const onRequestDelete = (ctx: Ctx) => mutate(ctx, 'delete');
