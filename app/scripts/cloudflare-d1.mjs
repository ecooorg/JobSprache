// The few D1 REST calls the backup needs. Env: CLOUDFLARE_API_TOKEN. Account and database come from wrangler.toml.
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
const setting = (name) => new RegExp(`^${name} = "([^"]+)"`, "m").exec(config)?.[1];
export const DATABASE_ID = setting("database_id");

async function call(path, method, body) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error("CLOUDFLARE_API_TOKEN is not set");
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${setting("account_id")}/d1/database${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data?.success) return data.result;
  // Error texts can quote a piece of a statement; quoted parts are cut before they reach the log.
  const reason = (data?.errors ?? []).map((e) => `${e.code} ${String(e.message).replace(/"[^"]*"|'[^']*'/g, "…")}`).join("; ");
  throw new Error(`D1 ${method} failed: ${response.status} ${reason}`);
}

export const query = (id) => async (sql) => (await call(`/${id}/query`, "POST", { sql })).at(-1)?.results ?? [];
export const createDatabase = async (name) => (await call("", "POST", { name })).uuid;
export const deleteDatabase = (id) => call(`/${id}`, "DELETE");
