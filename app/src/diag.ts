// Diagnostic event log backed by D1. No IP addresses or user identifiers are stored.
export const DAILY_EVENT_CAP = 2000;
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

// Returns false when the daily cap is reached. The cap is checked inside the insert statement.
export async function insertEvent(db: D1Database, e: ClientEvent, version: string): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO events (level, kind, message, value_ms, version)
       SELECT ?1, ?2, ?3, ?4, ?5
       WHERE (SELECT COUNT(*) FROM events WHERE ts >= strftime('%Y-%m-%dT00:00:00.000Z', 'now')) < ?6`,
    )
    .bind(e.level, e.kind, e.message, e.value_ms, version, DAILY_EVENT_CAP)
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
       SELECT kind, n, CAST(ROUND(AVG(value_ms)) AS INTEGER) AS median_ms
       FROM ranked WHERE rn IN ((n + 1) / 2, (n + 2) / 2) GROUP BY kind, n`,
    )
    .all<{ kind: string; n: number; median_ms: number }>();
  const problems = await db
    .prepare(
      `SELECT ts, level, kind, message, version FROM events
       WHERE level IN ('warn', 'error') ORDER BY id DESC LIMIT 20`,
    )
    .all();
  return {
    last_24h: Object.fromEntries(counts.results.map((r) => [r.level, r.n])),
    timings: timings.results,
    recent_problems: problems.results,
  };
}
