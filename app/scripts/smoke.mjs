// Usage: node scripts/smoke.mjs <base-url> [expected-commit]. Exits 1 if the deployment is unhealthy.
import { readFileSync } from "node:fs";

const [base, commit] = process.argv.slice(2);
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

async function check() {
  const get = (path) => fetch(new URL(path, base), { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  const health = await (await get("/api/health")).json();
  if (!health.ok) throw new Error(`unhealthy: ${JSON.stringify(health)}`);
  if (commit && (health.commit !== commit || health.version !== version)) {
    throw new Error(`expected ${version}/${commit}, got ${health.version}/${health.commit}`);
  }
  for (const path of ["/", "/diag.html", "/diag.js", "/learners.html", "/learners.js", "/stream.html", "/stream.js", "/code.js", "/log.js", "/style.css", "/manifest.webmanifest", "/sw.js", "/icon-192.png", "/api/scenarios"]) {
    const res = await get(path);
    if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  }
  // The app's scripts and styles carry content hashes, so they are read from the page.
  const page = await (await get("/")).text();
  for (const [, path] of page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!(await get(path)).ok) throw new Error(`${path} is missing`);
  }
}

for (let attempt = 1; ; attempt++) {
  try {
    await check();
    console.log("Smoke check passed");
    break;
  } catch (error) {
    console.log(`Attempt ${attempt}: ${error.message}`);
    if (attempt === 10) process.exit(1);
    await new Promise((resolve) => setTimeout(resolve, 6000));
  }
}
