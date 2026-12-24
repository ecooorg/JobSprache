import scenarios from "../data/scenarios.json";
import versionFile from "../../VERSION";
import { sameSecret } from "./access";
import { analyzeRoute } from "./analysis-route";
import { crossOrigin, preflight, sameOrAllowed, withCors } from "./cors";
import { insertEvent, MAX_BODY_BYTES, parseEvent, summary } from "./diag";
import { liveRoute, liveTicketRoute } from "./live-route";
import { acceptableReply, MAX_TURN_BYTES, parseTurn } from "./dialogue";
import { studyRoute } from "./study-routes";
import { translateRoute } from "./translate";
import { askGemini, cascade, HEDGE_MS, withRetry } from "./gemini";
import { givenSecret, isLive, json, learnerOf, readBody, readJson } from "./http";
import { accessCode, coolGeminiKey, GEMINI_KEY_SLOTS, LEARNER_COUNT, nextGeminiKeys, withGeminiKeyFallback } from "./learners";

export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  DB?: D1Database;
  AUTH_LIMIT?: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
  LOG_LIMIT?: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
  GEMINI_API_KEY?: string;
  GEMINI_API_KEY_1?: string;
  GEMINI_API_KEY_2?: string;
  GEMINI_API_KEY_3?: string;
  GEMINI_API_KEY_4?: string;
  GEMINI_API_KEY_5?: string;
  GEMINI_API_KEY_6?: string;
  GEMINI_API_KEY_7?: string;
  GEMINI_API_KEY_8?: string;
  GEMINI_API_KEY_9?: string;
  APP_PASSPHRASE?: string;
  MODEL_CASCADE_STRONG?: string;
  GIT_SHA?: string;
  DIAG_KEY?: string;
  STREAMING_VOICE_ENABLED?: string;
  LIVE_VOICE_MODEL?: string;
}

const VERSION = versionFile.trim();

async function getLearners(request: Request, env: Env): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  if (learner !== 0) return json({ error: "unauthorized" }, 401);
  const poolSize = ["GEMINI_API_KEY", ...Array.from({ length: GEMINI_KEY_SLOTS - 1 }, (_, i) => `GEMINI_API_KEY_${i + 1}`)]
    .filter((name) => Boolean(env[name as keyof Env])).length;
  const list = [];
  for (let n = 1; n <= LEARNER_COUNT; n++) {
    const code = await accessCode(env.APP_PASSPHRASE as string, n);
    list.push({ learner: n, code, poolSize });
  }
  return json(list);
}

async function health(env: Env) {
  let database: "ok" | "missing" | "error" = "missing";
  if (env.DB) {
    try {
      await env.DB.prepare("SELECT (SELECT COUNT(*) FROM key_rotation) AS rotation, (SELECT COUNT(*) FROM live_tickets) AS tickets, (SELECT COUNT(*) FROM analysis_claims) AS analysis_claims, (SELECT COUNT(*) FROM key_cooldowns) AS key_cooldowns").first();
      database = "ok";
    } catch {
      database = "error";
    }
  }
  return {
    ok: database === "ok",
    version: VERSION,
    commit: env.GIT_SHA ?? "unknown",
    mode: isLive(env) ? "live" : "mock",
    checks: { database },
    features: { streamingVoice: env.STREAMING_VOICE_ENABLED === "true" },
  };
}

async function postLog(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = request.headers.get("origin");
  if (!sameOrAllowed(origin, url)) return json({ error: "forbidden" }, 403);
  if (!env.DB) return json({ error: "no_database" }, 503);
  // public and unauthenticated: limit per address before any body is read, then read at most MAX_BODY_BYTES
  if (env.LOG_LIMIT) {
    const key = request.headers.get("cf-connecting-ip") ?? "local";
    if (!(await env.LOG_LIMIT.limit({ key })).success) return json({ error: "slow_down" }, 429);
  }
  const bytes = await readBody(request, MAX_BODY_BYTES);
  if (bytes instanceof Response) return bytes;
  let raw: string;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return json({ error: "bad_event" }, 400);
  }
  const event = parseEvent(raw);
  if (!event) return json({ error: "bad_event" }, 400);
  const stored = await insertEvent(env.DB, event, VERSION, "client");
  return stored ? json({ ok: true }, 201) : json({ error: "daily_cap" }, 429);
}

