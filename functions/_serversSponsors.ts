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
// Contributions are free text (e.g. "2,000 pips"). Sort by the first number,
// preserving the display text and the insertion order for equal values.
function contributionValue(amount: string): number {
  const normalized = amount
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0))
    .replace(/٬/g, ',').replace(/٫/g, '.');
  const match = normalized.match(/[-+]?\d+(?:(?:,|[ \u00a0\u202f])\d{3}(?!\d))*(?:\.\d+)?/);
  if (!match) return -Infinity;
  const value = Number(match[0].replace(/[, \u00a0\u202f]/g, ''));
  return Number.isFinite(value) ? value : -Infinity;
}
export async function listSponsors(env: Env): Promise<Sponsor[]> {
  const { results } = await env.DB.prepare('SELECT id, name, amount FROM servers_sponsors ORDER BY id ASC').all<Sponsor>();
  return (results ?? []).sort((a, b) => {
    const av = contributionValue(a.amount), bv = contributionValue(b.amount);
    return av === bv ? a.id - b.id : av > bv ? -1 : 1;
  });
}
