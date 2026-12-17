// Live check of the analysis prompt and models. Run by CI before a deployment, never by `npm test`.
import { expect, it } from "vitest";
import cases from "../../data/eval.json";
import scenarios from "../../data/scenarios.json";
import { analysisBody, type Mistake, parseAnalysis } from "../../src/analysis";
import { askModels, cascade, type Turn } from "../../src/gemini";
import { score } from "./score";

const PAUSE_MS = 4500; // stays under the free tier's requests per minute

it("finds seeded errors without inventing new ones", async () => {
  const key = process.env.GEMINI_API_KEY ?? "";
  const models = cascade(process.env.MODELS);
  expect(key && models.length).toBeTruthy();
  const results: (Mistake[] | null)[] = [];
  for (const c of cases) {
    const scenario = scenarios.find((s) => s.id === c.scenario) ?? scenarios[0];
    const history: Turn[] = [
      { role: "model", text: scenario.opening },
      { role: "user", text: c.text },
    ];
    try {
      const parse = (data: unknown) => parseAnalysis(data, scenario, history);
      results.push((await askModels(key, models, analysisBody(history), parse)).value.mistakes);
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
  expect(report.verdict).not.toBe("fail");
}, 900_000);
