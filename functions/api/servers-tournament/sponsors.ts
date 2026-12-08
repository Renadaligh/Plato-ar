import { json, type Ctx } from '../../_lib';
import { listSponsors } from '../../_serversSponsors';

export const onRequestGet = async ({ env }: Ctx) => {
  try { return json(await listSponsors(env)); }
  catch (e) {
    // The first admin visit initializes the table on existing deployments.
    if (/no such table:\s*servers_sponsors\b/i.test(String(e))) return json([]);
    return json({ error: 'sponsors_unavailable' }, 503);
  }
};
