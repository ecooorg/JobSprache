// Responses, the live-mode switch and caller identification shared by all routes.
import { MIN_PASSPHRASE, sameSecret } from "./access";
import { accessCode, GEMINI_KEY_SLOTS, keyName, LEARNER_COUNT } from "./learners";
import type { Env } from "./worker";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// Live mode requires any one shared Gemini key and the app passphrase; no key slot is privileged.
export function isLive(env: Env): boolean {
  const hasKey = Array.from({ length: GEMINI_KEY_SLOTS }, (_, slot) => Boolean(env[keyName(slot) as keyof Env])).some(Boolean);
  return hasKey && (env.APP_PASSPHRASE?.length ?? 0) >= MIN_PASSPHRASE;
}

// The secret sent in a header, after the per-address rate limit. An error response when limited.
export async function givenSecret(request: Request, env: Env, header: string, supplied?: string): Promise<string | Response> {
  if (env.AUTH_LIMIT) {
    const key = request.headers.get("cf-connecting-ip") ?? "local";
    if (!(await env.AUTH_LIMIT.limit({ key })).success) return json({ error: "slow_down" }, 429);
  }
  // Percent-encoded by the browser, so that any characters fit into a header.
  const given = supplied ?? request.headers.get(header) ?? "";
  try {
    return decodeURIComponent(given);
  } catch {
    return given;
  }
}

// Which learner is calling: 0 for the Owner, 1-10 for learner access codes.
export async function learnerOf(request: Request, env: Env, supplied?: string): Promise<number | Response> {
  const given = await givenSecret(request, env, "x-passphrase", supplied);
  if (given instanceof Response) return given;
  const passphrase = env.APP_PASSPHRASE as string;
  if (await sameSecret(given, passphrase)) return 0;
  const learner = Number(/^(\d{1,2})-/.exec(given)?.[1]);
  if (learner >= 1 && learner <= LEARNER_COUNT && (await sameSecret(given, await accessCode(passphrase, learner)))) {
    return learner;
  }
  return json({ error: "unauthorized" }, 401);
}

// Reads a same-origin JSON POST body, or returns the error response.
export async function readJson(request: Request, url: URL, maxBytes: number): Promise<unknown> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "forbidden" }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return json({ error: "too_large" }, 413);
  const raw = await request.text();
  if (raw.length > maxBytes) return json({ error: "too_large" }, 413);
  try {
    return JSON.parse(raw) ?? {};
  } catch {
    return json({ error: "bad_request" }, 400);
  }
}
