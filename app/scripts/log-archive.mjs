// Usage: node app/scripts/log-archive.mjs <data-repo>/logs
// Needs GITHUB_TOKEN with actions: read and GITHUB_REPOSITORY. Files already archived are skipped.
// The calling repository is public: print counts only.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { kind, logPath, render } from "./log-archive-lib.mjs";

const [root] = process.argv.slice(2);
const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env;
if (!root || !token || !repo) throw new Error("usage: log-archive.mjs <dir>, with GITHUB_TOKEN and GITHUB_REPOSITORY");

async function api(path) {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}`);
  return response;
}

const counts = { archived: 0, present: 0 };
// GitHub keeps logs for 90 days; the 500 newest runs are far more than one day of this repository.
for (let page = 1; page <= 5; page++) {
  const { workflow_runs: runs } = await (await api(`actions/runs?status=completed&per_page=100&page=${page}`)).json();
  for (const run of runs) {
    const file = join(root, logPath(run));
    if (existsSync(file)) {
      counts.present++;
      continue;
    }
    const listed = await api(`actions/runs/${run.id}/attempts/${run.run_attempt}/jobs?per_page=100`);
    const jobs = listed ? (await listed.json()).jobs : [];
    if (kind(run.conclusion) !== "header") {
      for (const job of jobs) {
        if (job.conclusion === "skipped") continue;
        job.log = await (await api(`actions/jobs/${job.id}/logs`))?.text();
      }
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, gzipSync(render(run, jobs), { level: 9 }));
    counts.archived++;
  }
  if (runs.length < 100) break;
}
console.log(`Workflow logs: ${counts.archived} archived, ${counts.present} already kept.`);
