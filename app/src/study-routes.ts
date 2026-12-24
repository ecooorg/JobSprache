// HTTP routes for lessons and progress. Without live mode there is one local learner, number 0.
import { isLive, json, learnerOf, readJson } from "./http";
import { forget, items, lesson, progress, review } from "./study";
import type { Env } from "./worker";

export async function studyRoute(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!["/api/lesson", "/api/review", "/api/progress", "/api/forget", "/api/dictionary"].includes(url.pathname)) return null;
  const learner = isLive(env) ? await learnerOf(request, env) : 0;
  if (learner instanceof Response) return learner;
  if (url.pathname === "/api/dictionary") return json(items);
  if (!env.DB) return json({ error: "no_database" }, 503);
  if (url.pathname === "/api/lesson") return json(await lesson(env.DB, learner, url.searchParams.get("topic") ?? "all"));
  if (url.pathname === "/api/progress") return json(await progress(env.DB, learner));

  const body = await readJson(request, url, 1000);
  if (body instanceof Response) return body;
  if (url.pathname === "/api/forget") {
    await forget(env.DB, learner);
    return json({ ok: true });
  }
  const { id, item, rating } = body as Record<string, unknown>;
  if (typeof id !== "string" || !/^[\w-]{8,64}$/.test(id) || typeof item !== "string") {
    return json({ error: "bad_request" }, 400);
  }
  if (typeof rating !== "number" || ![1, 2, 3, 4].includes(rating)) return json({ error: "bad_request" }, 400);
  const result = await review(env.DB, learner, { id, item, rating });
  return result ? json(result) : json({ error: "unknown_item" }, 404);
}
