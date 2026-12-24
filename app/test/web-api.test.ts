import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { analysisBody } from "../src/analysis";
import { PAGES_ORIGIN } from "../src/cors";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const assets = { fetch: async () => new Response("asset") };
const makeEnv = (over: Partial<Env> = {}): Env => ({ ASSETS: assets, DB: testDb().db, ...over });
const live = { GEMINI_API_KEY: "test-key", APP_PASSPHRASE: "correct horse battery" };
const signed = { "x-passphrase": encodeURIComponent(live.APP_PASSPHRASE) };
const call = (env: Env, path: string, init?: RequestInit) => worker.fetch(new Request(`https://x.test${path}`, init), env);
const post = (env: Env, path: string, body: unknown, headers: Record<string, string> = {}) =>
  call(env, path, { method: "POST", body: JSON.stringify(body), headers });

afterEach(() => vi.unstubAllGlobals());

describe("the GitHub Pages origin", () => {
  it("is answered with CORS headers, preflight included", async () => {
    const env = makeEnv();
    const preflight = await call(env, "/api/turn", { method: "OPTIONS", headers: { origin: PAGES_ORIGIN } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("x-passphrase");
    const health = await call(env, "/api/health", { headers: { origin: PAGES_ORIGIN } });
    expect(health.headers.get("access-control-allow-origin")).toBe(PAGES_ORIGIN);
    const logged = await post(env, "/api/log", { level: "info", kind: "page.health", message: "ok" }, { origin: PAGES_ORIGIN });
    expect(logged.status).toBe(201);
  });

  it("is the only other origin, and only for the app's routes", async () => {
    const env = makeEnv(live);
    const other = await post(env, "/api/turn", { check: true }, { origin: "https://evil.example", ...signed });
    expect(other.status).toBe(403);
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    const diag = await call(env, "/api/diag", { headers: { origin: PAGES_ORIGIN } });
    expect(diag.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("still needs the passphrase", async () => {
    const env = makeEnv(live);
    const res = await post(env, "/api/turn", { check: true }, { origin: PAGES_ORIGIN });
    expect(res.status).toBe(401);
  });
});

describe("dictionary", () => {
  it("lists the teachable words to a signed-in learner only", async () => {
    const env = makeEnv(live);
    expect((await call(env, "/api/dictionary")).status).toBe(401);
    const res = await call(env, "/api/dictionary", { headers: signed });
    const list = (await res.json()) as { en: string; de: string | null; dialect: string | null }[];
    expect(list.length).toBeGreaterThan(100);
    expect(list.every((e) => e.en && (e.de || e.dialect))).toBe(true);
  });
});

describe("translation", () => {
  const answer = (translation: string) =>
    vi.fn(async (_url: string, init: RequestInit) => {
      void init;
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ translation }) }] } }] });
    });

  it("translates a reply into English", async () => {
    const send = answer("Good.");
    vi.stubGlobal("fetch", send);
    const res = await post(makeEnv(live), "/api/translate", { text: "Gut." }, signed);
    expect(await res.json()).toEqual({ translation: "Good." });
    expect(String(send.mock.calls[0][1].body)).toContain("into simple English");
  });

  it("refuses strangers and oversized text", async () => {
    expect((await post(makeEnv(live), "/api/translate", { text: "Gut." })).status).toBe(401);
    expect((await post(makeEnv(live), "/api/translate", { text: "a".repeat(1001) }, signed)).status).toBe(400);
  });
});

describe("the interface language", () => {
  it("is English, feedback included", () => {
    expect(analysisBody([]).systemInstruction.parts[0].text).toContain("in simple English");
    const files = ["src", "web/src"].flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter((name) => /\.(ts|tsx|js|css)$/.test(name))
        .map((name) => `${dir}/${name}`),
    );
    expect(files.filter((file) => /\p{Script=Cyrillic}/u.test(readFileSync(file, "utf8")))).toEqual([]);
  });
});
