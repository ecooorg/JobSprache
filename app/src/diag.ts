// Diagnostic event log backed by D1. No IP addresses or user identifiers are stored.
export const DAILY_EVENT_CAP = 20_000; // ten learners practising daily stay well below this
// Events posted to the public /api/log endpoint have their own, smaller daily budget, so an anonymous sender can never
// use up the budget of the Worker's own diagnostics (audit 2026-12-18, JS-02).
export const PUBLIC_DAILY_EVENT_CAP = 5000;
export type EventSource = "server" | "client";
export const MAX_BODY_BYTES = 4096;
const MAX_MESSAGE = 300;
const LEVELS = ["info", "warn", "error"] as const;

export interface ClientEvent {
  level: (typeof LEVELS)[number];
  kind: string;
  message: string;
  value_ms: number | null;
}

// Drop query strings and fragments so tokens in URLs never reach the log.
export function scrub(text: string): string {
  return text.replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, "$1").slice(0, MAX_MESSAGE);
}

export function parseEvent(raw: string): ClientEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { level, kind, message, value_ms } = data as Record<string, unknown>;
  if (!LEVELS.includes(level as ClientEvent["level"])) return null;
  if (typeof kind !== "string" || !/^[a-z0-9_.-]{1,40}$/.test(kind)) return null;
  if (typeof message !== "string") return null;
  let ms: number | null = null;
  if (value_ms !== undefined && value_ms !== null) {
    if (typeof value_ms !== "number" || !(value_ms >= 0 && value_ms <= 600_000)) return null;
    ms = Math.round(value_ms);
  }
  return { level: level as ClientEvent["level"], kind, message: scrub(message), value_ms: ms };
}

// Returns false when the diagnostic daily cap is reached. This is not a learner usage quota.
export async function insertEvent(
  db: D1Database,
  e: ClientEvent,
  version: string,
  source: EventSource = "server",
): Promise<boolean> {
  const cap = source === "client" ? PUBLIC_DAILY_EVENT_CAP : DAILY_EVENT_CAP;
  const result = await db
    .prepare(
      `INSERT INTO events (level, kind, message, value_ms, version, source)
       SELECT ?1, ?2, ?3, ?4, ?5, ?7
       WHERE (SELECT COUNT(*) FROM events WHERE source = ?7 AND ts >= strftime('%Y-%m-%dT00:00:00.000Z', 'now')) < ?6`,
    )
    .bind(e.level, e.kind, e.message, e.value_ms, version, cap, source)
    .run();
  return result.meta.changes > 0;
}

const LAST_DAY = "ts >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')";

export async function summary(db: D1Database) {
  const counts = await db
    .prepare(`SELECT level, COUNT(*) AS n FROM events WHERE ${LAST_DAY} GROUP BY level`)
    .all<{ level: string; n: number }>();
  const timings = await db
    .prepare(
      `WITH ranked AS (
         SELECT kind, value_ms,
                ROW_NUMBER() OVER (PARTITION BY kind ORDER BY value_ms) AS rn,
                COUNT(*) OVER (PARTITION BY kind) AS n
         FROM events WHERE value_ms IS NOT NULL AND ${LAST_DAY}
       )
       SELECT kind, n,
              CAST(ROUND(AVG(CASE WHEN rn IN ((n + 1) / 2, (n + 2) / 2) THEN value_ms END)) AS INTEGER) AS median_ms,
              MAX(CASE WHEN rn = CAST((n * 95 + 99) / 100 AS INTEGER) THEN value_ms END) AS p95_ms
       FROM ranked GROUP BY kind, n`,
    )
    .all<{ kind: string; n: number; median_ms: number; p95_ms: number }>();
  const modelUsage = await db
    .prepare(
      `WITH parsed AS (
         SELECT kind, substr(message, 1, instr(message, '|') - 1) AS slot,
                substr(message, instr(message, '|') + 1) AS model, value_ms
         FROM events
         WHERE kind IN ('turn.model', 'analysis.model', 'live.model', 'live.turn') AND instr(message, '|') > 0 AND ${LAST_DAY}
       ), ranked AS (
         SELECT kind, slot, model, value_ms,
                ROW_NUMBER() OVER (PARTITION BY kind, slot, model ORDER BY value_ms) AS rn,
                COUNT(*) OVER (PARTITION BY kind, slot, model) AS n
         FROM parsed
       )
       SELECT kind, slot, model, n AS successes,
              CAST(ROUND(AVG(CASE WHEN rn IN ((n + 1) / 2, (n + 2) / 2) THEN value_ms END)) AS INTEGER) AS median_ms,
              MAX(CASE WHEN rn = CAST((n * 95 + 99) / 100 AS INTEGER) THEN value_ms END) AS p95_ms
       FROM ranked GROUP BY kind, slot, model, n ORDER BY kind, slot, model`,
    )
    .all<{ kind: string; slot: string; model: string; successes: number; median_ms: number; p95_ms: number }>();
  const modelAttempts = await db
    .prepare(
      `WITH raw AS (
         SELECT substr(message, 1, instr(message, '|') - 1) AS slot,
                substr(message, instr(message, '|') + 1) AS rest, value_ms
         FROM events WHERE kind = 'turn.attempt' AND instr(message, '|') > 0 AND ${LAST_DAY}
       ), parsed AS (
         SELECT slot, substr(rest, 1, instr(rest, '|') - 1) AS model,
                substr(rest, instr(rest, '|') + 1) AS outcome, value_ms
         FROM raw WHERE instr(rest, '|') > 0
       ), ranked AS (
         SELECT slot, model, outcome, value_ms,
                ROW_NUMBER() OVER (PARTITION BY slot, model, outcome ORDER BY value_ms) AS rn,
                COUNT(*) OVER (PARTITION BY slot, model, outcome) AS n
         FROM parsed
       )
       SELECT slot, model, outcome, n AS attempts,
              CAST(ROUND(AVG(CASE WHEN rn IN ((n + 1) / 2, (n + 2) / 2) THEN value_ms END)) AS INTEGER) AS median_ms,
              MAX(CASE WHEN rn = CAST((n * 95 + 99) / 100 AS INTEGER) THEN value_ms END) AS p95_ms
       FROM ranked GROUP BY slot, model, outcome, n ORDER BY slot, model, outcome`,
    )
    .all<{ slot: string; model: string; outcome: string; attempts: number; median_ms: number; p95_ms: number }>();
  const keyErrors = await db
    .prepare(
      `SELECT kind, substr(message, 1, instr(message, '|') - 1) AS slot,
              substr(message, instr(message, '|') + 1) AS reason, COUNT(*) AS failures
       FROM events
       WHERE kind IN ('turn.key_error', 'analysis.key_error', 'live.key_error') AND instr(message, '|') > 0 AND ${LAST_DAY}
       GROUP BY kind, slot, reason ORDER BY failures DESC`,
    )
    .all<{ kind: string; slot: string; reason: string; failures: number }>();
  const problems = await db
    .prepare(
      `SELECT ts, level, kind, message, version FROM events
       WHERE level IN ('warn', 'error') ORDER BY id DESC LIMIT 20`,
    )
    .all();
  return {
    last_24h: Object.fromEntries(counts.results.map((r) => [r.level, r.n])),
    timings: timings.results,
    model_usage: modelUsage.results,
    model_attempts: modelAttempts.results,
    key_errors: keyErrors.results,
    recent_problems: problems.results,
  };
}
