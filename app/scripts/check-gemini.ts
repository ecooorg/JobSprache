// Post-deploy diagnostic. One minimal request per model and per key, then one typed and one
// spoken turn through production. Prints key names and status codes, never values.
import { askGemini, cascade } from "../src/gemini.ts";
import { keyName, GEMINI_KEY_SLOTS } from "../src/learners.ts";
import { encodeWav } from "../web/src/lib/wav.js";
import { median } from "../src/stats.ts";

const models = cascade(process.env.MODELS);
const request = { system: "Reply with one short German word.", history: [], input: { text: "Hallo" } };
let failed = false;

function problem(message: string) {
  failed = true;
  console.log(`::warning title=Live check failed::${message}`);
}

const firstConfiguredKey = Array.from({ length: GEMINI_KEY_SLOTS }, (_, slot) => process.env[keyName(slot)]).find(Boolean) ?? "";
for (const model of models) {
  if (!firstConfiguredKey) break;
  try {
    await askGemini(firstConfiguredKey, [model], request);
    console.log(`ok model ${model}`);
  } catch (error) {
    // One unavailable model is what the cascade is for.
    console.log(`::notice title=Model unavailable::${(error as Error).message}`);
  }
}

for (let slot = 0; slot < GEMINI_KEY_SLOTS; slot++) {
  const name = keyName(slot);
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
  async function turn(kind: string, input: object): Promise<number | null> {
    const started = Date.now();
    const response = await fetch(new URL("/api/turn", APP_URL), {
      method: "POST",
      headers: { "content-type": "application/json", "x-passphrase": encodeURIComponent(APP_PASSPHRASE as string) },
      body: JSON.stringify({ scenarioId: "safety-stop", history: [], ...input }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.text();
    if (!response.ok) {
      problem(`${kind} turn: ${response.status} ${body}`);
      return null;
    }
    const total = Date.now() - started;
    const { model, ms } = JSON.parse(body) as { model: string; ms: number };
    console.log(`ok ${kind} turn in ${total} ms (${model} ${ms} ms)`);
    return total;
  }
  const times: number[] = [];
  for (const text of ["Guten Tag.", "Der Not-Halt ist dort.", "Ich trage eine Schutzbrille.", "Ja.", "Wo ist der Fluchtweg?"]) {
    const ms = await turn("typed", { text });
    if (ms !== null) times.push(ms);
  }
  const spoken = await turn("spoken", { audio: Buffer.from(encodeWav(tone)).toString("base64") });
  if (spoken !== null) times.push(spoken);
  times.sort((a, b) => a - b);
  if (times.length) {
    const medianMs = median(times);
    console.log(`::notice title=Turn latency::median ${medianMs} ms, slowest ${times[times.length - 1]} ms, ${times.length} turns`);
    if (medianMs !== null && medianMs > 5000) problem(`median turn latency ${medianMs} ms`);
  }
}
process.exit(failed ? 1 : 0);
