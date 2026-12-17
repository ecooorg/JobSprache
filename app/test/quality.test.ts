import { describe, expect, it } from "vitest";
import cases from "../data/eval.json";
import scenarios from "../data/scenarios.json";
import { normalise } from "../src/analysis";
import { score } from "./eval/score";

describe("quality gate", () => {
  it("has 5 seeded and 5 correct sentences for each module", () => {
    for (const s of scenarios) {
      expect(cases.filter((c) => c.scenario === s.id && c.error)).toHaveLength(5);
      expect(cases.filter((c) => c.scenario === s.id && !c.error)).toHaveLength(5);
    }
    expect(new Set(cases.map((c) => c.text)).size).toBe(cases.length);
    for (const c of cases) {
      expect(scenarios.map((s) => s.id)).toContain(c.scenario);
      if (c.error) expect(` ${normalise(c.text)} `).toContain(` ${normalise(c.error)} `);
    }
  });
  it("passes, fails or stays undecided for the right reasons", () => {
    const sample = [{ text: "Die Not-Halt.", error: "Die Not-Halt" }, { text: "Gut." }];
    const hit = { said: "Die Not-Halt", better: "Der Not-Halt", why: "" };
    expect(score(sample, [[hit], []]).verdict).toBe("pass");
    expect(score(sample, [[], []]).verdict).toBe("fail");
    expect(score(sample, [[hit], [hit]]).verdict).toBe("fail");
    expect(score(sample, [null, null]).verdict).toBe("inconclusive");
  });
});
