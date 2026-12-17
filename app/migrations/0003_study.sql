-- Spaced repetition per learner. A review id makes a repeated request harmless.
CREATE TABLE IF NOT EXISTS cards (
  learner INTEGER NOT NULL,
  item TEXT NOT NULL,
  card TEXT NOT NULL,
  due TEXT NOT NULL,
  added_day TEXT NOT NULL,
  PRIMARY KEY (learner, item)
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  learner INTEGER NOT NULL,
  item TEXT NOT NULL,
  rating INTEGER NOT NULL,
  ts TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reviews_learner ON reviews (learner, ts);
