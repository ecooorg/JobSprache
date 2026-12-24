import { describe, expect, it } from "vitest";
import { kind, logPath, redact, render } from "../scripts/log-archive-lib.mjs";

const run = {
  id: 7,
  run_attempt: 2,
  path: ".github/workflows/ci.yml",
  created_at: "2026-12-24T10:00:00Z",
  conclusion: "failure",
};
const jobs = [{ name: "app", conclusion: "failure", log: "2026-12-24T10:00:01.1Z plain line\n2026-12-24T10:00:02Z 3 tests failed" }];

describe("workflow log archive", () => {
  it("keeps failures in full, successes as a summary, cancellations as a header", () => {
    expect([kind("failure"), kind("success"), kind("cancelled")]).toEqual(["log", "summary", "header"]);
    expect(render(run, jobs)).toContain("plain line\n3 tests failed");
    const summary = render({ ...run, conclusion: "success" }, jobs);
    expect(summary).toContain("3 tests failed");
    expect(summary).not.toContain("plain line");
  });

  it("files one run attempt per path", () => {
    expect(logPath(run)).toBe("workflow-logs/ci/2026-12-24/7-a2-failure.log.gz");
  });

  it("removes anything that looks like a credential", () => {
    expect(redact(`key=AIza${"x".repeat(35)} token ghp_${"y".repeat(36)}`)).toBe("key=[redacted] token [redacted]");
  });
});
