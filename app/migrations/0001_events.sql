-- Diagnostic events. Migrations must stay additive: a code rollback does not revert them.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  value_ms INTEGER,
  version TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
