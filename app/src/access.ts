// Passphrase check and daily caps for everything that spends API quota.
export const MIN_PASSPHRASE = 12;
export const DAILY_TURN_CAP = 300;

export async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}

// Counts one use; false when today's cap is already reached. Atomic in one statement.
export async function take(db: D1Database, key: string, cap: number): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO usage (day, key, n) VALUES (strftime('%Y-%m-%d', 'now'), ?1, 1)
       ON CONFLICT (day, key) DO UPDATE SET n = n + 1 WHERE n < ?2`,
    )
    .bind(key, cap)
    .run();
  return result.meta.changes > 0;
}
