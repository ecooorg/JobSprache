// Post-deploy diagnostic. One minimal request per model and per key, then one typed and one
// spoken turn through production. Prints key names and status codes, never values.
import { askGemini, cascade } from "../src/gemini.ts";
import { keyName, LEARNERS } from "../src/learners.ts";
import { encodeWav } from "../public/wav.js";

const models = cascade(process.env.MODELS);
const request = { system: "Reply with one short German word.", history: [], input: { text: "Hallo" } };
let failed = false;

function problem(message: string) {
  failed = true;
  console.log(`::warning title=Live check failed::${message}`);
}

const own = process.env.GEMINI_API_KEY ?? "";
for (const model of models) {
  try {
    await askGemini(own, [model], request);
    console.log(`ok model ${model}`);
  } catch (error) {
    // One unavailable model is what the cascade is for.
    console.log(`::notice title=Model unavailable::${(error as Error).message}`);
  }
}

for (let learner = 0; learner < LEARNERS; learner++) {
  const name = keyName(learner);
  const key = process.env[name];
  if (!key) continue;
  try {
    const { model } = await askGemini(key, models, request);
    console.log(`ok ${name} (${model})`);
  } catch (error) {
    problem(`${name}: ${(error as Error).message}`);
  }
}

const { APP_URL, APP_PASSPHRASE } = process.env;
if (APP_URL && APP_PASSPHRASE) {
  const tone = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 6) * 0.2);
  const turns = { typed: { text: "Guten Tag." }, spoken: { audio: Buffer.from(encodeWav(tone)).toString("base64") } };
  for (const [kind, input] of Object.entries(turns)) {
    const started = Date.now();
    const response = await fetch(new URL("/api/turn", APP_URL), {
      method: "POST",
      headers: { "content-type": "application/json", "x-passphrase": encodeURIComponent(APP_PASSPHRASE) },
      body: JSON.stringify({ scenarioId: "safety-stop", history: [], ...input }),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) console.log(`ok ${kind} turn in ${Date.now() - started} ms`);
    else problem(`${kind} turn: ${response.status} ${await response.text()}`);
  }
}
process.exit(failed ? 1 : 0);
