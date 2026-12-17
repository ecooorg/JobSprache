// Live check of the analysis prompt and models. Run by CI before a deployment, never by `npm test`.
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import cases from "../../data/eval.json";
import scenarios from "../../data/scenarios.json";
import { analyse, type Mistake } from "../../src/analysis";
import { cascade, type Turn } from "../../src/gemini";
import { keyName, GEMINI_KEY_SLOTS, withGeminiKeyFallback } from "../../src/learners";
import { score } from "./score";

const PAUSE_MS = 4500; // stays under the free tier's requests per minute

it("finds seeded errors without inventing new ones", async () => {
  const keys = Array.from({ length: GEMINI_KEY_SLOTS }, (_, learner) => ({ slot: `key_${learner}`, key: process.env[keyName(learner)] ?? "" }))
    .filter((entry) => entry.key);
  const models = cascade(process.env.MODELS);
  expect(keys.length && models.length).toBeTruthy();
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
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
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