// {check: true} only verifies the passphrase; anything else is one dialogue turn.
async function postTurn(request: Request, env: Env, url: URL, ctx?: ExecutionContext): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  const data = await readJson(request, url, MAX_TURN_BYTES);
  if (data instanceof Response) return data;
  if ((data as { check?: unknown }).check === true) return json({ ok: true });
  const turn = parseTurn(data);
  if (!turn) return json({ error: "bad_turn" }, 400);
  if (!env.DB) return json({ error: "no_database" }, 503);
  const keys = await nextGeminiKeys(env.DB, (name) => env[name as keyof Env] as string | undefined);
  if (!keys.length) return json({ error: "no_key" }, 503);
  try {
    const started = Date.now();
    const configured = cascade(env.MODEL_CASCADE_STRONG);
    const models = withRetry(configured.length ? configured : ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]);
    const rotated = await withGeminiKeyFallback(
      keys,
      (key, slot) =>
        askGemini(key, models, turn, acceptableReply, undefined, HEDGE_MS, (model, attemptMs, outcome) => {
          const logged = insertEvent(env.DB as D1Database, {
            level: outcome === "success" ? "info" : "warn",
            kind: "turn.attempt",
            message: `${slot}|${model}|${outcome}`,
            value_ms: attemptMs,
          }, VERSION).catch(() => false);
          if (ctx) ctx.waitUntil(logged);
        }),
      async (slot, reason) => {
        await coolGeminiKey(env.DB as D1Database, slot, reason);
        await insertEvent(env.DB as D1Database, { level: "warn", kind: "turn.key_error", message: `${slot}|${reason}`, value_ms: null }, VERSION);
      },
    );
    const result = rotated.value;
    const ms = Date.now() - started;
    // Log the safe pool slot and model, never the credential.
    const logged = insertEvent(env.DB, { level: "info", kind: "turn.model", message: `${rotated.slot}|${result.model}`, value_ms: ms }, VERSION);
    if (ctx) ctx.waitUntil(logged);
    else await logged;
    return json({ ...result, ms });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    await insertEvent(env.DB, { level: "error", kind: "turn.upstream", message: reason, value_ms: null }, VERSION);
    return json({ error: "upstream" }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!crossOrigin(request, url)) return route(request, env, url, ctx);
    return request.method === "OPTIONS" ? preflight() : withCors(await route(request, env, url, ctx));
  },
};

async function route(request: Request, env: Env, url: URL, ctx?: ExecutionContext): Promise<Response> {
  try {
    if (url.pathname === "/api/live-ticket") return await liveTicketRoute(request, env, url);
    if (url.pathname === "/api/live") return await liveRoute(request, env, url, VERSION);
    if (url.pathname === "/api/health") {
      const report = await health(env);
      return json(report, report.ok ? 200 : 503);
    }
    if (url.pathname === "/api/scenarios") return json(scenarios);
    if (url.pathname === "/api/analyze") return await analyzeRoute(request, env, url, VERSION);
    if (url.pathname === "/api/translate") return await translateRoute(request, env, url, VERSION);
    if (url.pathname === "/api/turn") return await postTurn(request, env, url, ctx);
    if (url.pathname === "/api/learners") return await getLearners(request, env);
    const study = await studyRoute(request, env, url);
    if (study) return study;
    if (url.pathname === "/api/log") return await postLog(request, env, url);
    if (url.pathname === "/api/diag") {
      // Open while nothing paid is connected; afterwards it needs a key.
      if (isLive(env)) {
        const given = await givenSecret(request, env, "x-diag-key");
        if (given instanceof Response) return given;
        let allowed = false;
        for (const secret of [env.DIAG_KEY, env.APP_PASSPHRASE]) {
          if (secret && (await sameSecret(given, secret))) allowed = true;
        }
        if (!allowed) return json({ error: "unauthorized" }, 401);
      }
      const report = await health(env);
      const events = env.DB && report.ok ? await summary(env.DB) : null;
      return json({ health: report, events });
    }
    return json({ error: "not_found" }, 404);
  } catch (error) {
    console.error(url.pathname, error);
    return json({ error: "internal" }, 500);
  }
}
