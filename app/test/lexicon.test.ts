import { describe, expect, it } from "vitest";
import forbidden from "../data/forbidden.json";
import lessons from "../data/lessons.json";
import lexicon from "../data/lexicon.json";
import scenarios from "../data/scenarios.json";
import { containsForm, type LexiconRecord, teachable } from "../src/lexicon";

const records = lexicon as LexiconRecord[];
const taught = records.filter(teachable);
const text = (r: LexiconRecord) => [r.dialect, r.de].filter(Boolean).join(" ");

describe("lexicon data", () => {
  it("has unique ids and a source and label on every record", () => {
    expect(new Set(records.map((r) => r.id)).size).toBe(records.length);
    for (const r of records) {
      expect(["STD", "A", "B", "C", "D"]).toContain(r.label);
      expect(r.source.file && r.source.section && r.topic).toBeTruthy();
      expect(r.dialect || r.de).toBeTruthy();
    }
  });
  it("gives an English explanation for everything that can be taught", () => {
    expect(taught.filter((r) => !r.en).map(text)).toEqual([]);
    const releasable = records.filter((r) => r.ru && r.usage === "ok" && ["STD", "A", "B"].includes(r.label));
    expect(releasable.filter((r) => !r.en).map(text)).toEqual([]);
  });
  it("uses Swiss spelling and leaves no markup", () => {
    expect(records.filter((r) => /ß|\*\*|\|/.test(`${r.dialect} ${r.de} ${r.ru}`)).map(text)).toEqual([]);
  });
  it("imported all twelve lessons of the textbook and no dialect", () => {
    expect(new Set(records.filter((r) => r.topic.startsWith("lesson-")).map((r) => r.topic)).size).toBe(12);
    expect(records.filter((r) => r.dialect).map((r) => r.id)).toEqual([]);
  });
});

// The words are private and CI logs are public: a failure names ids, never words.
describe("Chur German lessons", () => {
  const all = lessons.flatMap((l) => l.items);
  it("has 40 lessons with a title, 35 to 45 new words and several phrases each", () => {
    expect(lessons.map((l) => l.lesson)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    for (const l of lessons) {
      const words = l.items.filter((i) => i.kind === "word").length;
      expect(l.title.length, `title of lesson ${l.lesson}`).toBeGreaterThan(3);
      expect(words, `words in lesson ${l.lesson}`).toBeGreaterThanOrEqual(35);
      expect(words, `words in lesson ${l.lesson}`).toBeLessThanOrEqual(45);
      expect(l.items.length - words, `phrases in lesson ${l.lesson}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("teaches every word once, in German, dialect and English, and no forbidden form", () => {
    expect(new Set([...all, ...records].map((i) => i.id)).size).toBe(all.length + records.length);
    expect(new Set(all.map((i) => `${i.dialect}|${i.de}`)).size).toBe(all.length);
    expect(all.filter((i) => !i.dialect || !i.de || !i.en || /ß|\*|\|/.test(i.dialect + i.de)).map((i) => i.id)).toEqual([]);
    expect(all.filter((i) => forbidden.some((f) => containsForm(i.dialect, f.form))).map((i) => i.id)).toEqual([]);
  });
});

describe("modules", () => {
  it("has the ten modules of the specification with dialogue terms and a lesson each", () => {
    expect(scenarios.map((s) => s.module).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const s of scenarios) {
      expect(s.terms.length).toBeGreaterThanOrEqual(6);
      expect(taught.filter((r) => r.topic === s.id).length).toBeGreaterThanOrEqual(8);
      expect(JSON.stringify(s)).not.toContain("ß");
    }
  });
});

describe("teaching rules", () => {
  it("never teaches forbidden forms", () => {
    const all = [...taught.map(text), JSON.stringify(scenarios)];
    const hits = forbidden.flatMap((f) => all.filter((t) => containsForm(t, f.form)).map((t) => `${f.form}: ${t}`));
    expect(hits).toEqual([]);
  });
  it("applies labels and reviews", () => {
    const base = { ...records[0], usage: "ok", review: "none" };
    expect(teachable({ ...base, label: "C" })).toBe(false);
    expect(teachable({ ...base, label: "C", review: "approved" })).toBe(true);
    expect(teachable({ ...base, label: "D", review: "approved" })).toBe(false);
    expect(teachable({ ...base, label: "A", review: "rejected" })).toBe(false);
    expect(teachable({ ...base, label: "A", usage: "avoid" })).toBe(false);
  });
  it("matches whole words only", () => {
    expect(containsForm("Hoi zäma!", "zäma")).toBe(true);
    expect(containsForm("zämma", "zäma")).toBe(false);
  });
});
