import type { Env } from './_lib';

export type Sponsor = { id: number; name: string; amount: string };
export const SPONSORS_SCHEMA = `CREATE TABLE IF NOT EXISTS servers_sponsors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  amount TEXT NOT NULL CHECK(length(trim(amount)) BETWEEN 1 AND 80)
)`;
export async function ensureSponsorsTable(env: Env) {
  await env.DB.prepare(SPONSORS_SCHEMA).run();
}
export async function listSponsors(env: Env): Promise<Sponsor[]> {
  const { results } = await env.DB.prepare('SELECT id, name, amount FROM servers_sponsors ORDER BY id ASC').all<Sponsor>();
  return results ?? [];
}
