-- Learners sign in with their own password. Progress belongs to the learner id, so a new password keeps it.
CREATE TABLE IF NOT EXISTS learners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
-- Password hashes are kept apart: this table is never copied to GitHub.
CREATE TABLE IF NOT EXISTS learner_passwords (
  learner INTEGER PRIMARY KEY,
  hash TEXT NOT NULL UNIQUE
);
-- Ids start above 100: numbers 1-10 carried test data of the former access codes.
INSERT INTO learners (id, name, active, created_at) VALUES (100, '-', 0, '');
DELETE FROM learners WHERE id = 100;
