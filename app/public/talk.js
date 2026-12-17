import { sendLog } from "./log.js";
import { createMockTransport } from "./mock-transport.js";
import { createSession } from "./session.js";
import { createVad } from "./vad.js";

const $ = (id) => document.getElementById(id);
const failures = Number(new URLSearchParams(location.search).get("fail") ?? 0);
let session = null;
let microphone = null;

function addMessage(who, text) {
  const item = document.createElement("li");
  item.textContent = `${who === "you" ? "You" : "Coach"}: ${text}`;
  $("log").append(item);
}

function onState(state) {
  $("state").textContent = state;
  const active = !["idle", "ended", "error"].includes(state);
  $("start").disabled = active;
  $("scenario").disabled = active;
  $("stop").disabled = !active;
  $("send").disabled = state !== "listening";
  $("mic").disabled = !active;
  if (!active) stopMicrophone();
}

function stopMicrophone() {
  if (!microphone) return;
  clearInterval(microphone.timer);
  for (const track of microphone.stream.getTracks()) track.stop();
  microphone.context.close();
  microphone = null;
  $("mic").textContent = "Use microphone";
}

// The level is analysed in the browser only, to find the end of a sentence.
async function startMicrophone() {
  const current = session;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
    if (current !== session || ["ended", "error"].includes(current.state)) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const vad = createVad();
    const timer = setInterval(() => {
      if (session.state !== "listening") return vad.reset();
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      const event = vad.push(level, performance.now());
      if (event?.type === "end") session.say(`(spoken, ${(event.durationMs / 1000).toFixed(1)} s)`);
    }, 50);
    microphone = { stream, context, timer };
    $("mic").textContent = "Stop microphone";
  } catch (error) {
    sendLog("warn", "talk.mic", error.name);
    $("state").textContent = `microphone unavailable: ${error.name}`;
  }
}

async function loadScenarios() {
  try {
    const response = await fetch("/api/scenarios");
    const scenarios = await response.json();
    for (const scenario of scenarios) $("scenario").append(new Option(scenario.id, scenario.id));
    $("start").disabled = false;
    $("start").addEventListener("click", () => {
      const scenario = scenarios.find((s) => s.id === $("scenario").value);
      $("log").replaceChildren();
      session = createSession({
        transport: createMockTransport(scenario, { failures }),
        onState,
        onMessage: addMessage,
        onEvent: sendLog,
      });
      session.start();
    });
  } catch (error) {
    $("state").textContent = "scenarios unavailable";
    sendLog("error", "talk.scenarios", error);
  }
}

$("stop").addEventListener("click", () => session?.stop());
$("mic").addEventListener("click", () => (microphone ? stopMicrophone() : startMicrophone()));
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = $("text").value;
  $("text").value = "";
  await session?.say(text);
});
window.addEventListener("pagehide", () => session?.stop());
loadScenarios();
