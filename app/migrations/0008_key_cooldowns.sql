-- Global cooldowns for shared Gemini key slots after repeated provider 429/auth failures.
-- Cooldowns are shared across every Worker isolate and learner; cooled keys remain fallback-eligible.
CREATE TABLE IF NOT EXISTS key_cooldowns (
  slot TEXT PRIMARY KEY,
  until_ms INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('rate_limit', 'auth')),
  updated_at INTEGER NOT NULL
);
