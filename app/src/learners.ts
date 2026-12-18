// Learner access codes identify learning profiles only. Gemini credentials are never assigned
// to learners: every authenticated learner shares the same global pool and provider quotas.
export const LEARNER_COUNT = 10; // ten learner profiles, plus the Owner
export const GEMINI_KEY_SLOTS = 10; // one shared pool of ten configured secret slots

export const keyName = (slot: number) => (slot ? `GEMINI_API_KEY_${slot}` : "GEMINI_API_KEY");

export async function accessCode(passphrase: string, learner: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`jobsprache-access-v1\n${passphrase}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`learner:${learner}`)));
  return `${learner}-${Array.from(mac.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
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
  const names = ["GEMINI_API_KEY", ...Array.from({ length: GEMINI_KEY_SLOTS - 1 }, (_, i) => `GEMINI_API_KEY_${i + 1}`)];
  const configured = names.flatMap((name, index) => {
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

export async function withGeminiKeyFallback<T>(
  keys: GeminiKey[],
  run: (key: string, slot: string) => Promise<T>,
  onFailure?: (slot: string, reason: string) => unknown,
): Promise<{ value: T; slot: string }> {
  const failures: string[] = [];
  for (const entry of keys) {
    try {
      return { value: await run(entry.key, entry.slot), slot: entry.slot };
    } catch (error) {
      const reason = error instanceof Error ? error.message.slice(0, 120) : "error";
      failures.push(`${entry.slot}:${reason}`);
      try {
        await onFailure?.(entry.slot, reason);
      } catch {
        // Diagnostics must never prevent trying the remaining shared credentials.
      }
    }
  }
  throw new Error(failures.join(";") || "all_keys_failed");
}
