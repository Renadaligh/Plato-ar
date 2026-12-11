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

export const TEAM_CAP = 8;
export type RosterTeam = { id: number; server_id: string; player1: string; player2: string };
// Keep the individual roster as a backup. Restore only pairs whose two members still exist
// on the current roster; never bring back a deleted player or guess a partner for a new name.
export async function ensureTeams(env: Ctx['env']) {
  await ensureRoster(env);
  const db = env.DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS server_roster_teams (id INTEGER PRIMARY KEY AUTOINCREMENT, server_id TEXT NOT NULL, player1 TEXT NOT NULL COLLATE NOCASE, player2 TEXT NOT NULL COLLATE NOCASE DEFAULT '')").run();
  const marker = 'restore-teams-v2';
  if (await db.prepare('SELECT name FROM server_roster_migrations WHERE name=?').bind(marker).first()) return;
  const { results } = await db.prepare('PRAGMA table_info(server_regs)').all<{name: string}>();
  const cols = new Set(results.map(r => r.name));
  const statements = [];
  if (cols.has('player1') && cols.has('player2')) {
    statements.push(db.prepare(`WITH candidates AS (
      SELECT r.id AS old_id, a.id AS a_id, b.id AS b_id, a.server_id, a.plato_id AS player1, b.plato_id AS player2
      FROM server_regs r JOIN server_roster_players a ON a.server_id=r.server_id AND a.plato_id=trim(r.player1) COLLATE NOCASE
      JOIN server_roster_players b ON b.server_id=r.server_id AND b.plato_id=trim(r.player2) COLLATE NOCASE
      WHERE r.status='approved' AND a.id!=b.id
    ) INSERT INTO server_roster_teams (id, server_id, player1, player2)
    SELECT min(c.a_id,c.b_id),c.server_id,c.player1,c.player2 FROM candidates c
    WHERE NOT EXISTS (SELECT 1 FROM candidates earlier WHERE earlier.old_id<c.old_id AND (earlier.a_id IN (c.a_id,c.b_id) OR earlier.b_id IN (c.a_id,c.b_id)))
    AND NOT EXISTS (SELECT 1 FROM server_roster_migrations WHERE name=?)`).bind(marker));
  }
  statements.push(db.prepare(`INSERT INTO server_roster_teams (id,server_id,player1,player2)
    SELECT p.id,p.server_id,p.plato_id,'' FROM server_roster_players p
    WHERE NOT EXISTS (SELECT 1 FROM server_roster_teams t WHERE p.plato_id=t.player1 COLLATE NOCASE OR p.plato_id=t.player2 COLLATE NOCASE)
    AND NOT EXISTS (SELECT 1 FROM server_roster_migrations WHERE name=?)`).bind(marker));
  statements.push(db.prepare('INSERT OR IGNORE INTO server_roster_migrations (name) VALUES (?)').bind(marker));
  await (db as BatchDB).batch(statements);
}
