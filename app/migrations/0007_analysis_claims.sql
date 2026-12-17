-- Atomic claim for one analysis per learner/session across Worker isolates.
CREATE TABLE IF NOT EXISTS analysis_claims (
  learner INTEGER NOT NULL,
  id TEXT NOT NULL,
  token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY (learner, id)
);
CREATE INDEX IF NOT EXISTS analysis_claims_expiry_idx ON analysis_claims(expires_at);
