import scenarios from "../data/scenarios.json";
import pkg from "../package.json";
import { DAILY_TURN_CAP, MIN_PASSPHRASE, sameSecret, take } from "./access";
import { insertEvent, MAX_BODY_BYTES, parseEvent, summary } from "./diag";
import { acceptableReply, MAX_TURN_BYTES, parseTurn } from "./dialogue";
import { askGemini, cascade } from "./gemini";
import { accessCode, keyName, LEARNERS } from "./learners";

export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  DB?: D1Database;
  AUTH_LIMIT?: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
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
}

const VERSION: string = pkg.version;

// Live only when both secrets exist and the passphrase is long enough.
function isLive(env: Env): boolean {
  return Boolean(env.GEMINI_API_KEY) && (env.APP_PASSPHRASE?.length ?? 0) >= MIN_PASSPHRASE;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// The secret sent in a header, after the per-address rate limit. An error response when limited.
async function givenSecret(request: Request, env: Env, header: string): Promise<string | Response> {
  if (env.AUTH_LIMIT) {
    const key = request.headers.get("cf-connecting-ip") ?? "local";
    if (!(await env.AUTH_LIMIT.limit({ key })).success) return json({ error: "slow_down" }, 429);
  }
  // Percent-encoded by the browser, so that any characters fit into a header.
  const given = request.headers.get(header) ?? "";
  try {
    return decodeURIComponent(given);
  } catch {
    return given;
  }
}

// Which learner is calling: 0 for the Owner's passphrase, 1-9 for an access code.
async function learnerOf(request: Request, env: Env): Promise<number | Response> {
  const given = await givenSecret(request, env, "x-passphrase");
  if (given instanceof Response) return given;
  const passphrase = env.APP_PASSPHRASE as string;
  if (await sameSecret(given, passphrase)) return 0;
  const learner = Number(/^([1-9])-/.exec(given)?.[1]);
  if (learner && (await sameSecret(given, await accessCode(passphrase, env.GEMINI_API_KEY as string, learner)))) return learner;
  return json({ error: "unauthorized" }, 401);
}

async function getLearners(request: Request, env: Env): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  if (learner !== 0) return json({ error: "unauthorized" }, 401);
  const list = [];
  for (let n = 1; n < LEARNERS; n++) {
    const code = await accessCode(env.APP_PASSPHRASE as string, env.GEMINI_API_KEY as string, n);
    list.push({ learner: n, code, key: keyName(n), configured: Boolean(env[keyName(n) as keyof Env]) });
  }
  return json(list);
}

async function health(env: Env) {
  let database: "ok" | "missing" | "error" = "missing";
  if (env.DB) {
    try {
      await env.DB.prepare("SELECT 1 FROM events LIMIT 1").all();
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
  };
}

async function postLog(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "forbidden" }, 403);
  if (!env.DB) return json({ error: "no_database" }, 503);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return json({ error: "too_large" }, 413);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: "too_large" }, 413);
  const event = parseEvent(raw);
  if (!event) return json({ error: "bad_event" }, 400);
  const stored = await insertEvent(env.DB, event, VERSION);
  return stored ? json({ ok: true }, 201) : json({ error: "daily_cap" }, 429);
}

// {check: true} only verifies the passphrase; anything else is one dialogue turn.
async function postTurn(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "forbidden" }, 403);
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  const key = env[keyName(learner) as keyof Env] as string | undefined;
  if (!key) return json({ error: "no_key" }, 503);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_TURN_BYTES) return json({ error: "too_large" }, 413);
  const raw = await request.text();
  if (raw.length > MAX_TURN_BYTES) return json({ error: "too_large" }, 413);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return json({ error: "bad_turn" }, 400);
  }
  if ((data as { check?: unknown } | null)?.check === true) return json({ ok: true });
  const turn = parseTurn(data);
  if (!turn) return json({ error: "bad_turn" }, 400);
  if (!env.DB) return json({ error: "no_database" }, 503);
  if (!(await take(env.DB, `turn:${learner}`, DAILY_TURN_CAP))) return json({ error: "daily_cap" }, 429);
  try {
    return json(await askGemini(key, cascade(env.MODEL_CASCADE_STRONG), turn, acceptableReply));
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    await insertEvent(env.DB, { level: "error", kind: "turn.upstream", message: `learner ${learner}: ${reason}`, value_ms: null }, VERSION);
    return json({ error: "upstream" }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (url.pathname === "/api/health") {
        const report = await health(env);
        return json(report, report.ok ? 200 : 503);
      }
      if (url.pathname === "/api/scenarios") return json(scenarios);
      if (url.pathname === "/api/turn") return await postTurn(request, env, url);
      if (url.pathname === "/api/learners") return await getLearners(request, env);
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
  },
};
