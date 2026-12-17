// Post-deploy diagnostic: one minimal request per model, so a bad key or a retired model is seen at once.
import { askGemini, cascade } from "../src/gemini.ts";

const key = process.env.GEMINI_API_KEY ?? "";
const models = cascade(process.env.MODELS);
let failed = models.length === 0;
for (const model of models) {
  try {
    await askGemini(key, [model], { system: "Reply with one short German word.", history: [], input: { text: "Hallo" } });
    console.log(`ok ${model}`);
  } catch (error) {
    failed = true;
    console.log(`::warning title=Gemini check failed::${(error as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
