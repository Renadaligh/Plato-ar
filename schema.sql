-- Elite database (Cloudflare D1). Run once: npx wrangler d1 execute plato-db --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS news (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT 'update',
  title_en TEXT NOT NULL DEFAULT '', title_ar TEXT NOT NULL DEFAULT '',
  summary_en TEXT NOT NULL DEFAULT '', summary_ar TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '', name_ar TEXT NOT NULL DEFAULT '',
  format_en TEXT NOT NULL DEFAULT '', format_ar TEXT NOT NULL DEFAULT '',
  prize_en TEXT NOT NULL DEFAULT '', prize_ar TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
  filled INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL DEFAULT 'solo',
  tier TEXT NOT NULL DEFAULT 'regular',
  register_url TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '',
  winner_en TEXT NOT NULL DEFAULT '', winner_ar TEXT NOT NULL DEFAULT '', winner_members TEXT NOT NULL DEFAULT '', image_pos TEXT NOT NULL DEFAULT '', bracket TEXT NOT NULL DEFAULT '', stream_url TEXT NOT NULL DEFAULT '', stream_live INTEGER NOT NULL DEFAULT 0,
  owner_id TEXT NOT NULL DEFAULT '', bracket_id TEXT NOT NULL DEFAULT '', review TEXT NOT NULL DEFAULT 'approved', review_note TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament_id TEXT NOT NULL, tournament_name TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'solo',
  plato_id TEXT NOT NULL, team_name TEXT NOT NULL DEFAULT '', members TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'ar',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS reg_unique ON registrations (tournament_id, lower(plato_id));
-- Games managed from the dashboard. A row overrides a built-in game with the same id (empty text = keep the default),
-- or adds a custom game (custom = 1). hidden = 1 hides the game from the site.
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  genre TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '', name_ar TEXT NOT NULL DEFAULT '',
  tagline_en TEXT NOT NULL DEFAULT '', tagline_ar TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  hidden INTEGER NOT NULL DEFAULT 0,
  custom INTEGER NOT NULL DEFAULT 0,
  tournament_only INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT ''
);
-- Existing database? Add the tournament tier once:
--   ALTER TABLE tournaments ADD COLUMN tier TEXT NOT NULL DEFAULT 'regular';
--   ALTER TABLE games ADD COLUMN tournament_only INTEGER NOT NULL DEFAULT 0;
--   ALTER TABLE games ADD COLUMN details TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN winner_members TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN image_pos TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN bracket TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN stream_url TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN stream_live INTEGER NOT NULL DEFAULT 0;
--   Community tournaments (listed by bracket-tool users): run these two, one at a time.
--   ALTER TABLE tournaments ADD COLUMN owner_id TEXT NOT NULL DEFAULT '';
--   ALTER TABLE tournaments ADD COLUMN bracket_id TEXT NOT NULL DEFAULT '';
--   Review of community tournaments (pending / approved / rejected; old rows stay approved): run these two, one at a time.
--   ALTER TABLE tournaments ADD COLUMN review TEXT NOT NULL DEFAULT 'approved';
--   ALTER TABLE tournaments ADD COLUMN review_note TEXT NOT NULL DEFAULT '';
--   Seats: total = 0 means unlimited.

