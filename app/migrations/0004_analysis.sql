-- One stored result per conversation, and the mistakes that go into repetition.
CREATE TABLE IF NOT EXISTS sessions (
  learner INTEGER NOT NULL,
  id TEXT NOT NULL,
  scenario TEXT NOT NULL,
  ts TEXT NOT NULL,
  used INTEGER NOT NULL,
  result TEXT NOT NULL,
  PRIMARY KEY (learner, id)
);
CREATE TABLE IF NOT EXISTS mistakes (
  learner INTEGER NOT NULL,
  item TEXT NOT NULL,
  said TEXT NOT NULL,
  better TEXT NOT NULL,
  why TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (learner, item)
);
