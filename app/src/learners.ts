// Learner accounts. The Owner adds them; each gets a generated password that is shown once and
// stored only as a hash. Gemini keys are never assigned to learners (see keys.ts).
export const MAX_NAME = 40;

// No look-alike characters (0/o, 1/l/i), so a password can be copied from paper.
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

export function newPassword(): string {
  const limit = 256 - (256 % ALPHABET.length); // reject the rest, so every character is equally likely
  let out = "";
  while (out.length < 12) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && out.length < 12) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}

// The passwords are random (about 59 bits), so a plain hash is enough.
export async function passwordHash(password: string): Promise<string> {
  const data = new TextEncoder().encode(`jobsprache-password-v1\n${password.trim().toLowerCase()}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function learnerByPassword(db: D1Database, password: string): Promise<{ id: number; name: string } | null> {
  return db
    .prepare(`SELECT l.id, l.name FROM learner_passwords p JOIN learners l ON l.id = p.learner
      WHERE p.hash = ?1 AND l.active = 1`)
    .bind(await passwordHash(password))
    .first<{ id: number; name: string }>();
}

const setPassword = async (db: D1Database, learner: number, password: string) =>
  db.prepare(`INSERT INTO learner_passwords (learner, hash) VALUES (?1, ?2)
    ON CONFLICT (learner) DO UPDATE SET hash = excluded.hash`).bind(learner, await passwordHash(password)).run();

export async function addLearner(db: D1Database, name: string, now = new Date()) {
  const row = await db.prepare("INSERT INTO learners (name, created_at) VALUES (?1, ?2) RETURNING id")
    .bind(name, now.toISOString()).first<{ id: number }>();
  if (!row) throw new Error("learner_not_created");
  const password = newPassword();
  await setPassword(db, row.id, password);
  return { id: row.id, name, password };
}

export async function learnerExists(db: D1Database, id: number): Promise<boolean> {
  return Boolean(await db.prepare("SELECT 1 AS x FROM learners WHERE id = ?1").bind(id).first());
}

/** A new password; the old one stops working at once. */
export async function resetPassword(db: D1Database, id: number): Promise<string> {
  const password = newPassword();
  await setPassword(db, id, password);
  return password;
}

export async function setActive(db: D1Database, id: number, active: boolean): Promise<void> {
  await db.prepare("UPDATE learners SET active = ?2 WHERE id = ?1").bind(id, active ? 1 : 0).run();
}

// One line per learner for the Owner.
export async function overview(db: D1Database, now = new Date()) {
  const week = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const { results } = await db
    .prepare(`SELECT l.id, l.name, l.active,
      (SELECT COUNT(*) FROM sessions s WHERE s.learner = l.id) AS conversations,
      (SELECT COUNT(*) FROM reviews r WHERE r.learner = l.id AND r.ts >= ?1) AS reviews,
      (SELECT COUNT(*) FROM reviews r WHERE r.learner = l.id AND r.ts >= ?1 AND r.rating > 1) AS remembered,
      (SELECT COUNT(*) FROM mistakes m WHERE m.learner = l.id) AS mistakes,
      NULLIF(MAX(COALESCE((SELECT MAX(ts) FROM sessions s WHERE s.learner = l.id), ''),
        COALESCE((SELECT MAX(ts) FROM reviews r WHERE r.learner = l.id), '')), '') AS lastActive
      FROM learners l ORDER BY l.active DESC, l.name, l.id`)
    .bind(week)
    .all<{ id: number; name: string; active: number; conversations: number; reviews: number; remembered: number; mistakes: number; lastActive: string | null }>();
  return results;
}

export async function mistakesOf(db: D1Database, learner: number) {
  const { results } = await db
    .prepare("SELECT said, better, why, count FROM mistakes WHERE learner = ?1 ORDER BY count DESC, item LIMIT 20")
    .bind(learner)
    .all<{ said: string; better: string; why: string; count: number }>();
  return results;
}
