// Each learner spends only their own Gemini key. Learner 0 is the Owner (APP_PASSPHRASE);
// learners 1-9 get an access code derived from it, so no further secrets are needed. The Owner's API key
// is mixed in: its randomness stops a learner from guessing a short passphrase from their own code.
export const LEARNERS = 10;

export const keyName = (learner: number) => (learner ? `GEMINI_API_KEY_${learner}` : "GEMINI_API_KEY");

export async function accessCode(passphrase: string, ownerKey: string, learner: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(`${ownerKey}\n${passphrase}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`learner:${learner}`)));
  return `${learner}-${Array.from(mac.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}


// All configured credentials form one shared pool. Rotation is process-local (Cloudflare isolates
// keep a warm isolate between requests); no secret is exposed to diagnostics.
let rotationCursor = 0;
export interface GeminiKey { slot: string; key: string }
export function nextGeminiKeys(read: (name: string) => string | undefined): GeminiKey[] {
  const names = ["GEMINI_API_KEY", ...Array.from({ length: LEARNERS - 1 }, (_, i) => `GEMINI_API_KEY_${i + 1}`)];
  const configured = names.flatMap((name, index) => {
    const key = read(name);
    return key ? [{ slot: index === 0 ? "owner" : `learner_${index}`, key }] : [];
  });
  if (!configured.length) return [];
  const start = rotationCursor % configured.length;
  rotationCursor = (rotationCursor + 1) % configured.length;
  return [...configured.slice(start), ...configured.slice(0, start)];
}

export async function withGeminiKeyFallback<T>(
  keys: GeminiKey[],
  run: (key: string, slot: string) => Promise<T>,
): Promise<{ value: T; slot: string }> {
  const failures: string[] = [];
  for (const entry of keys) {
    try {
      return { value: await run(entry.key, entry.slot), slot: entry.slot };
    } catch (error) {
      failures.push(entry.slot + ":" + (error instanceof Error ? error.message : "error"));
    }
  }
  throw new Error(failures.join(";") || "all_keys_failed");
}
