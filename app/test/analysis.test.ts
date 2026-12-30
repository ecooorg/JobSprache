import { describe, expect, it, vi } from "vitest";
import scenarios from "../data/scenarios.json";
import { analyse, checkBody, parseAnalysis } from "../src/analysis";
import type { Turn } from "../src/gemini";
import { claimSession, lesson, nextScenario, progress, review, saveSession } from "../src/study";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const scenario = scenarios[0];
const history: Turn[] = [
  { role: "model", text: scenario.opening },
  { role: "user", text: "Die Not-Halt ist neben der Tür, und ich trage die Schutzbrille." },
];
const mistake = { said: "Die Not-Halt", better: "Der Not-Halt", why: "Мужской род." };
const reply = { mistakes: [mistake], summary: "Хорошо." };

const storeSession = async (db: D1Database, learner: number, id: string, scenarioId: string, result: Parameters<typeof saveSession>[4], now = new Date()) => {
  const claim = await claimSession(db, learner, id, now);
  if (!claim) throw new Error("could_not_claim_test_session");
  return saveSession(db, learner, id, scenarioId, result, claim, now);
};

describe("analysis", () => {
  it("keeps only corrections that quote the learner and change something", () => {
    const result = parseAnalysis(
      {
        summary: "s",
        mistakes: [
          mistake,
          mistake,
          { said: "Ich habe ein Hund", better: "Ich habe einen Hund", why: "invented" },
          { said: "die Schutzbrille", better: "die Schutzbrille.", why: "punctuation only" },
          { said: scenario.opening, better: "x", why: "the coach said it" },
          { said: "der Tür" },
        ],
      },
      scenario,
      history,
    );
    expect(result?.mistakes).toEqual([mistake]);
    expect(result?.used).toEqual(["der Not-Halt", "die Schutzbrille"]);
    expect(parseAnalysis({ summary: "s" }, scenario, history)).toBeNull();
  });
});

describe("second check", () => {
  const answers = (...values: object[]) =>
    vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(values.shift()) }] } }] }));

  it("explicitly rejects stylistic rewrites of correct German", () => {
    const body = checkBody(history, [{ said: "eine Reklamation machen", better: "eine Reklamation einreichen", why: "formal" }]);
    const prompt = body.systemInstruction.parts[0].text;
    expect(prompt).toContain("Do not approve style edits");
    expect(prompt).toContain("eine Reklamation machen");
    expect(prompt).toContain("keine Spannung da ist");
  });

  it("drops what the second examiner rejects and fails when it gives no answer", async () => {
    const rejected = await analyse("k", ["m"], scenario, history, answers(reply, { keep: [] }));
    expect(rejected.mistakes).toEqual([]);
    await expect(analyse("k", ["m"], scenario, history, answers(reply, { nonsense: 1 }))).rejects.toThrow("rejected_reply");
  });
});

describe("mistakes and the next scenario", () => {
  const result = { mistakes: [mistake], summary: "s", used: ["der Not-Halt"], missed: [] };

  it("turns a mistake into a due card that can be reviewed", async () => {
    const { db } = testDb();
    const now = new Date("2027-01-01T10:00:00Z");
    await storeSession(db, 0, "session-1", scenario.id, result, now);
    const [first] = (await lesson(db, 0, "my-mistakes", now)).cards;
    expect(first.de).toBe("Der Not-Halt");
    // The explanation names the right form, so it is not part of the question.
    expect(first.en).toBe(`Correct this: «${mistake.said}»`);
    expect(first.note).toBe(mistake.why);
    expect(await review(db, 0, { id: "review-000001", item: first.item, rating: 3 }, now)).not.toBeNull();
    expect((await lesson(db, 1, "my-mistakes", now)).cards).toEqual([]);
    expect((await progress(db, 0, now)).topics.find((t) => t.topic === "my-mistakes")?.total).toBe(1);
  });
  it("suggests unpractised scenarios first, then the weakest one", async () => {
    const { db } = testDb();
    expect(await nextScenario(db, 0)).toBe(scenarios[0].id);
    for (const [n, s] of scenarios.entries()) {
      expect(await nextScenario(db, 0)).toBe(s.id);
      await storeSession(db, 0, `session-${n}`, s.id, { ...result, mistakes: [], used: s.terms.slice(0, n === 2 ? 0 : 3) });
    }
    expect(await nextScenario(db, 0)).toBe(scenarios[2].id);
  });
});

describe("/api/analyze", () => {
  it("prevents concurrent duplicate analysis calls for the same session", async () => {
    const upstream = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const checking = String(init?.body).includes("PROPOSALS:");
      const value = checking ? { keep: [1] } : reply;
      await Promise.resolve();
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });
    });
    const { db } = testDb();
    const env: Env = {
      ASSETS: { fetch: async () => new Response() },
      DB: db,
      GEMINI_API_KEY: "k",
      APP_PASSPHRASE: "1234567890",
      MODEL_CASCADE_STRONG: "m",
    };
    const body = { sessionId: "session-race-001", scenarioId: scenario.id, history };
    const post = () => worker.fetch(new Request("https://x.test/api/analyze", {
      method: "POST",
      headers: { "x-passphrase": "1234567890" },
      body: JSON.stringify(body),
    }), env);
    const responses = await Promise.all([post(), post()]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect((await post()).status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2);
    upstream.mockRestore();
  });
  it("calls the model once per conversation and stores no transcript", async () => {
    const upstream = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const checking = String(init?.body).includes("PROPOSALS:");
        const value = checking ? { keep: [1] } : reply;
        return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });
      });
    const { db, sqlite } = testDb();
    const env: Env = {
      ASSETS: { fetch: async () => new Response() },
      DB: db,
      GEMINI_API_KEY: "k",
      APP_PASSPHRASE: "1234567890",
      MODEL_CASCADE_STRONG: "m",
    };
    const post = (body: object) =>
      worker.fetch(
        new Request("https://x.test/api/analyze", {
          method: "POST",
          headers: { "x-passphrase": "1234567890" },
          body: JSON.stringify(body),
        }),
        env,
      );
    const body = { sessionId: "session-0001", scenarioId: scenario.id, history };
    expect(await (await post(body)).json()).toMatchObject({ mistakes: [mistake] });
    expect((await post(body)).status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2); // proposal and second check
    expect((await post({ ...body, sessionId: "session-0002", history: [history[0]] })).status).toBe(400);
    expect(JSON.stringify(sqlite.prepare("SELECT * FROM sessions").all())).not.toContain("neben der Tür");
    upstream.mockRestore();
  });
});
