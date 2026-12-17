import { describe, expect, it } from "vitest";
import { forget, items, lesson, NEW_PER_DAY, progress, review } from "../src/study";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const day1 = new Date("2027-01-01T10:00:00Z");
const later = (days: number) => new Date(day1.getTime() + days * 86_400_000);
const answer = (n: number, item: string, rating = 3) => ({ id: `review-${n}-${item}`, item, rating });

describe("lessons and repetition", () => {
  it("offers a limited number of new words per day", async () => {
    const { db } = testDb();
    const first = await lesson(db, 0, "all", day1);
    expect(first.cards).toHaveLength(NEW_PER_DAY);
    for (const [n, card] of first.cards.entries()) await review(db, 0, answer(n, card.item), day1);
    expect((await lesson(db, 0, "all", day1)).fresh).toBe(0);
    expect((await lesson(db, 0, "all", later(1))).fresh).toBe(NEW_PER_DAY);
  });
  it("brings a word back later each time it is remembered, and sooner after a lapse", async () => {
    const { db } = testDb();
    const { item } = items[0];
    let now = day1;
    const gaps: number[] = [];
    for (let n = 0; n < 4; n++) {
      const due = new Date((await review(db, 0, answer(n, item), now))?.due ?? 0);
      gaps.push(due.getTime() - now.getTime());
      now = due;
    }
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect((await lesson(db, 0, "all", now)).cards[0].item).toBe(item);
    const lapsed = new Date((await review(db, 0, answer(9, item, 1), now))?.due ?? 0);
    expect(lapsed.getTime() - now.getTime()).toBeLessThan(gaps[3]);
  });
  it("ignores a repeated review and unknown words", async () => {
    const { db, sqlite } = testDb();
    const once = await review(db, 0, answer(1, items[0].item), day1);
    expect(await review(db, 0, answer(1, items[0].item), later(1))).toEqual(once);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM reviews").get()).toEqual({ n: 1 });
    expect(await review(db, 0, answer(2, "nope"), day1)).toBeNull();
  });
  it("keeps learners apart and deletes one learner's data only", async () => {
    const { db } = testDb();
    await review(db, 1, answer(1, items[0].item), day1);
    await review(db, 2, answer(2, items[0].item), day1);
    await forget(db, 1);
    expect((await progress(db, 1, day1)).week.reviews).toBe(0);
    expect((await progress(db, 2, day1)).week).toEqual({ reviews: 1, remembered: 1 });
  });
});

describe("study routes", () => {
  const env = (over: Partial<Env> = {}): Env => ({ ASSETS: { fetch: async () => new Response() }, DB: testDb().db, ...over });
  const call = (e: Env, path: string, init?: RequestInit) => worker.fetch(new Request(`https://x.test${path}`, init), e);

  it("needs a code in live mode", async () => {
    const live = env({ GEMINI_API_KEY: "k", APP_PASSPHRASE: "1234567890" });
    for (const path of ["/api/lesson", "/api/progress", "/api/review", "/api/forget"]) {
      expect((await call(live, path)).status).toBe(401);
    }
    expect((await call(live, "/api/lesson", { headers: { "x-passphrase": "1234567890" } })).status).toBe(200);
  });
  it("validates a review and refuses cross-origin changes", async () => {
    const e = env();
    const post = (body: unknown, headers = {}) =>
      call(e, "/api/review", { method: "POST", body: JSON.stringify(body), headers });
    expect((await post(answer(1, items[0].item))).status).toBe(200);
    expect((await post(answer(2, items[0].item, 9))).status).toBe(400);
    expect((await post(answer(3, "nope"))).status).toBe(404);
    expect((await post(answer(4, items[0].item), { origin: "https://evil.test" })).status).toBe(403);
    expect((await call(e, "/api/forget")).status).toBe(405);
  });
});
