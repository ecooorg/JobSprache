// Topic lessons with FSRS spaced repetition. Times are ISO strings in UTC.
import { createEmptyCard, type Card, fsrs, type Grade } from "ts-fsrs";
import lessons from "../data/lessons.json";
import lexicon from "../data/lexicon.json";
import scenarios from "../data/scenarios.json";
import { type Analysis, normalise } from "./analysis";
import { type LexiconRecord, teachable } from "./lexicon";

export const NEW_PER_DAY = 10; // for mixed practice of all topics; a chosen lesson is offered in full
const BATCH = 30;
const scheduler = fsrs({ enable_fuzz: false });

export interface Item {
  item: string;
  topic: string;
  title?: string;
  kind: string;
  en: string;
  de: string | null;
  dialect: string | null;
  note?: string; // shown only with the answer
}

// Chur German comes only from the lessons, which are built from the checked dictionary.
const chur: Item[] = lessons.flatMap((l) =>
  l.items.map((i) => ({
    item: i.id,
    topic: `chur-${String(l.lesson).padStart(2, "0")}`,
    title: `Lesson ${l.lesson}: ${l.title}`,
    kind: i.kind,
    en: i.en,
    de: i.de,
    dialect: i.dialect,
  })),
);
const standard: Item[] = (lexicon as LexiconRecord[])
  .filter(teachable)
  .map((r) => ({ item: r.id, topic: r.topic, kind: r.kind, en: r.en as string, de: r.de, dialect: null }));
export const items: Item[] = [...chur, ...standard];
const byId = new Map(items.map((i) => [i.item, i]));

const day = (now: Date) => now.toISOString().slice(0, 10);

// Mixed practice takes a new Chur word and a new Swiss Standard one in turn.
const alternate = (a: Item[], b: Item[]) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter(Boolean);

async function cardsOf(db: D1Database, learner: number) {
  const { results } = await db
    .prepare("SELECT item, due, added_day, card FROM cards WHERE learner = ?1")
    .bind(learner)
    .all<{ item: string; due: string; added_day: string; card: string }>();
  return new Map(results.map((r) => [r.item, r]));
}

// "due" is only repetition. Otherwise due cards first (oldest first), then new words: a chosen topic in full, all topics up to the daily limit.
export async function lesson(db: D1Database, learner: number, topic: string, now = new Date()) {
  const cards = await cardsOf(db, learner);
  const own = await mistakeItems(db, learner);
  const pool = [...items, ...own].filter((i) => topic === "all" || topic === "due" || i.topic === topic);
  const due = pool
    .filter((i) => (cards.get(i.item)?.due ?? "9999") <= now.toISOString())
    .sort((a, b) => (cards.get(a.item)?.due ?? "").localeCompare(cards.get(b.item)?.due ?? ""));
  const addedToday = [...cards.values()].filter((c) => c.added_day === day(now)).length;
  if (topic === "due") return { cards: due.slice(0, BATCH), due: Math.min(due.length, BATCH), fresh: 0 };
  let unseen = pool.filter((i) => !cards.has(i.item));
  if (topic === "all") unseen = alternate(unseen.filter((i) => i.topic.startsWith("chur-")), unseen.filter((i) => !i.topic.startsWith("chur-")));
  if (topic !== "all") return { cards: [...due, ...unseen], due: due.length, fresh: unseen.length };
  const fresh = unseen.slice(0, Math.max(0, NEW_PER_DAY - addedToday));
  return { cards: [...due, ...fresh].slice(0, BATCH), due: due.length, fresh: fresh.length };
}

