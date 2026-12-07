import { json, type Ctx } from '../../_lib';
import { myServers } from '../../_serversAccess';

/** Which servers the signed-in bracket-tool visitor may manage. The tool shows the "Servers Tournament" tab only when this is non-empty. */
export const onRequestGet = async ({ request, env }: Ctx) => json({ servers: await myServers(request, env) });
