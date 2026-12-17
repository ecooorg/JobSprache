import { describe, expect, it } from "vitest";
import { insertEvent, summary } from "../src/diag";
import { testDb } from "./d1";

describe("diagnostic model and key statistics", () => {
  it("aggregates successful model calls and per-key fallback failures without storing secrets", async () => {
    const { db } = testDb();
    for (const ms of [100, 200, 300]) {
      await insertEvent(db, { level: "info", kind: "turn.model", message: "key_2|gemini-3.1-flash-lite", value_ms: ms }, "0.7.2");
    }
    await insertEvent(db, { level: "warn", kind: "turn.key_error", message: "key_0|http_429", value_ms: null }, "0.7.2");
    await insertEvent(db, { level: "warn", kind: "turn.attempt", message: "key_0|gemini-3.1-flash-lite|http_429", value_ms: 120 }, "0.7.5");
    await insertEvent(db, { level: "info", kind: "turn.attempt", message: "key_0|gemini-3.1-flash-lite|success", value_ms: 240 }, "0.7.5");
    await insertEvent(db, { level: "info", kind: "turn.attempt", message: "key_1|gemini-3.5-flash-lite|success", value_ms: 350 }, "0.7.5");
    const report = await summary(db);
    expect(report.model_usage).toEqual([
      expect.objectContaining({
        kind: "turn.model",
        slot: "key_2",
        model: "gemini-3.1-flash-lite",
        successes: 3,
        median_ms: 200,
        p95_ms: 300,
      }),
    ]);
    expect(report.key_errors).toEqual([
      expect.objectContaining({ kind: "turn.key_error", slot: "key_0", reason: "http_429", failures: 1 }),
    ]);
    expect(report.model_attempts).toEqual([
      expect.objectContaining({ slot: "key_0", model: "gemini-3.1-flash-lite", outcome: "http_429", attempts: 1, median_ms: 120 }),
      expect.objectContaining({ slot: "key_0", model: "gemini-3.1-flash-lite", outcome: "success", attempts: 1, median_ms: 240 }),
      expect.objectContaining({ slot: "key_1", model: "gemini-3.5-flash-lite", outcome: "success", attempts: 1, median_ms: 350 }),
    ]);
    expect(JSON.stringify(report)).not.toContain("secret");
  });
});
