// Topic lessons with FSRS spaced repetition. Times are ISO strings in UTC.
import { createEmptyCard, type Card, fsrs, type Grade } from "ts-fsrs";
import lexicon from "../data/lexicon.json";
import { type LexiconRecord, teachable } from "./lexicon";

export const NEW_PER_DAY = 10;
const BATCH = 30;
const scheduler = fsrs({ enable_fuzz: false });

export interface Item {
  item: string;
  topic: string;
  ru: string;
  de: string | null;
  dialect: string | null;
}

export const items: Item[] = (lexicon as LexiconRecord[])
  .filter(teachable)
  .map((r) => ({ item: r.id, topic: r.topic, ru: r.ru as string, de: r.de, dialect: r.dialect }));
const byId = new Map(items.map((i) => [i.item, i]));

const day = (now: Date) => now.toISOString().slice(0, 10);

async function cardsOf(db: D1Database, learner: number) {
  const { results } = await db
    .prepare("SELECT item, due, added_day, card FROM cards WHERE learner = ?1")
    .bind(learner)
    .all<{ item: string; due: string; added_day: string; card: string }>();
  return new Map(results.map((r) => [r.item, r]));
}

// Due cards first (oldest first), then new words up to the daily limit.
export async function lesson(db: D1Database, learner: number, topic: string, now = new Date()) {
  const cards = await cardsOf(db, learner);
  const pool = items.filter((i) => topic === "all" || i.topic === topic);
  const due = pool
    .filter((i) => (cards.get(i.item)?.due ?? "9999") <= now.toISOString())
    .sort((a, b) => (cards.get(a.item)?.due ?? "").localeCompare(cards.get(b.item)?.due ?? ""));
  const addedToday = [...cards.values()].filter((c) => c.added_day === day(now)).length;
  const fresh = pool.filter((i) => !cards.has(i.item)).slice(0, Math.max(0, NEW_PER_DAY - addedToday));
  return { cards: [...due, ...fresh].slice(0, BATCH), due: due.length, fresh: fresh.length };
}

export async function review(
  db: D1Database,
  learner: number,
  input: { id: string; item: string; rating: number },
  now = new Date(),
): Promise<{ due: string } | null> {
  if (!byId.has(input.item)) return null;
  const old = await db
    .prepare("SELECT card, due FROM cards WHERE learner = ?1 AND item = ?2")
    .bind(learner, input.item)
    .first<{ card: string; due: string }>();
  const seen = await db.prepare("SELECT 1 AS x FROM reviews WHERE id = ?1").bind(input.id).first();
  if (seen) return { due: old?.due ?? now.toISOString() };
  const card = old ? (JSON.parse(old.card) as Card) : createEmptyCard(now);
  const next = scheduler.next(card, now, input.rating as Grade).card;
  const due = next.due.toISOString();
  await db.batch([
    db
      .prepare("INSERT OR IGNORE INTO reviews (id, learner, item, rating, ts) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(input.id, learner, input.item, input.rating, now.toISOString()),
    db
      .prepare(
        `INSERT INTO cards (learner, item, card, due, added_day) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (learner, item) DO UPDATE SET card = ?3, due = ?4`,
      )
      .bind(learner, input.item, JSON.stringify(next), due, day(now)),
  ]);
  return { due };
}

export async function progress(db: D1Database, learner: number, now = new Date()) {
  const cards = await cardsOf(db, learner);
  const topics = [...new Set(items.map((i) => i.topic))].map((topic) => {
    const pool = items.filter((i) => i.topic === topic);
    const own = pool.flatMap((i) => cards.get(i.item) ?? []);
    return {
      topic,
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
  return { topics, week: { reviews: recent?.n ?? 0, remembered: recent?.good ?? 0 } };
}

export async function forget(db: D1Database, learner: number): Promise<void> {
  await db.batch(["cards", "reviews"].map((t) => db.prepare(`DELETE FROM ${t} WHERE learner = ?1`).bind(learner)));
}
