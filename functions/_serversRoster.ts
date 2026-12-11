import type { Ctx } from './_lib';
import { SERVERS } from './_serversAccess';

export const PLAYER_CAP = 8;
export type RosterPlayer = { id: number; server_id: string; plato_id: string };
type DB = Ctx['env']['DB'];
// D1 batch is transactional, including the migration marker. Never re-import deleted players.
type BatchDB = DB & { batch(statements: ReturnType<DB['prepare']>[]): Promise<unknown> };
export async function ensureRoster(env: Ctx['env']) {
  const db = env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS server_roster_players (id INTEGER PRIMARY KEY AUTOINCREMENT, server_id TEXT NOT NULL, plato_id TEXT NOT NULL COLLATE NOCASE UNIQUE)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS server_roster_migrations (name TEXT PRIMARY KEY)').run();
  const marker = 'approved-players-v1';
  if (await db.prepare('SELECT name FROM server_roster_migrations WHERE name=?').bind(marker).first()) return;
  const { results } = await db.prepare('PRAGMA table_info(server_regs)').all<{name: string}>();
  const cols = new Set(results.map(r => r.name));
  const validServers = SERVERS.map(s => `'${s}'`).join(',');
  const old = cols.has('player1') && cols.has('player2') ?
    "SELECT id, server_id, player1 AS plato_id, 1 AS slot FROM server_regs WHERE status='approved' UNION ALL SELECT id, server_id, player2 AS plato_id, 2 AS slot FROM server_regs WHERE status='approved'" :
    cols.has('plato_id') ? "SELECT id, server_id, plato_id, 1 AS slot FROM server_regs WHERE status='approved'" : null;
  const statements = [];
  if (old) statements.push(db.prepare(`INSERT OR IGNORE INTO server_roster_players (server_id, plato_id) SELECT server_id, trim(plato_id) FROM (${old}) WHERE server_id IN (${validServers}) AND trim(plato_id) != '' AND NOT EXISTS (SELECT 1 FROM server_roster_migrations WHERE name=?) ORDER BY id, slot`).bind(marker));
  statements.push(db.prepare('INSERT OR IGNORE INTO server_roster_migrations (name) VALUES (?)').bind(marker));
  await (db as BatchDB).batch(statements);
}
