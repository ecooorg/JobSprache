import { describe, expect, it } from "vitest";
import { newPassword } from "../src/learners";
import { items, review } from "../src/study";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const OWNER = "correct horse battery";
const setup = () => {
  const { db, sqlite } = testDb();
  const env: Env = { ASSETS: { fetch: async () => new Response() }, DB: db, GEMINI_API_KEY: "k", APP_PASSPHRASE: OWNER };
  const call = (path: string, password: string, body?: unknown) =>
    worker.fetch(
      new Request(`https://x.test${path}`, {
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
        headers: { "x-passphrase": encodeURIComponent(password) },
      }),
      env,
    );
  const add = async (name: string) =>
    (await (await call("/api/learners", OWNER, { action: "add", name })).json()) as { id: number; password: string };
  return { db, sqlite, env, call, add };
};

describe("learner accounts", () => {
  it("gives every learner an own password, which is stored only as a hash", async () => {
    const { sqlite, call, add } = setup();
    const anna = await add("Anna");
    expect(anna.password).toMatch(/^[2-9a-z]{4}-[2-9a-z]{4}-[2-9a-z]{4}$/);
    expect(anna.id).toBeGreaterThan(100);
    expect(JSON.stringify(sqlite.prepare("SELECT * FROM learners, learner_passwords").all())).not.toContain(anna.password);
    expect(await (await call("/api/me", anna.password)).json()).toEqual({ role: "learner", name: "Anna" });
    expect(await (await call("/api/me", OWNER)).json()).toMatchObject({ role: "owner" });
    // Typed from paper: capitals and spaces around do not matter.
    expect((await call("/api/me", ` ${anna.password.toUpperCase()} `)).status).toBe(200);
    expect((await call("/api/me", newPassword())).status).toBe(401);
    expect((await call("/api/me", "")).status).toBe(401);
  });

  it("keeps the progress when the password changes, and blocks a learner", async () => {
    const { db, call, add } = setup();
    const anna = await add("Anna");
    await review(db, anna.id, { id: "review-0001", item: items[0].item, rating: 3 });
    const { password } = (await (await call("/api/learners", OWNER, { action: "reset", id: anna.id })).json()) as { password: string };
    expect((await call("/api/me", anna.password)).status).toBe(401);
    const progress = (await (await call("/api/progress", password)).json()) as { week: { reviews: number } };
    expect(progress.week.reviews).toBe(1);
    await call("/api/learners", OWNER, { action: "disable", id: anna.id });
    expect((await call("/api/me", password)).status).toBe(401);
    await call("/api/learners", OWNER, { action: "enable", id: anna.id });
    expect((await call("/api/me", password)).status).toBe(200);
  });

  it("shows the progress to the Owner only", async () => {
    const { db, call, add } = setup();
    const anna = await add("Anna");
    const ben = await add("Ben");
    await review(db, anna.id, { id: "review-0002", item: items[0].item, rating: 1 });
    const { learners } = (await (await call("/api/learners", OWNER)).json()) as { learners: Record<string, unknown>[] };
    expect(learners).toMatchObject([
      { name: "Anna", reviews: 1, remembered: 0, conversations: 0 },
      { name: "Ben", reviews: 0, lastActive: null },
    ]);
    const detail = (await (await call(`/api/learners?id=${anna.id}`, OWNER)).json()) as { progress: { week: object } };
    expect(detail.progress.week).toEqual({ reviews: 1, remembered: 0 });
    expect((await call("/api/learners", ben.password)).status).toBe(403);
    expect((await call(`/api/learners?id=${anna.id}`, ben.password)).status).toBe(403);
    expect((await call("/api/learners", ben.password, { action: "reset", id: anna.id })).status).toBe(403);
    expect((await call("/api/learners?id=999", OWNER)).status).toBe(404);
    expect((await call("/api/learners", OWNER, { action: "add", name: "  " })).status).toBe(400);
  });
});
