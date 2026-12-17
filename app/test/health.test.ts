import { describe, expect, it } from "vitest";
import worker, { type Env } from "../src/worker";

const env: Env = {
  ASSETS: { fetch: async () => new Response("asset") },
  APP_VERSION: "0.1.1",
  APP_MODE: "mock",
};

describe("worker", () => {
  it("answers /api/health in mock mode", async () => {
    const res = await worker.fetch(new Request("https://x.test/api/health"), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, version: "0.1.1", mode: "mock" });
  });
  it("returns 404 json for unknown api paths", async () => {
    const res = await worker.fetch(new Request("https://x.test/api/nope"), env);
    expect(res.status).toBe(404);
  });
  it("serves static assets for other paths", async () => {
    const res = await worker.fetch(new Request("https://x.test/"), env);
    expect(await res.text()).toBe("asset");
  });
});
