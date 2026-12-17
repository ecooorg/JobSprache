// Passphrase checks and constant-time secret comparison. API usage is intentionally not
// partitioned or capped per learner: all learners share the same Gemini provider pool.
export const MIN_PASSPHRASE = 10;

export async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}
