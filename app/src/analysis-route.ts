// POST /api/analyze: one analysis per conversation id, stored so that a repeat costs nothing.
import scenarios from "../data/scenarios.json";
import { DAILY_TURN_CAP, take } from "./access";
import { type Analysis, analysisBody, parseAnalysis } from "./analysis";
import { insertEvent } from "./diag";
import { askModels, cascade, type Turn } from "./gemini";
import { isLive, json, learnerOf, readJson } from "./http";
import { keyName } from "./learners";
import { saveSession, storedSession } from "./study";
import type { Env } from "./worker";

const MAX_BYTES = 40_000;

export async function analyzeRoute(request: Request, env: Env, url: URL, version: string): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  const body = await readJson(request, url, MAX_BYTES);
  if (body instanceof Response) return body;
  const { sessionId, scenarioId, history } = body as Record<string, unknown>;
  const scenario = scenarios.find((s) => s.id === scenarioId);
  const valid =
    Array.isArray(history) &&
    history.length <= 60 &&
    history.every((t) => (t?.role === "user" || t?.role === "model") && typeof t.text === "string" && t.text.length <= 1000);
  if (!scenario || !valid || typeof sessionId !== "string" || !/^[\w-]{8,64}$/.test(sessionId)) {
    return json({ error: "bad_request" }, 400);
  }
  const turns = history as Turn[];
  if (!turns.some((t) => t.role === "user")) return json({ error: "nothing_said" }, 400);
  if (!env.DB) return json({ error: "no_database" }, 503);
  const stored = await storedSession(env.DB, learner, sessionId);
  if (stored) return json(stored);
  const key = env[keyName(learner) as keyof Env] as string | undefined;
  if (!key) return json({ error: "no_key" }, 503);
  if (!(await take(env.DB, `turn:${learner}`, DAILY_TURN_CAP))) return json({ error: "daily_cap" }, 429);
  let result: Analysis;
  try {
    const parse = (data: unknown) => parseAnalysis(data, scenario, turns);
    result = (await askModels(key, cascade(env.MODEL_CASCADE_STRONG), analysisBody(turns), parse)).value;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    await insertEvent(env.DB, { level: "error", kind: "analysis.upstream", message: `learner ${learner}: ${reason}`, value_ms: null }, version);
    return json({ error: "upstream" }, 502);
  }
  await saveSession(env.DB, learner, sessionId, scenario.id, result);
  return json(result);
}
