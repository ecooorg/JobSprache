// Keeps GitHub Actions logs in the private data repository (Core C2).
// Failed runs are kept in full, successful runs as a summary, cancelled and skipped runs as a header only.

const SECRETS =
  /AIza[0-9A-Za-z_-]{30,}|ya29\.[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16}|sk_(live|test)_[0-9A-Za-z]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[baprs]-[A-Za-z0-9-]{20,}|eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}/g;
const TIMESTAMP = /^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/;
const NOTABLE = /##\[(warning|error)\]|::(warning|error)|\b(warning|error|failed|passed|skipped)\b|Tests?\b.*\d/i;

export const redact = (text) => text.replace(SECRETS, "[redacted]");

export function kind(conclusion) {
  if (conclusion === "success") return "summary";
  return conclusion === "cancelled" || conclusion === "skipped" ? "header" : "log";
}

export function logPath(run) {
  const workflow = run.path.split("/").pop().replace(/@.*|\.ya?ml$/g, "");
  return `workflow-logs/${workflow}/${run.created_at.slice(0, 10)}/${run.id}-a${run.run_attempt}-${run.conclusion}.${kind(run.conclusion)}.gz`;
}

function body(text, type) {
  const lines = text.split("\n").map((line) => line.replace(TIMESTAMP, "").trimEnd());
  if (type === "log") return lines.join("\n");
  return lines
    .filter((line) => NOTABLE.test(line))
    .slice(0, 30)
    .map((line) => line.slice(0, 240))
    .join("\n");
}

export function render(run, jobs) {
  const head = ["id", "run_attempt", "name", "event", "head_sha", "conclusion", "created_at", "updated_at", "html_url"]
    .map((key) => `${key}: ${run[key]}`)
    .join("\n");
  const parts = jobs.map(
    (job) => `\n===== ${job.name} (${job.conclusion}) =====\n${body(job.log ?? "log not available", kind(run.conclusion))}`,
  );
  return redact(`${head}\n${parts.join("\n")}\n`);
}
