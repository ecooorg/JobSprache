// One Gemini call with rotation over the shared pool, used by every route that calls the model.
import { insertEvent } from "./diag";
import { coolGeminiKey, keyNames, nextGeminiKeys, withGeminiKeyFallback } from "./keys";
import type { Env } from "./worker";

/** How many key slots are configured; never the keys themselves. */
export const poolSize = (env: Env) => keyNames.filter((name) => Boolean(env[name as keyof Env])).length;

// Null when no key is configured. A rate-limited or rejected key is cooled down for everybody,
// and the failure is logged with the safe slot name under `<kind>.key_error`.
export async function withKeyPool<T>(
  env: Env & { DB: D1Database },
  version: string,
  kind: "turn" | "translate" | "analysis",
  run: (key: string, slot: string) => Promise<T>,
  deadlineMs?: number,
): Promise<{ value: T; slot: string } | null> {
  const keys = await nextGeminiKeys(env.DB, (name) => env[name as keyof Env] as string | undefined);
  if (!keys.length) return null;
  return withGeminiKeyFallback(keys, run, async (slot, reason) => {
    await coolGeminiKey(env.DB, slot, reason);
    await insertEvent(env.DB, { level: "warn", kind: `${kind}.key_error`, message: `${slot}|${reason}`, value_ms: null }, version);
  }, deadlineMs);
}
