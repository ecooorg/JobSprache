// Ten learners behind one network address, all working at the same moment.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_WRONG_PER_MINUTE } from "../src/attempts";
import { addLearner } from "../src/learners";
import { items } from "../src/study";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const OWNER = "correct horse battery";
const ADDRESS = "203.0.113.7";

const setup = () => {
  const { db, sqlite } = testDb();
  const env: Env = {
    ASSETS: { fetch: async () => new Response() },
    DB: db,
    APP_PASSPHRASE: OWNER,
    GEMINI_API_KEY: "a",
    GEMINI_API_KEY_1: "b",
    GEMINI_API_KEY_2: "c",
  };
  const call = (path: string, password: string, body?: unknown) =>
    worker.fetch(
      new Request(`https://x.test${path}`, {
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
        headers: { "x-passphrase": password, "cf-connecting-ip": ADDRESS },
      }),
      env,
    );
  return { db, sqlite, call };
};

afterEach(() => vi.unstubAllGlobals());

describe("ten learners at once", () => {
  it("talk and review without mixing up progress or running into the sign-in limit", async () => {
    const used: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      used.push((init.headers as Record<string, string>)["x-goog-api-key"]);
      const sent = String(init.body);
      const who = /ich bin (\d+)/.exec(sent)?.[1];
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ heard: "", reply: `Hallo ${who}?` }) }] } }] });
    });
    const { db, sqlite, call } = setup();
    const learners = await Promise.all(Array.from({ length: 10 }, (_, i) => addLearner(db, `L${i}`)));
    await Promise.all(
      learners.map(async (learner, i) => {
        for (let turn = 0; turn < 8; turn++) {
          const res = await call("/api/turn", learner.password, { scenarioId: "safety-stop", history: [], text: `ich bin ${i}` });
          expect(res.status).toBe(200);
          expect(await res.json()).toMatchObject({ reply: `Hallo ${i}?` });
        }
        for (let n = 0; n < 20; n++) {
          const res = await call("/api/review", learner.password, { id: `load-${i}-${n}-review`, item: items[n].item, rating: 3 });
          expect(res.status).toBe(200);
        }
      }),
    );
    const counts = sqlite.prepare("SELECT learner, COUNT(*) AS n FROM reviews GROUP BY learner").all() as { n: number }[];
    expect(counts.map((c) => c.n)).toEqual(Array(10).fill(20));
    // The keys take turns.
    for (const key of ["a", "b", "c"]) expect(used.filter((k) => k === key).length).toBeGreaterThanOrEqual(25);
    expect(sqlite.prepare("SELECT SUM(n) AS n FROM auth_attempts").get()).toEqual({ n: 0 });
  });

  it("still stops password guessing, without storing the address", async () => {
    const { sqlite, call } = setup();
    const statuses = [];
    for (let n = 0; n <= MAX_WRONG_PER_MINUTE; n++) statuses.push((await call("/api/me", `guess-${n}`)).status);
    expect(statuses.slice(0, -1).every((s) => s === 401)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    expect((await call("/api/me", OWNER)).status).toBe(429);
    expect(JSON.stringify(sqlite.prepare("SELECT * FROM auth_attempts").all())).not.toContain(ADDRESS);
  });
});