-- Visitor accounts + the public bracket tool (Discord / Google sign-in). New installs get these from this file;
-- existing databases: run each CREATE below once in the D1 console (one statement at a time).
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, provider_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, handle TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS users_provider ON users (provider, provider_id);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS user_brackets (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', data TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  share INTEGER NOT NULL DEFAULT 0, live INTEGER NOT NULL DEFAULT 0, stream_url TEXT NOT NULL DEFAULT ''
);
-- Existing databases (user_brackets already created): run these two, one at a time.
--   ALTER TABLE user_brackets ADD COLUMN share INTEGER NOT NULL DEFAULT 0;
--   ALTER TABLE user_brackets ADD COLUMN live INTEGER NOT NULL DEFAULT 0;   -- (= "stream is on now")
--   ALTER TABLE user_brackets ADD COLUMN stream_url TEXT NOT NULL DEFAULT '';
-- Co-editors of a bracket (the owner adds people by their username):
CREATE TABLE IF NOT EXISTS bracket_editors (
  bracket_id TEXT NOT NULL, user_id TEXT NOT NULL, added_at TEXT NOT NULL, perms TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (bracket_id, user_id)
);
CREATE INDEX IF NOT EXISTS bracket_editors_user ON bracket_editors (user_id);
-- What each co-editor may do (existing databases: run once). Empty = the old permissions (tree + tournament info), so nobody loses anything:
--   ALTER TABLE bracket_editors ADD COLUMN perms TEXT NOT NULL DEFAULT '';
-- Shared editing of a SITE tournament (the owner of the dashboard adds people, up to 10 per tournament): kind 'admin' = who is an admin username,
-- kind 'user' = who is a member's id (he opens it in the organisers' tool). perms = JSON list from: tree, info (admins only), join, regs. Existing databases: run once.
CREATE TABLE IF NOT EXISTS tournament_editors (
  tournament_id TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, perms TEXT NOT NULL DEFAULT '', added_by TEXT NOT NULL DEFAULT '', added_at TEXT NOT NULL,
  PRIMARY KEY (tournament_id, kind, who)
);
CREATE INDEX IF NOT EXISTS tournament_editors_who ON tournament_editors (kind, who);
-- Usernames (existing databases: run once):  ALTER TABLE users ADD COLUMN handle TEXT NOT NULL DEFAULT '';
-- Email sign-in links (one-time, 15 minutes):
CREATE TABLE IF NOT EXISTS login_links (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS user_brackets_user ON user_brackets (user_id, updated_at);

-- Admin accounts (the owner row is created automatically at the first owner login)
CREATE TABLE IF NOT EXISTS admins (
  username TEXT PRIMARY KEY,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  perms TEXT NOT NULL DEFAULT '{}',
  must_change INTEGER NOT NULL DEFAULT 1,
  temp_expires INTEGER NOT NULL DEFAULT 0,
  disabled INTEGER NOT NULL DEFAULT 0,
  locked INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0,
  last_login INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  recovery INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions(username);

-- Admin audit log: append-only (the app only ever INSERTs; there is no update/delete route). Kept forever. No IP addresses.
CREATE TABLE IF NOT EXISTS admin_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  username TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_admin_log_at ON admin_log(at);
-- Optional hard lock at database level (run each as ONE statement): rows can then never be changed even by mistake.
-- CREATE TRIGGER IF NOT EXISTS admin_log_no_update BEFORE UPDATE ON admin_log BEGIN SELECT RAISE(ABORT, 'append-only'); END;
-- CREATE TRIGGER IF NOT EXISTS admin_log_no_delete BEFORE DELETE ON admin_log BEGIN SELECT RAISE(ABORT, 'append-only'); END;

-- Registration link of a bracket (#/join/<id>): settings + sign-ups (run once; new tables, nothing existing changes)
CREATE TABLE IF NOT EXISTS bracket_join (
  bracket_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'solo', cap INTEGER NOT NULL DEFAULT 0,
  closes_at INTEGER NOT NULL DEFAULT 0, closed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS bracket_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, bracket_id TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'solo',
  plato_id TEXT NOT NULL, team_name TEXT NOT NULL DEFAULT '', members TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bracket_signups_b ON bracket_signups (bracket_id, id);

-- Registration page picture + tournament start date (run once, each as ONE statement; the page keeps working without them, the picture / date just cannot be saved)
-- ALTER TABLE bracket_join ADD COLUMN cover TEXT NOT NULL DEFAULT '';
-- ALTER TABLE bracket_join ADD COLUMN starts_at TEXT NOT NULL DEFAULT '';
-- ALTER TABLE bracket_join ADD COLUMN description TEXT NOT NULL DEFAULT '';
-- ALTER TABLE bracket_join ADD COLUMN title_en TEXT NOT NULL DEFAULT '';
-- ALTER TABLE bracket_join ADD COLUMN done_msg TEXT NOT NULL DEFAULT '';
-- Email notifications for community tournaments (review / approved / rejected): the address an organiser gives (optional column; without it the account's email is used)
-- ALTER TABLE users ADD COLUMN notify_email TEXT NOT NULL DEFAULT '';
-- Admins add their own email in the dashboard ("إيميل الإشعارات") to hear about tournaments waiting for review (needs RESEND_API_KEY + MAIL_FROM):
-- ALTER TABLE admins ADD COLUMN email TEXT NOT NULL DEFAULT '';

-- Site visit counters for the dashboard (run once). One row per day (Riyadh time); no personal data is stored.
-- views = pages opened, visits = browser sessions (a visitor who opens ten pages is 10 views and 1 visit).
CREATE TABLE IF NOT EXISTS page_views (day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0);

-- Birthday page (/fear). These tables are also created automatically the first time the page's API is used, so running this is optional.
-- A disc's drawing, photo and message are all optional on their own (at least one of the three is
-- required) — burning a disc and dropping a memory used to be two separate features/tables; now a
-- disc can carry a photo instead of (or without) a drawing, which is what `photo` is for.
CREATE TABLE IF NOT EXISTS fear_discs (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, message TEXT NOT NULL, label TEXT NOT NULL, pixels TEXT NOT NULL, photo TEXT NOT NULL DEFAULT '', cursed INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', device TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fear_board (k TEXT PRIMARY KEY, done TEXT NOT NULL, locked INTEGER NOT NULL DEFAULT 0, per_day INTEGER NOT NULL DEFAULT 30);
CREATE TABLE IF NOT EXISTS fear_usage (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, who));

-- Servers Tournament page: one sign-up per Plato ID (any server), always starting as 'pending' until an admin
-- approves it. Also created automatically the first time its API is used, so running this is optional.
CREATE TABLE IF NOT EXISTS server_regs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id TEXT NOT NULL, plato_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at TEXT NOT NULL DEFAULT '', decided_by TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS server_regs_plato ON server_regs (lower(plato_id));
-- Existing databases that already added the 'regs' permission for admins: give existing admins the new 'approve' action by hand if you want them to decide sign-ups (owner always has it).

-- Individual roster (public signup disabled). Existing approved names migrate once on first API use.
CREATE TABLE IF NOT EXISTS server_roster_players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id TEXT NOT NULL,
  plato_id TEXT NOT NULL COLLATE NOCASE UNIQUE
);
CREATE TABLE IF NOT EXISTS server_roster_migrations (name TEXT PRIMARY KEY);

-- Per-server delegation: the owner assigns a bracket-tool member (by @handle) to manage one server's participants
-- (add, edit and delete players on the assigned server). Also created
-- automatically the first time its API is used, so running this is optional.
CREATE TABLE IF NOT EXISTS servers_editors (
  server_id TEXT NOT NULL, user_id TEXT NOT NULL,
  added_by TEXT NOT NULL DEFAULT '', added_at TEXT NOT NULL,
  PRIMARY KEY (server_id, user_id)
);

-- Servers Tournament sponsors (also initialized on first owner dashboard visit).
CREATE TABLE IF NOT EXISTS servers_sponsors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  amount TEXT NOT NULL CHECK(length(trim(amount)) BETWEEN 1 AND 80)
);

-- Fear birthday sponsors (also initialized by functions/_fear.ts).
CREATE TABLE IF NOT EXISTS fear_sponsors (id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fear_settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
