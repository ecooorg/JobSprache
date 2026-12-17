// POST /api/analyze: one analysis per conversation id, stored so that a repeat costs nothing.
import scenarios from "../data/scenarios.json";
import { type Analysis, analyse } from "./analysis";
import { insertEvent } from "./diag";
import { cascade, type Turn, withRetry } from "./gemini";
import { isLive, json, learnerOf, readJson } from "./http";
import { nextGeminiKeys, withGeminiKeyFallback } from "./learners";
import { claimSession, releaseSessionClaim, saveSession, storedSession } from "./study";
import type { Env } from "./worker";

const MAX_BYTES = 150_000; // 60 turns of 1000 characters, non-Latin text included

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
  const claim = await claimSession(env.DB, learner, sessionId);
  if (!claim) {
    const completed = await storedSession(env.DB, learner, sessionId);
    return completed ? json(completed) : json({ error: "analysis_in_progress" }, 409);
  }
  const keys = await nextGeminiKeys(env.DB, (name) => env[name as keyof Env] as string | undefined);
  if (!keys.length) return json({ error: "no_key" }, 503);
  const configured = cascade(env.MODEL_CASCADE_STRONG);
  const models = withRetry(configured.length ? configured : ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
  let result: Analysis;
  try {
    const rotated = await withGeminiKeyFallback(
      keys,
      (key, slot) =>
        analyse(key, models, scenario, turns, undefined, 5000, (model, ms) =>
          insertEvent(env.DB as D1Database, {
            level: "info",
            kind: "analysis.model",
            message: `${slot}|${model}`,
            value_ms: ms,
          }, version),
        ),
      (slot, reason) =>
        insertEvent(env.DB as D1Database, {
          level: "warn",
          kind: "analysis.key_error",
          message: `${slot}|${reason}`,
          value_ms: null,
        }, version),
    );
    result = rotated.value;
    const saved = await saveSession(env.DB, learner, sessionId, scenario.id, result, claim);
    if (!saved) {
      const completed = await storedSession(env.DB, learner, sessionId);
      return completed ? json(completed) : json({ error: "analysis_in_progress" }, 409);
    }
    return json(result);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    await insertEvent(env.DB, { level: "error", kind: "analysis.upstream", message: reason, value_ms: null }, version);
    return json({ error: "upstream" }, 502);
  } finally {
    await releaseSessionClaim(env.DB, learner, sessionId, claim).catch(() => undefined);
  }
}
