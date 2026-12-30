import { describe, expect, it } from "vitest";
import { items } from "../src/study";
import type { Entry, Progress } from "../web/src/api";
import { choices, fold, MISTAKES, nextStep, PART, parts } from "../web/src/lib/study";
import { GROUPS, UIS } from "../web/src/ui";

const card = (n: number, en: string, over: Partial<Entry> = {}): Entry => ({ item: `i${n}`, topic: "t", kind: "word", en, de: `die ${"abcdefghij"[n].repeat(5)}`, dialect: `d${n}`, ...over });

describe("parts of a lesson", () => {
  it("keeps every card in order and leaves no tiny rest", () => {
    for (const total of [0, 1, 7, 8, 9, 10, 11, 39, 44, 60]) {
      const cards = Array.from({ length: total }, (_, i) => i);
      const cut = parts(cards);
      expect(cut.flat()).toEqual(cards);
      expect(cut.every((p) => p.length <= PART + 2)).toBe(true);
      if (cut.length > 1) expect(cut.at(-1)?.length).toBeGreaterThan(2);
    }
  });
});

describe("choice of four", () => {
  it("has the right answer once and no wrong answer with the same meaning", () => {
    const target = card(0, "to rain hard");
    const pool = [target, card(1, "to rain in buckets"), card(2, "sun"), card(3, "snow"), card(4, "wind", { dialect: "d3" }), card(5, "fog"), card(6, "sky", { topic: "other" })];
    for (let i = 0; i < 50; i++) {
      const options = choices(target, pool) ?? [];
      expect(options).toHaveLength(4);
      expect(options.filter((o) => o.item === target.item)).toHaveLength(1);
      expect(options.map((o) => o.item)).not.toContain("i1");
      expect(options.map((o) => o.item)).not.toContain("i6"); // enough in the same topic
      expect(new Set(options.map((o) => o.dialect)).size).toBe(4);
    }
  });
  it("is not offered for the learner's own mistakes", () => {
    const pool = [0, 1, 2, 3, 4].map((n) => card(n, `word ${n}`, { dialect: null }));
    expect(choices({ ...pool[0], topic: MISTAKES }, pool)).toBeNull();
  });
  it("gives up when too few words differ, and works for every lesson word", () => {
    expect(choices(card(0, "a b c"), [card(1, "sun"), card(2, "snow")])).toBeNull();
    const lessons = (items as Entry[]).filter((i) => i.topic.startsWith("chur-"));
    expect(lessons.filter((c) => !choices(c, items as Entry[])).map((c) => c.item)).toEqual([]);
  });
});

describe("dictionary search", () => {
  it("ignores case, accents and the German sharp s", () => {
    expect(fold("Zòòg Vôrhäng Straße")).toBe("zoog vorhang strasse");
  });
});

describe("next step", () => {
  const topic = (name: string, started: number, due: number) => ({ topic: name, total: 10, started, learned: 0, due });
  const progress = (topics: Progress["topics"]): Progress => ({ topics, week: { reviews: 0, remembered: 0 }, next: "", practised: 0 });
  it("repeats first, then goes to the first unfinished lesson", () => {
    expect(nextStep(progress([topic("chur-01", 10, 0), topic("chur-02", 3, 0)]))).toMatchObject({ due: 0, topic: "chur-02" });
    expect(nextStep(progress([topic("chur-01", 10, 2), topic("my-mistakes", 1, 1)]))).toMatchObject({ due: 3, topic: "due" });
    expect(nextStep(progress([topic("chur-01", 10, 0)])).topic).toBe("all");
  });
});

describe("interfaces on trial", () => {
  it("have different ids, three to five destinations and one start page", () => {
    expect(new Set(UIS.map((u) => u.id)).size).toBe(UIS.length);
    for (const u of UIS) {
      expect(u.nav.length).toBeGreaterThanOrEqual(3);
      expect(u.nav.length).toBeLessThanOrEqual(5);
      expect(u.nav[0][0]).toBe("today");
    }
    expect(GROUPS[0][0]).toBe(1);
  });
});
