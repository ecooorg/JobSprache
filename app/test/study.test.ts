import { describe, expect, it } from "vitest";
import { claimSession, forget, items, lesson, NEW_PER_DAY, progress, releaseSessionClaim, review, saveSession, storedSession } from "../src/study";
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
  it("mixes Chur and Swiss Standard words from the first day", async () => {
    const { db } = testDb();
    const { cards } = await lesson(db, 0, "all", day1);
    expect(cards.filter((c) => c.topic.startsWith("chur-"))).toHaveLength(NEW_PER_DAY / 2);
  });
  it("offers a chosen lesson in full, in its order, whatever was learned today", async () => {
    const { db } = testDb();
    for (const [n, card] of (await lesson(db, 0, "all", day1)).cards.entries()) await review(db, 0, answer(n, card.item), day1);
    const chosen = items.filter((i) => i.topic === "chur-02");
    expect(chosen.length).toBeGreaterThan(35);
    expect((await lesson(db, 0, "chur-02", day1)).cards.map((c) => c.item)).toEqual(chosen.map((c) => c.item));
    await review(db, 0, answer(99, chosen[0].item, 4), day1);
    expect((await lesson(db, 0, "chur-02", day1)).cards.map((c) => c.item)).toEqual(chosen.slice(1).map((c) => c.item));
    expect((await progress(db, 0, day1)).topics[1]).toMatchObject({ topic: "chur-02", total: chosen.length, started: 1 });
  });
  it("offers only repetition when asked for what is due", async () => {
    const { db } = testDb();
    expect((await lesson(db, 0, "due", day1)).cards).toEqual([]);
    await review(db, 0, answer(1, items[0].item), day1);
    expect(await lesson(db, 0, "due", later(30))).toMatchObject({ cards: [{ item: items[0].item }], due: 1, fresh: 0 });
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
  it("does not apply a duplicate review twice when requests race", async () => {
    const { db, sqlite } = testDb();
    const item = items[0].item;
    const [first, second] = await Promise.all([
      review(db, 0, { id: "same-review-race", item, rating: 1 }, day1),
      review(db, 0, { id: "same-review-race", item, rating: 4 }, later(1)),
    ]);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM reviews WHERE id = 'same-review-race'").get()).toEqual({ n: 1 });
    const card = sqlite.prepare("SELECT due FROM cards WHERE learner = 0 AND item = ?").get(item) as { due: string };
    expect(first?.due).toBe(second?.due);
    expect(card.due).toBe(first?.due);
  });
  it("claims an analysis once and commits mistakes only for the claim owner", async () => {
    const { db, sqlite } = testDb();
    const id = "session-12345678";
    const token = await claimSession(db, 1, id, day1);
    expect(token).toBeTruthy();
    expect(await claimSession(db, 1, id, day1)).toBeNull();
    const result = {
      mistakes: [{ said: "ich gehen", better: "ich gehe", why: "Спряжение." }],
      summary: "Хорошо.",
      used: [],
      missed: [],
    };
    expect(await saveSession(db, 1, id, "scenario", result, token as string, day1)).toBe(true);
    expect(await storedSession(db, 1, id)).toEqual(result);
    expect(sqlite.prepare("SELECT count FROM mistakes WHERE learner = 1").get()).toEqual({ count: 1 });
    expect(await claimSession(db, 1, id, later(1))).toBeNull();
  });
  it("reclaims an expired analysis claim and cannot save with the old token", async () => {
    const { db } = testDb();
    const id = "session-expired-123";
    const old = await claimSession(db, 1, id, day1);
    const fresh = await claimSession(db, 1, id, later(6));
    expect(fresh).toBeTruthy();
    expect(fresh).not.toBe(old);
    const result = { mistakes: [], summary: "ok", used: [], missed: [] };
    expect(await saveSession(db, 1, id, "scenario", result, old as string, later(6))).toBe(false);
    await releaseSessionClaim(db, 1, id, fresh as string);
  });
  it("keeps learners apart and deletes one learner's data only", async () => {
    const { db } = testDb();
    await review(db, 1, answer(1, items[0].item), day1);
    await review(db, 2, answer(2, items[0].item), day1);
    const pending = await claimSession(db, 1, "pending-forget-123", day1);
    expect(pending).toBeTruthy();
    await forget(db, 1);
    expect(await saveSession(db, 1, "pending-forget-123", "scenario", {
      mistakes: [], summary: "should not persist", used: [], missed: [],
    }, pending as string, day1)).toBe(false);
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
  it("enforces request limits in UTF-8 bytes, not JavaScript string units", async () => {
    const e = env();
    const response = await call(e, "/api/review", {
      method: "POST",
      body: JSON.stringify({ id: "review-emoji-0001", item: "😀".repeat(300), rating: 3 }),
    });
    expect(response.status).toBe(413);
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
