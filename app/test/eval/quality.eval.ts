// Live check of the analysis prompt and models. Run by CI before a deployment, never by `npm test`.
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import cases from "../../data/eval.json";
import scenarios from "../../data/scenarios.json";
import { analyse, type Mistake } from "../../src/analysis";
import { cascade, type Turn } from "../../src/gemini";
import { keyName, GEMINI_KEY_SLOTS, withGeminiKeyFallback } from "../../src/learners";
import { score } from "./score";

const MIN_KEY_CYCLE_MS = 10_000; // two model calls per case; keep each shared key near 12 requests/minute

it("finds seeded errors without inventing new ones", async () => {
  const keys = Array.from({ length: GEMINI_KEY_SLOTS }, (_, slot) => ({ slot: `key_${slot}`, key: process.env[keyName(slot)] ?? "" }))
    .filter((entry) => entry.key);
  const models = cascade(process.env.MODELS);
  expect(keys.length && models.length).toBeTruthy();
  const pauseMs = Math.max(1000, Math.ceil(MIN_KEY_CYCLE_MS / keys.length));
  let cursor = 0;
  const results: (Mistake[] | null)[] = [];
  for (const c of cases) {
    const scenario = scenarios.find((s) => s.id === c.scenario) ?? scenarios[0];
    const history: Turn[] = [
      { role: "model", text: scenario.opening },
      { role: "user", text: c.text },
    ];
    try {
      const start = cursor++ % keys.length;
      const rotated = [...keys.slice(start), ...keys.slice(0, start)];
      const result = await withGeminiKeyFallback(rotated, (key) => analyse(key, models, scenario, history));
      results.push(result.value.mistakes);
    } catch (error) {
      console.log(`unanswered: ${(error as Error).message}`);
      results.push(null);
    }
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
  const report = score(cases, results);
  console.log(report.problems.join("\n"));
  console.log(
    `::notice title=Quality::detected ${Math.round(report.detected * 100)}%, false alarms ${Math.round(report.falseAlarms * 100)}%, unanswered ${Math.round(report.unanswered * 100)}%: ${report.verdict}`,
  );
  // CI remembers a pass for exactly these prompts, models and sentences.
  if (report.verdict === "pass") writeFileSync(".quality-ok", report.verdict);
  expect(report.verdict).not.toBe("fail");
}, 2_400_000);
