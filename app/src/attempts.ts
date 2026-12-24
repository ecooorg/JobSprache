// Limits password guessing: only wrong passwords count, so learners who share one address
// (a classroom, a company network) do not use up each other's requests.
export const MAX_WRONG_PER_MINUTE = 60;

async function sourceOf(request: Request, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}\n${request.headers.get("cf-connecting-ip") ?? "local"}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

// An attempt is counted before the password is checked, so parallel guesses cannot slip past,
// and taken back when it was right. Returns null when the address is over its limit.
export async function reserveAttempt(db: D1Database, request: Request, salt: string, now = Date.now()) {
  const source = await sourceOf(request, salt);
  const minute = Math.floor(now / 60_000);
  const row = await db
    .prepare(`INSERT INTO auth_attempts (source, minute, n) VALUES (?1, ?2, 1)
      ON CONFLICT (source, minute) DO UPDATE SET n = n + 1 RETURNING n`)
    .bind(source, minute)
    .first<{ n: number }>();
  // A new row is a good moment to drop the old ones.
  if (row?.n === 1) await db.prepare("DELETE FROM auth_attempts WHERE minute < ?1").bind(minute - 5).run();
  if (row && row.n > MAX_WRONG_PER_MINUTE) return null;
  return {
    async succeeded() {
      await db.prepare("UPDATE auth_attempts SET n = n - 1 WHERE source = ?1 AND minute = ?2").bind(source, minute).run();
    },
  };
}
