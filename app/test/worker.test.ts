import { describe, expect, it } from "vitest";
import { DAILY_EVENT_CAP, scrub } from "../src/diag";
import pkg from "../package.json";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const assets = { fetch: async () => new Response("asset") };
const makeEnv = (over: Partial<Env> = {}): Env => ({ ASSETS: assets, DB: testDb().db, ...over });
const live = { GEMINI_API_KEY: "test-key", APP_PASSPHRASE: "correct horse battery" };
const call = (env: Env, path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://x.test${path}`, init), env);
const post = (env: Env, body: unknown, headers: Record<string, string> = {}) =>
  call(env, "/api/log", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers });
const event = { level: "error", kind: "js.error", message: "boom" };

describe("health", () => {
  it("reports version, commit and database", async () => {
    const res = await call(makeEnv({ GIT_SHA: "abc" }), "/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      version: pkg.version,
      commit: "abc",
      mode: "mock",
      checks: { database: "ok" },
      features: { streamingVoice: false },
    });
  });
  it("fails without a database", async () => {
    const res = await call(makeEnv({ DB: undefined }), "/api/health");
    expect(res.status).toBe(503);
  });
});

describe("event log", () => {
  it("stores an event and shows it in the report", async () => {
    const env = makeEnv();
    expect((await post(env, event)).status).toBe(201);
    for (const value_ms of [10, 30, 20]) {
      await post(env, { level: "info", kind: "page.health", message: "ok", value_ms });
    }
    const report = (await (await call(env, "/api/diag")).json()) as {
      events: { last_24h: object; timings: object[]; recent_problems: { message: string }[] };
    };
    expect(report.events.last_24h).toEqual({ error: 1, info: 3 });
    expect(report.events.timings).toEqual([{ kind: "page.health", n: 3, median_ms: 20, p95_ms: 30 }]);
    expect(report.events.recent_problems.map((p) => p.message)).toEqual(["boom"]);
  });
  it("rejects bad, oversized and cross-origin requests", async () => {
    const env = makeEnv();
    expect((await post(env, "not json")).status).toBe(400);
    expect((await post(env, { ...event, level: "fatal" })).status).toBe(400);
    expect((await post(env, { ...event, value_ms: -1 })).status).toBe(400);
    expect((await post(env, { ...event, message: "x".repeat(5000) })).status).toBe(413);
    expect((await post(env, event, { origin: "https://evil.test" })).status).toBe(403);
    expect((await call(env, "/api/log")).status).toBe(405);
  });
  it("stops at the daily cap", async () => {
    const { db, sqlite } = testDb();
    const insert = sqlite.prepare("INSERT INTO events (level, kind, message, version) VALUES ('info','t','t','t')");
    for (let i = 0; i < DAILY_EVENT_CAP; i++) insert.run();
    expect((await post(makeEnv({ DB: db }), event)).status).toBe(429);
  });
  it("removes query strings from URLs", () => {
    expect(scrub("failed https://a.test/p?token=secret#x now")).toBe("failed https://a.test/p now");
  });
});

describe("access and routing", () => {
  it("closes the report in live mode unless a key matches", async () => {
    expect((await call(makeEnv(live), "/api/diag")).status).toBe(401);
    const env = makeEnv({ ...live, DIAG_KEY: "k" });
    for (const key of ["k", live.APP_PASSPHRASE]) {
      expect((await call(env, "/api/diag", { headers: { "x-diag-key": key } })).status).toBe(200);
    }
  });
  it("returns 404 for unknown API paths and serves assets otherwise", async () => {
    expect((await call(makeEnv(), "/api/nope")).status).toBe(404);
    expect(await (await call(makeEnv(), "/")).text()).toBe("asset");
  });
});
