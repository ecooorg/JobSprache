// GET /api/me: who is signed in. /api/learners: the Owner adds learners and sees their progress.
import { isLive, json, learnerOf, readJson } from "./http";
import { addLearner, learnerExists, MAX_NAME, mistakesOf, overview, resetPassword, setActive } from "./learners";
import { poolSize } from "./pool";
import { progress } from "./study";
import type { Env } from "./worker";

export async function meRoute(request: Request, env: Env): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  if (learner === 0) return json({ role: "owner", name: "Owner" });
  const row = await env.DB?.prepare("SELECT name FROM learners WHERE id = ?1").bind(learner).first<{ name: string }>();
  return json({ role: "learner", name: row?.name ?? "" });
}

export async function learnersRoute(request: Request, env: Env, url: URL): Promise<Response> {
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  const caller = await learnerOf(request, env);
  if (caller instanceof Response) return caller;
  if (caller !== 0) return json({ error: "forbidden" }, 403);
  if (!env.DB) return json({ error: "no_database" }, 503);
  const db = env.DB;

  if (request.method === "GET") {
    const id = url.searchParams.get("id");
    if (id === null) return json({ learners: await overview(db), poolSize: poolSize(env) });
    const learner = Number(id);
    if (!Number.isInteger(learner) || !(await learnerExists(db, learner))) return json({ error: "unknown_learner" }, 404);
    return json({ progress: await progress(db, learner), mistakes: await mistakesOf(db, learner) });
  }

  const body = await readJson(request, url, 1000);
  if (body instanceof Response) return body;
  const { action, id, name } = body as Record<string, unknown>;
  if (action === "add") {
    const clean = typeof name === "string" ? name.trim() : "";
    if (!clean || clean.length > MAX_NAME) return json({ error: "bad_request" }, 400);
    return json(await addLearner(db, clean), 201);
  }
  if (typeof id !== "number" || !Number.isInteger(id) || !(await learnerExists(db, id))) {
    return json({ error: "unknown_learner" }, 404);
  }
  if (action === "reset") return json({ id, password: await resetPassword(db, id) });
  if (action === "enable" || action === "disable") {
    await setActive(db, id, action === "enable");
    return json({ ok: true });
  }
  return json({ error: "bad_request" }, 400);
}
