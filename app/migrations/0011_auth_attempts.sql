-- Wrong passwords per address and minute. The address is stored only as a keyed hash, rows live for a few
-- minutes and the table is never copied to GitHub.
CREATE TABLE IF NOT EXISTS auth_attempts (
  source TEXT NOT NULL,
  minute INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (source, minute)
);
