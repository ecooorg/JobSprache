// Learner access codes identify learning profiles only. Gemini credentials are never assigned
// to learners: every authenticated learner shares the same global pool and provider quotas.
export const LEARNER_COUNT = 10; // ten learner profiles, plus the Owner\nexport const GEMINI_KEY_SLOTS = 10; // one shared pool of ten configured secret slots

export const keyName = (learner: number) => (learner ? `GEMINI_API_KEY_${learner}` : "GEMINI_API_KEY");

export async function accessCode(passphrase: string, ownerKey: string, learner: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(`${ownerKey}\n${passphrase}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`learner:${learner}`)));
  return `${learner}-${Array.from(mac.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export interface GeminiKey { slot: string; key: string }

// Atomically advances one shared cursor in D1. This coordinates every Worker isolate and all
// learners. A request starts at the next configured key, then tries the rest of the pool.
export async function nextGeminiKeys(
  db: D1Database,
  read: (name: string) => string | undefined,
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
  return [...configured.slice(start), ...configured.slice(0, start)];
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
      failures.push(entry.slot + ":" + reason);
      try {
        await onFailure?.(entry.slot, reason);
      } catch {
        // Diagnostics must never prevent trying the remaining shared credentials.
      }
    }
  }
  throw new Error(failures.join(";") || "all_keys_failed");
}
