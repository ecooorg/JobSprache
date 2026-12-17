import { describe, expect, it } from "vitest";
import { insertEvent, summary } from "../src/diag";
import { testDb } from "./d1";

describe("diagnostic model and key statistics", () => {
  it("aggregates successful model calls and per-key fallback failures without storing secrets", async () => {
    const { db } = testDb();
    for (const ms of [100, 200, 300]) {
      await insertEvent(db, { level: "info", kind: "turn.model", message: "learner_2|gemini-3.1-flash-lite", value_ms: ms }, "0.7.2");
    }
    await insertEvent(db, { level: "warn", kind: "turn.key_error", message: "owner|http_429", value_ms: null }, "0.7.2");
    const report = await summary(db);
    expect(report.model_usage).toEqual([
      expect.objectContaining({
        kind: "turn.model",
        slot: "learner_2",
        model: "gemini-3.1-flash-lite",
        successes: 3,
        median_ms: 200,
        p95_ms: 300,
      }),
    ]);
    expect(report.key_errors).toEqual([
      expect.objectContaining({ kind: "turn.key_error", slot: "owner", reason: "http_429", failures: 1 }),
    ]);
    expect(JSON.stringify(report)).not.toContain("secret");
  });
});
