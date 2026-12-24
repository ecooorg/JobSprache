import { describe, expect, it } from "vitest";
import { coolGeminiKey, GEMINI_AUTH_COOLDOWN_MS, GEMINI_RATE_LIMIT_COOLDOWN_MS, nextGeminiKeys, withGeminiKeyFallback } from "../src/keys";
import { testDb } from "./d1";
import { askModels, requestBody } from "../src/gemini";

describe("shared Gemini key rotation", () => {
  it("makes all ten configured keys available to every learner in one shared pool", async () => {
    const { db } = testDb();
    const names = ["GEMINI_API_KEY", ...Array.from({ length: 9 }, (_, i) => `GEMINI_API_KEY_${i + 1}`)];
    const secrets = Object.fromEntries(names.map((name, i) => [name, `secret-${i}`]));
    const read = (name: string) => secrets[name] as string | undefined;
    const first = await nextGeminiKeys(db, read);
    const second = await nextGeminiKeys(db, read);
    expect(first).toHaveLength(10);
    expect(first.map((entry) => entry.slot)).toEqual(Array.from({ length: 10 }, (_, i) => `key_${i}`));
    expect(second.map((entry) => entry.slot)).toEqual([
      ...Array.from({ length: 9 }, (_, i) => `key_${i + 1}`),
      "key_0",
    ]);
  });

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
    expect(first.map((x) => x.slot)).toEqual(["key_0", "key_1", "key_2"]);
    expect(second.map((x) => x.slot)).toEqual(["key_1", "key_2", "key_0"]);
    expect(first.map((x) => x.key)).toEqual(["secret-a", "secret-b", "secret-c"]);
  });

  it("moves a 429-cooled key behind healthy keys without removing it from the shared pool", async () => {
    const { db } = testDb();
    const values = { GEMINI_API_KEY: "secret-a", GEMINI_API_KEY_1: "secret-b", GEMINI_API_KEY_2: "secret-c" };
    const read = (name: string) => values[name as keyof typeof values];
    const now = 1_000_000;
    expect(await coolGeminiKey(db, "key_0", "gemini-3.1-flash-lite: http_429", now)).toBe(true);
    const duringCooldown = await nextGeminiKeys(db, read, now + 1);
    expect(duringCooldown.map((entry) => entry.slot)).toEqual(["key_1", "key_2", "key_0"]);
    expect(duringCooldown).toHaveLength(3);
    const afterCooldown = await nextGeminiKeys(db, read, now + GEMINI_RATE_LIMIT_COOLDOWN_MS + 1);
    expect(afterCooldown.map((entry) => entry.slot)).toEqual(["key_1", "key_2", "key_0"]);
  });

  it("uses a longer cooldown for rejected credentials and ignores transient failures", async () => {
    const { db } = testDb();
    const values = { GEMINI_API_KEY: "secret-a", GEMINI_API_KEY_1: "secret-b" };
    const read = (name: string) => values[name as keyof typeof values];
    const now = 2_000_000;
    expect(await coolGeminiKey(db, "key_0", "gemini: http_403", now)).toBe(true);
    expect(await coolGeminiKey(db, "key_1", "gemini: http_503", now)).toBe(false);
    const rows = await db.prepare("SELECT slot, until_ms, reason FROM key_cooldowns ORDER BY slot").all<{ slot: string; until_ms: number; reason: string }>();
    expect(rows.results).toEqual([{ slot: "key_0", until_ms: now + GEMINI_AUTH_COOLDOWN_MS, reason: "auth" }]);
    expect((await nextGeminiKeys(db, read, now + 1)).map((entry) => entry.slot)).toEqual(["key_1", "key_0"]);
  });

  it("falls through failed credentials in the rotated order", async () => {
    const keys = [
      { slot: "key_1", key: "bad" },
      { slot: "key_2", key: "good" },
      { slot: "key_0", key: "unused" },
    ];
    const tried: string[] = [];
    const result = await withGeminiKeyFallback(keys, async (key, slot) => {
      tried.push(slot);
      if (key === "bad") throw new Error("key_rejected");
      return "success";
    });
    expect(tried).toEqual(["key_1", "key_2"]);
    expect(result).toEqual({ value: "success", slot: "key_2" });
    const diagnosticFailure = await withGeminiKeyFallback(keys, async (key) => {
      if (key === "bad") throw new Error("key_rejected");
      return "still works";
    }, async () => { throw new Error("d1_unavailable"); });
    expect(diagnosticFailure.value).toBe("still works");
  });

  it("skips missing credentials without breaking the shared rotation", async () => {
    const { db } = testDb();
    const read = (name: string) => name === "GEMINI_API_KEY_2" ? "secret-c" : undefined;
    expect(await nextGeminiKeys(db, read)).toEqual([{ slot: "key_2", key: "secret-c" }]);
  });
});

describe("key fallback limits", () => {
  const keys = Array.from({ length: 10 }, (_, i) => ({ slot: `key_${i}`, key: `k${i}` }));
  const run = async (reason: string) => {
    let calls = 0;
    await expect(withGeminiKeyFallback(keys, async () => {
      calls++;
      throw new Error(reason);
    })).rejects.toThrow(reason);
    return calls;
  };

  it("tries every key when the keys are refused or limited, and only two on other failures", async () => {
    expect(await run("m: http_429")).toBe(10);
    expect(await run("m: http_403")).toBe(10);
    expect(await run("m: rejected_reply")).toBe(2);
    expect(await run("m: http_503")).toBe(2);
  });

  it("gives up before the browser stops waiting", async () => {
    const started = Date.now();
    await expect(
      withGeminiKeyFallback(keys, () => new Promise(() => {}), undefined, 30),
    ).rejects.toThrow("deadline");
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("dialogue request budget", () => {
  it("keeps the generated reply budget compact for short spoken turns", () => {
    const body = requestBody({ system: "short", history: [], input: { text: "Hallo" } });
    expect(body.generationConfig.maxOutputTokens).toBe(384);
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

  it("reports per-model latency and failure outcomes without affecting fallback", async () => {
    const attempts: { model: string; ms: number; outcome: string }[] = [];
    const send: typeof fetch = async (input) => {
      const model = String(input).match(/models\/([^:]+)/)?.[1] ?? "";
      if (model.includes("3.1")) return new Response("unavailable", { status: 429 });
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ ok: true }) }] } }],
      }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const result = await askModels(
      "secret",
      ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"],
      {},
      (value) => value,
      send,
      0,
      (model, ms, outcome) => attempts.push({ model, ms, outcome }),
    );
    expect(result.model).toBe("gemini-3.5-flash-lite");
    expect(attempts.map(({ model, outcome }) => ({ model, outcome }))).toEqual([
      { model: "gemini-3.1-flash-lite", outcome: "http_429" },
      { model: "gemini-3.5-flash-lite", outcome: "success" },
    ]);
    expect(attempts.every(({ ms }) => ms >= 0)).toBe(true);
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
