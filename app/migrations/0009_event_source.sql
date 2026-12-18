-- Separate daily budgets for public client events and the Worker's own diagnostics (audit 2026-12-18, JS-02).
-- Additive: existing rows are server events; a code rollback ignores the column.
ALTER TABLE events ADD COLUMN source TEXT NOT NULL DEFAULT 'server';
CREATE INDEX IF NOT EXISTS events_source_ts ON events (source, ts);
