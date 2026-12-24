// Responses, the live-mode switch and caller identification shared by all routes.
import { MIN_PASSPHRASE, sameSecret } from "./access";
import { sameOrAllowed } from "./cors";
import { reserveAttempt } from "./attempts";
import { keyNames } from "./keys";
import { learnerByPassword } from "./learners";
import type { Env } from "./worker";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

// Live mode requires any one shared Gemini key and the app passphrase; no key slot is privileged.
export function isLive(env: Env): boolean {
  const hasKey = keyNames.some((name) => Boolean(env[name as keyof Env]));
  return hasKey && (env.APP_PASSPHRASE?.length ?? 0) >= MIN_PASSPHRASE;
}

// The secret sent in a header, after the per-address rate limit. An error response when limited.
export async function givenSecret(request: Request, env: Env, header: string): Promise<string | Response> {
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

// Which learner is calling: 0 for the Owner (app passphrase), otherwise the id of an active learner.
export async function learnerOf(request: Request, env: Env): Promise<number | Response> {
  const given = await givenSecret(request, env, "x-passphrase");
  if (given instanceof Response) return given;
  const attempt = env.DB ? await reserveAttempt(env.DB, request, env.APP_PASSPHRASE as string) : null;
  if (env.DB && !attempt) return json({ error: "slow_down" }, 429);
  let learner: number | null = null;
  if (await sameSecret(given, env.APP_PASSPHRASE as string)) learner = 0;
  else if (given && env.DB) learner = (await learnerByPassword(env.DB, given))?.id ?? null;
  if (learner === null) {
    await attempt?.failed();
    return json({ error: "unauthorized" }, 401);
  }
  await attempt?.succeeded();
  return learner;
}

// Reads at most maxBytes of the body as it streams in and cancels the stream past the limit, so neither a missing nor
// a false Content-Length makes the Worker buffer a large body. Returns the bytes or a 413 response.
export async function readBody(request: Request, maxBytes: number): Promise<Uint8Array | Response> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > maxBytes) {
    return json({ error: "too_large" }, 413);
  }
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return json({ error: "too_large" }, 413);
      }
      chunks.push(value);
    }
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

// Reads a JSON POST body from an allowed origin, or returns the error response.
export async function readJson(request: Request, url: URL, maxBytes: number): Promise<unknown> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const origin = request.headers.get("origin");
  if (!sameOrAllowed(origin, url)) return json({ error: "forbidden" }, 403);
  const bytes = await readBody(request, maxBytes);
  if (bytes instanceof Response) return bytes;
  try {
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return JSON.parse(raw) ?? {};
  } catch {
    return json({ error: "bad_request" }, 400);
  }
}