export async function review(
  db: D1Database,
  learner: number,
  input: { id: string; item: string; rating: number },
  now = new Date(),
): Promise<{ due: string } | null> {
  const known =
    byId.has(input.item) ||
    (await db.prepare("SELECT 1 AS x FROM mistakes WHERE learner = ?1 AND item = ?2").bind(learner, input.item).first());
  if (!known) return null;
  const old = await db
    .prepare("SELECT card, due FROM cards WHERE learner = ?1 AND item = ?2")
    .bind(learner, input.item)
    .first<{ card: string; due: string }>();
  const card = old ? (JSON.parse(old.card) as Card) : createEmptyCard(now);
  const next = scheduler.next(card, now, input.rating as Grade).card;
  const due = next.due.toISOString();
  const results = await db.batch([
    db.prepare("INSERT OR IGNORE INTO reviews (id, learner, item, rating, ts) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(input.id, learner, input.item, input.rating, now.toISOString()),
    // Only the request that inserted the unique review may mutate the FSRS card.
    db.prepare(`INSERT INTO cards (learner, item, card, due, added_day)
      SELECT ?1, ?2, ?3, ?4, ?5 WHERE changes() = 1
      ON CONFLICT (learner, item) DO UPDATE SET card = excluded.card, due = excluded.due`)
      .bind(learner, input.item, JSON.stringify(next), due, day(now)),
  ]);
  if (results[0]?.meta.changes === 1) return { due };
  const current = await db.prepare("SELECT due FROM cards WHERE learner = ?1 AND item = ?2")
    .bind(learner, input.item).first<{ due: string }>();
  return { due: current?.due ?? now.toISOString() };
}
export async function progress(db: D1Database, learner: number, now = new Date()) {
  const cards = await cardsOf(db, learner);
  const all = [...items, ...(await mistakeItems(db, learner))];
  const topics = [...new Set(all.map((i) => i.topic))].map((topic) => {
    const pool = all.filter((i) => i.topic === topic);
    const own = pool.flatMap((i) => cards.get(i.item) ?? []);
    return {
      topic,
      title: pool[0].title,
      total: pool.length,
      started: own.length,
      // FSRS state 2 is "review": the word has left the learning steps.
      learned: own.filter((c) => (JSON.parse(c.card) as Card).state === 2).length,
      due: own.filter((c) => c.due <= now.toISOString()).length,
    };
  });
  const week = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const recent = await db
    .prepare("SELECT COUNT(*) AS n, SUM(rating > 1) AS good FROM reviews WHERE learner = ?1 AND ts >= ?2")
    .bind(learner, week)
    .first<{ n: number; good: number | null }>();
  const done = await db.prepare("SELECT COUNT(DISTINCT scenario) AS n FROM sessions WHERE learner = ?1").bind(learner).first<{ n: number }>();
  return {
    topics,
    week: { reviews: recent?.n ?? 0, remembered: recent?.good ?? 0 },
    next: await nextScenario(db, learner),
    practised: done?.n ?? 0,
  };
}

export async function forget(db: D1Database, learner: number): Promise<void> {
  await db.batch(["analysis_claims", "cards", "reviews", "sessions", "mistakes"].map((t) => db.prepare(`DELETE FROM ${t} WHERE learner = ?1`).bind(learner)));
}

export const MISTAKE_TOPIC = "my-mistakes";

// A learner's own mistakes are lesson items: the prompt shows what was said, the answer what is right.
async function mistakeItems(db: D1Database, learner: number): Promise<Item[]> {
  const { results } = await db
    .prepare("SELECT item, said, better, why FROM mistakes WHERE learner = ?1 ORDER BY count DESC, item")
    .bind(learner)
    .all<{ item: string; said: string; better: string; why: string }>();
  return results.map((m) => ({ item: m.item, topic: MISTAKE_TOPIC, kind: "phrase", en: `Correct this: «${m.said}»`, note: m.why, de: m.better, dialect: null }));
}

async function itemId(said: string, better: string): Promise<string> {
  const data = new TextEncoder().encode(`${normalise(said)}>${normalise(better)}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return `m:${Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function storedSession(db: D1Database, learner: number, id: string): Promise<Analysis | null> {
  const row = await db.prepare("SELECT result FROM sessions WHERE learner = ?1 AND id = ?2")
    .bind(learner, id).first<{ result: string }>();
  return row ? (JSON.parse(row.result) as Analysis) : null;
}

const ANALYSIS_CLAIM_MS = 5 * 60_000;

// Reserve a conversation id in D1 before calling Gemini; this works across Worker isolates.
export async function claimSession(db: D1Database, learner: number, id: string, now = new Date()): Promise<string | null> {
  const token = crypto.randomUUID();
  const ts = now.toISOString();
  const expires = new Date(now.getTime() + ANALYSIS_CLAIM_MS).toISOString();
  await db.prepare("DELETE FROM analysis_claims WHERE expires_at <= ?1").bind(ts).run();
  await db.prepare(`INSERT INTO analysis_claims (learner, id, token, expires_at)
    SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM sessions WHERE learner = ?1 AND id = ?2)
    ON CONFLICT (learner, id) DO UPDATE SET token = excluded.token, expires_at = excluded.expires_at
    WHERE analysis_claims.expires_at <= ?5`).bind(learner, id, token, expires, ts).run();
  const row = await db.prepare("SELECT token FROM analysis_claims WHERE learner = ?1 AND id = ?2")
    .bind(learner, id).first<{ token: string }>();
  return row?.token === token ? token : null;
}

export async function releaseSessionClaim(db: D1Database, learner: number, id: string, token: string): Promise<void> {
  await db.prepare("DELETE FROM analysis_claims WHERE learner = ?1 AND id = ?2 AND token = ?3").bind(learner, id, token).run();
}

// Persist the result and derived learning records only while this request owns the claim.
export async function saveSession(
  db: D1Database, learner: number, id: string, scenario: string, result: Analysis, token: string, now = new Date(),
): Promise<boolean> {
  const ts = now.toISOString();
  const ownsClaim = "EXISTS (SELECT 1 FROM analysis_claims WHERE learner = ?1 AND id = ?2 AND token = ?3)";
  const statements = [
    db.prepare(`INSERT OR IGNORE INTO sessions (learner, id, scenario, ts, used, result)
      SELECT ?1, ?2, ?4, ?5, ?6, ?7 WHERE ${ownsClaim}`)
      .bind(learner, id, token, scenario, ts, result.used.length, JSON.stringify(result)),
  ];
  for (const m of result.mistakes) {
    const item = await itemId(m.said, m.better);
    statements.push(
      db.prepare(`INSERT INTO mistakes (learner, item, said, better, why, count)
        SELECT ?1, ?4, ?5, ?6, ?7, 1 WHERE ${ownsClaim}
        ON CONFLICT (learner, item) DO UPDATE SET count = count + 1, why = excluded.why`)
        .bind(learner, id, token, item, m.said, m.better, m.why),
      db.prepare(`INSERT INTO cards (learner, item, card, due, added_day)
        SELECT ?1, ?4, ?5, ?6, '' WHERE ${ownsClaim}
        ON CONFLICT (learner, item) DO UPDATE SET due = excluded.due`)
        .bind(learner, id, token, item, JSON.stringify(createEmptyCard(now)), ts),
    );
  }
  statements.push(db.prepare("DELETE FROM analysis_claims WHERE learner = ?1 AND id = ?2 AND token = ?3").bind(learner, id, token));
  const results = await db.batch(statements);
  return results[0]?.meta.changes === 1;
}
// A scenario never practised comes first, then the one with the weakest and oldest last result.
export async function nextScenario(db: D1Database, learner: number): Promise<string> {
  const { results } = await db
    .prepare("SELECT scenario, used, ts FROM sessions WHERE learner = ?1 ORDER BY ts")
    .bind(learner)
    .all<{ scenario: string; used: number; ts: string }>();
  const last = new Map(results.map((r) => [r.scenario, r]));
  const share = (s: (typeof scenarios)[number]) => (last.get(s.id)?.used ?? 0) / s.terms.length;
  const ranked = [...scenarios].sort((a, b) => {
    const [x, y] = [last.get(a.id), last.get(b.id)];
    if (!x || !y) return Number(Boolean(x)) - Number(Boolean(y));
    return share(a) - share(b) || x.ts.localeCompare(y.ts);
  });
  return ranked[0].id;
}
