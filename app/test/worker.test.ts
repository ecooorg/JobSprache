import { describe, expect, it } from "vitest";
import { DAILY_EVENT_CAP, PUBLIC_DAILY_EVENT_CAP, insertEvent, scrub } from "../src/diag";
import versionFile from "../../VERSION";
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
      version: versionFile.trim(),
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
  it("stops public events at their own daily cap, which never blocks the Worker's own events", async () => {
    const { db, sqlite } = testDb();
    const insert = sqlite.prepare("INSERT INTO events (level, kind, message, version, source) VALUES ('info','t','t','t','client')");
    for (let i = 0; i < PUBLIC_DAILY_EVENT_CAP; i++) insert.run();
    expect((await post(makeEnv({ DB: db }), event)).status).toBe(429);
    expect(await insertEvent(db, { level: "warn", kind: "turn.key_error", message: "key_0|http_429", value_ms: null }, "t")).toBe(true);
  });
  it("stops the Worker's own events at the server cap", async () => {
    const { db, sqlite } = testDb();
    const insert = sqlite.prepare("INSERT INTO events (level, kind, message, version) VALUES ('info','t','t','t')");
    for (let i = 0; i < DAILY_EVENT_CAP; i++) insert.run();
    expect(await insertEvent(db, { level: "info", kind: "t", message: "t", value_ms: null }, "t")).toBe(false);
    expect((await post(makeEnv({ DB: db }), event)).status).toBe(201);
  });
  it("rejects an oversized body that has no Content-Length before reading it all", async () => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        if (pulled > 1000) return controller.close();
        controller.enqueue(new TextEncoder().encode("x".repeat(1024)));
      },
    });
    const res = await call(makeEnv(), "/api/log", { method: "POST", body, duplex: "half" } as RequestInit);
    expect(res.status).toBe(413);
    expect(pulled).toBeLessThan(20);
  });
  it("limits the public log per address before reading the body", async () => {
    let read = false;
    const body = new ReadableStream<Uint8Array>({ pull: () => { read = true; } }, { highWaterMark: 0 });
    const env = makeEnv({ LOG_LIMIT: { limit: async () => ({ success: false }) } });
    const res = await call(env, "/api/log", { method: "POST", body, duplex: "half" } as RequestInit);
    expect(res.status).toBe(429);
    expect(read).toBe(false);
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
