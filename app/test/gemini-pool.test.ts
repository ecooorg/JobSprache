import { describe, expect, it } from "vitest";
import { nextGeminiKeys, withGeminiKeyFallback } from "../src/learners";
import { testDb } from "./d1";
import { askModels } from "../src/gemini";

describe("shared Gemini key rotation", () => {
  it("rotates the starting credential globally in D1 while including every configured key", async () => {
    const values: Record<string, string> = {
      GEMINI_API_KEY: "secret-a",
      GEMINI_API_KEY_1: "secret-b",
      GEMINI_API_KEY_2: "secret-c",
    };
    const read = (name: string) => values[name];
    const { db } = testDb();
    const first = await nextGeminiKeys(db, read);
    const second = await nextGeminiKeys(db, read);
    expect(first.map((x) => x.slot)).toEqual(["owner", "learner_1", "learner_2"]);
    expect(second.map((x) => x.slot)).toEqual(["learner_1", "learner_2", "owner"]);
    expect(first.map((x) => x.key)).toEqual(["secret-a", "secret-b", "secret-c"]);
  });

  it("falls through failed credentials in the rotated order", async () => {
    const keys = [
      { slot: "learner_1", key: "bad" },
      { slot: "learner_2", key: "good" },
      { slot: "owner", key: "unused" },
    ];
    const tried: string[] = [];
    const result = await withGeminiKeyFallback(keys, async (key, slot) => {
      tried.push(slot);
      if (key === "bad") throw new Error("key_rejected");
      return "success";
    });
    expect(tried).toEqual(["learner_1", "learner_2"]);
    expect(result).toEqual({ value: "success", slot: "learner_2" });
  });

  it("skips missing credentials without breaking the shared rotation", async () => {
    const { db } = testDb();
    const read = (name: string) => name === "GEMINI_API_KEY_2" ? "secret-c" : undefined;
    expect(await nextGeminiKeys(db, read)).toEqual([{ slot: "learner_2", key: "secret-c" }]);
  });
});

describe("model cascade", () => {
  it("tries the preferred 3.1 model before 3.5 and returns the first valid answer", async () => {
    const tried: string[] = [];
    const send: typeof fetch = async (input) => {
      const model = String(input).match(/models\/([^:]+)/)?.[1] ?? "";
      tried.push(model);
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ ok: true }) }] } }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const result = await askModels("secret", ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"], {}, (v) => v, send);
    expect(tried).toEqual(["gemini-3.1-flash-lite"]);
    expect(result.model).toBe("gemini-3.1-flash-lite");
  });

  it("falls through to 3.5 when 3.1 fails", async () => {
    const tried: string[] = [];
    const send: typeof fetch = async (input) => {
      const model = String(input).match(/models\/([^:]+)/)?.[1] ?? "";
      tried.push(model);
      return model.includes("3.1")
        ? new Response("unavailable", { status: 503 })
        : new Response(JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ ok: true }) }] } }],
          }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const result = await askModels("secret", ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"], {}, (v) => v, send);
    expect(tried).toEqual(["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
    expect(result.model).toBe("gemini-3.5-flash-lite");
  });
});
