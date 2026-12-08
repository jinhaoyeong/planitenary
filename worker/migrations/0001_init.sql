-- What both phones share. Each saved list (a trip's plan, its budget, its
-- checklist, ...) is one row, the same text the app keeps on the phone.
CREATE TABLE docs (
  key TEXT PRIMARY KEY,
  value TEXT,                -- NULL once removed
  version INTEGER NOT NULL,  -- goes up by one on every save
  seq INTEGER NOT NULL,      -- order of saves across all rows, for "what's new"
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX docs_seq ON docs (seq);

-- Photos, documents and screenshots, in pieces small enough for one row each.
CREATE TABLE files (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  chunks INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE file_chunks (
  file_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (file_id, idx)
);

-- Wrong passcodes, to slow down guessing.
CREATE TABLE unlock_attempts (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX unlock_attempts_ip ON unlock_attempts (ip, at);
CREATE INDEX unlock_attempts_at ON unlock_attempts (at);

-- The server's own settings, such as the key that signs who's unlocked.
CREATE TABLE settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
