import { describe, expect, it } from "vitest";
import { GATE, score, type Case } from "./eval/score";

describe("quality thresholds", () => {
  it("holds the false-correction threshold at five percent", () => {
    expect(GATE.falseAlarms).toBe(0.05);
    const cases: Case[] = [
      ...Array.from({ length: 5 }, (_, i) => ({ text: `wrong sentence ${i}`, error: "wrong" })),
      ...Array.from({ length: 20 }, (_, i) => ({ text: `correct sentence ${i}` })),
    ];
    const results = [
      ...Array.from({ length: 4 }, () => [{ said: "wrong", better: "right", why: "why" }]),
      [],
      [{ said: "false", better: "correction", why: "why" }],
      ...Array.from({ length: 19 }, () => []),
    ];
    expect(score(cases, results).verdict).toBe("pass");
    results[5] = [{ said: "false", better: "correction", why: "why" }];
    expect(score(cases, results).verdict).toBe("fail");
  });
});
