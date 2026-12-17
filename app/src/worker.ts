import scenarios from "../data/scenarios.json";
import pkg from "../package.json";
import { insertEvent, MAX_BODY_BYTES, parseEvent, summary } from "./diag";

export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  DB?: D1Database;
  APP_MODE?: string;
  GIT_SHA?: string;
  DIAG_KEY?: string;
}

const VERSION: string = pkg.version;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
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
    mode: env.APP_MODE ?? "mock",
    checks: { database },
  };
}

// Outside mock mode the report needs a key; without a configured key it stays closed.
function mayReadDiag(request: Request, env: Env): boolean {
  if ((env.APP_MODE ?? "mock") === "mock") return true;
  return Boolean(env.DIAG_KEY) && request.headers.get("x-diag-key") === env.DIAG_KEY;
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
      if (url.pathname === "/api/log") return await postLog(request, env, url);
      if (url.pathname === "/api/diag") {
        if (!mayReadDiag(request, env)) return json({ error: "unauthorized" }, 401);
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
