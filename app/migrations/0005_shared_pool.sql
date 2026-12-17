-- Shared Gemini credential rotation for every learner and the Owner.
-- The cursor is global across all Cloudflare Worker isolates.
CREATE TABLE IF NOT EXISTS key_rotation (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  n INTEGER NOT NULL DEFAULT 0
);
