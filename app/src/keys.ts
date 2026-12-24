// The shared pool of Gemini keys. Credentials are never assigned to learners: everybody uses
// every configured key, and the provider quotas are shared.
// No imports: scripts/check-gemini.ts runs this file directly with Node.
export const GEMINI_KEY_SLOTS = 10; // one shared pool of ten configured secret slots

export const keyName = (slot: number) => (slot ? `GEMINI_API_KEY_${slot}` : "GEMINI_API_KEY");

export const keyNames = Array.from({ length: GEMINI_KEY_SLOTS }, (_, slot) => keyName(slot));

export interface GeminiKey { slot: string; key: string }

export const GEMINI_RATE_LIMIT_COOLDOWN_MS = 60_000;
export const GEMINI_AUTH_COOLDOWN_MS = 15 * 60_000;

// Cool down only provider-wide rate-limit/auth failures. Transient 5xx, network and timeout
// failures remain eligible on the next turn. All cooldowns are global across learners/isolates.
export async function coolGeminiKey(db: D1Database, slot: string, reason: string, now = Date.now()): Promise<boolean> {
  const authFailure = /http_(401|403)/.test(reason);
  const rateLimited = /http_429/.test(reason);
  if (!authFailure && !rateLimited) return false;
  const duration = authFailure ? GEMINI_AUTH_COOLDOWN_MS : GEMINI_RATE_LIMIT_COOLDOWN_MS;
  await db.prepare(`INSERT INTO key_cooldowns (slot, until_ms, reason, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (slot) DO UPDATE SET
      until_ms = MAX(key_cooldowns.until_ms, excluded.until_ms),
      reason = excluded.reason,
      updated_at = excluded.updated_at`)
    .bind(slot, now + duration, authFailure ? "auth" : "rate_limit", now).run();
  return true;
}

// Atomically advances one shared cursor in D1. Healthy slots are tried first; cooling slots
// remain in the shared pool as fallback, ordered by earliest cooldown expiry.
export async function nextGeminiKeys(
  db: D1Database,
  read: (name: string) => string | undefined,
  now = Date.now(),
): Promise<GeminiKey[]> {
  const configured = keyNames.flatMap((name, index) => {
    const key = read(name);
    return key ? [{ slot: `key_${index}`, key }] : [];
  });
  if (!configured.length) return [];
  const row = await db
    .prepare(`INSERT INTO key_rotation (id, n) VALUES (1, 1)
      ON CONFLICT (id) DO UPDATE SET n = n + 1 RETURNING n`)
    .first<{ n: number }>();
  if (!row) throw new Error("key_rotation_unavailable");
  const start = (row.n - 1) % configured.length;
  const rotated = [...configured.slice(start), ...configured.slice(0, start)];
  const coolingRows = await db.prepare("SELECT slot, until_ms FROM key_cooldowns WHERE until_ms > ?")
    .bind(now).all<{ slot: string; until_ms: number }>();
  const cooldowns = new Map((coolingRows.results ?? []).map((entry) => [entry.slot, entry.until_ms]));
  const available = rotated.filter((entry) => !cooldowns.has(entry.slot));
  const cooling = rotated.filter((entry) => cooldowns.has(entry.slot))
    .sort((a, b) => (cooldowns.get(a.slot) ?? 0) - (cooldowns.get(b.slot) ?? 0));
  return [...available, ...cooling];
}

// The browser waits 20 s for a reply, so the server must give up before that.
export const REPLY_DEADLINE_MS = 16_000;
// A refused or rate-limited key is the key's fault and the next one is tried at once. Any other
// failure would most likely repeat, so only one more key is spent on it.
const KEY_FAULT = /http_(401|403|429)/;
const MAX_OTHER_FAILURES = 2;

function before<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("deadline")), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export async function withGeminiKeyFallback<T>(
  keys: GeminiKey[],
  run: (key: string, slot: string) => Promise<T>,
  onFailure?: (slot: string, reason: string) => unknown,
  deadlineMs = REPLY_DEADLINE_MS,
): Promise<{ value: T; slot: string }> {
  const failures: string[] = [];
  const end = Date.now() + deadlineMs;
  let others = 0;
  for (const entry of keys) {
    const left = end - Date.now();
    if (left <= 0 || others >= MAX_OTHER_FAILURES) break;
    try {
      return { value: await before(run(entry.key, entry.slot), left), slot: entry.slot };
    } catch (error) {
      const reason = error instanceof Error ? error.message.slice(0, 120) : "error";
      failures.push(`${entry.slot}:${reason}`);
      if (!KEY_FAULT.test(reason)) others++;
      try {
        await onFailure?.(entry.slot, reason);
      } catch {
        // Diagnostics must never prevent trying the remaining shared credentials.
      }
    }
  }
  throw new Error(failures.join(";") || "all_keys_failed");
}
