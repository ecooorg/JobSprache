-- One-time, short-lived WebSocket tickets. Store only a hash; never persist a passphrase.
CREATE TABLE IF NOT EXISTS live_tickets (
  token_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS live_tickets_expiry_idx ON live_tickets(expires_at);
