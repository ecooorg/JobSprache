import { describe, expect, it } from "vitest";
import phrases from "../data/voice-eval.json";
import scenarios from "../data/scenarios.json";

describe("voice benchmark phrase set", () => {
  it("contains two sourced, clean phrases for each scenario and leaves native recordings pending", () => {
    expect(phrases).toHaveLength(20);
    for (const scenario of scenarios) {
      const selected = phrases.filter((phrase) => phrase.scenario === scenario.id);
      expect(selected).toHaveLength(2);
      for (const phrase of selected) {
        expect(phrase.text.trim().length).toBeGreaterThan(10);
        expect(phrase.source).toBe("app/data/eval.json");
        expect(phrase.targetDialect).toBe("Churerdeutsch");
        expect(phrase.referenceAudio).toBeNull();
        expect(phrase.nativeSpeakerReview).toBe("pending");
      }
    }
  });
});
