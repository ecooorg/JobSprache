import { bindCode, codeHeader } from "./code.js";
import { createLiveTransport } from "./live-transport.js";
import { sendLog } from "./log.js";
import { createMockTransport } from "./mock-transport.js";
import { createSession } from "./session.js";
import { createVad } from "./vad.js";
import { toBase64Wav } from "./wav.js";

const $ = (id) => document.getElementById(id);
const failures = Number(new URLSearchParams(location.search).get("fail") ?? 0);
let session = null;
let microphone = null;
let live = false;
let turnStartedAt = 0;
const speaking = () => live && window.speechSynthesis?.speaking;

function speak(text) {
  if (!live || !$("aloud").checked || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-CH";
  utterance.onstart = () => {
    sendLog("info", "talk.first_audio", "speech_synthesis", performance.now() - turnStartedAt);
  };
  speechSynthesis.speak(utterance);
}

function addMessage(who, text) {
  const item = document.createElement("li");
  item.textContent = `${who === "you" ? "You" : "Coach"}: ${text}`;
  $("log").append(item);
  if (who === "coach") speak(text);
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
  microphone.drop();
  for (const track of microphone.stream.getTracks()) track.stop();
  microphone.context.close();
  microphone = null;
  $("mic").textContent = "Use microphone";
}

// The level is analysed in the browser to find the end of a sentence.
// In the simulator nothing leaves the device; in live mode that sentence is sent as one recording.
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
    let recorder = null;
    let since = 0;
    let speechAt = null;
    const drop = () => {
      if (recorder) recorder.ondataavailable = recorder.onstop = null;
      if (recorder?.state === "recording") recorder.stop();
      recorder = null;
      speechAt = null;
      vad.reset();
    };
    const send = () => {
      const chunks = [];
      const finished = recorder;
      recorder = null;
      speechAt = null;
      vad.reset();
      finished.ondataavailable = (e) => chunks.push(e.data);
      finished.onstop = async () => {
        try {
          const audio = await toBase64Wav(new Blob(chunks, { type: finished.mimeType }), context);
          await current.sayAudio(audio);
        } catch (error) {
          sendLog("warn", "talk.recording", error.name);
        }
      };
      finished.stop();
    };
    const timer = setInterval(() => {
      if (current.state !== "listening" || speaking()) return drop();
      const time = performance.now();
      // Restart an idle recording so silence does not pile up.
      if (live && recorder && speechAt === null && time - since > 15_000) drop();
      if (live && !recorder) {
        recorder = new MediaRecorder(stream);
        recorder.start();
        since = time;
      }
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      const event = vad.push(level, time);
      if (event?.type === "start") speechAt = time;
      if (event?.type === "noise") speechAt = null;
      const tooLong = speechAt !== null && time - speechAt > 20_000;
      if (live && recorder && (event?.type === "end" || tooLong)) send();
      else if (!live && event?.type === "end") current.say(`(spoken, ${(event.durationMs / 1000).toFixed(1)} s)`);
    }, 50);
    microphone = { stream, context, timer, drop };
    $("mic").textContent = "Stop microphone";
  } catch (error) {
    sendLog("warn", "talk.mic", error.name);
    $("state").textContent = `microphone unavailable: ${error.name}`;
  }
}

// After a live conversation: ask once for feedback; the server keeps one result per session id.
let feedbackFor = null; // a result that arrives after a new conversation started is not shown
async function showFeedback(transport, sessionId) {
  if (!transport.history().some((t) => t.role === "user")) return;
  feedbackFor = sessionId;
  $("feedback").hidden = false;
  $("summary").textContent = "Checking your German …";
  try {
    const result = await transport.analyze(sessionId);
    if (feedbackFor !== sessionId) return;
    $("summary").textContent = result.summary;
    $("mistakes").replaceChildren(
      ...result.mistakes.map((m) => {
        const item = document.createElement("li");
        item.textContent = `${m.said} → ${m.better}. ${m.why}`;
        return item;
      }),
    );
    $("terms").textContent = `Terms used: ${result.used.join(", ") || "none"}. Not yet: ${result.missed.join(", ") || "none"}.`;
  } catch (error) {
    if (feedbackFor !== sessionId) return;
    $("summary").textContent = `Feedback unavailable: ${error.message}`;
    sendLog("warn", "talk.analysis", error.message);
  }
}

async function preselect() {
  if (!live || !$("passphrase").value) return;
  const response = await fetch("/api/progress", { headers: codeHeader($("passphrase")) });
  if (response.ok) $("scenario").value = (await response.json()).next;
}

async function loadScenarios() {
  try {
    const health = await (await fetch("/api/health")).json();
    live = health.mode === "live";
    $("streaming-link").hidden = !health.features?.streamingVoice;
    $("login").hidden = !live;
    $("about").textContent = live
      ? "Speak or type in German. Each answer you speak is sent to Google Gemini as a short recording and is not stored by this app. On a free key Google may also use it to improve its products. Corrected phrases are saved for your lessons."
      : "Simulator: replies are scripted and speech is not recognised yet.";
    const response = await fetch("/api/scenarios");
    const scenarios = await response.json();
    for (const scenario of [...scenarios].sort((a, b) => a.module - b.module)) $("scenario").append(new Option(`${scenario.module}. ${scenario.title}`, scenario.id));
    $("start").disabled = false;
    preselect().catch(() => {});
    $("start").addEventListener("click", () => {
      const scenario = scenarios.find((s) => s.id === $("scenario").value);
      $("log").replaceChildren();
      $("mistakes").replaceChildren();
      $("terms").textContent = "";
      $("feedback").hidden = true;
      feedbackFor = null;
      window.speechSynthesis?.cancel();
      const transport = live
        ? createLiveTransport(scenario, $("passphrase").value)
        : createMockTransport(scenario, { failures });
      const sessionId = crypto.randomUUID();
      session = createSession({
        transport,
        timeoutMs: live ? 20_000 : undefined,
        onState: (state) => {
          onState(state);
          if (live && (state === "ended" || state === "error")) showFeedback(transport, sessionId);
        },
        onMessage: addMessage,
        onEvent: (level, kind, message, ms) => {
          if (kind === "talk.turn.start") {
            turnStartedAt = performance.now();
            return;
          }
          if (kind === "talk.connect" || kind === "talk.failed") $("about").textContent = `Stopped: ${message}`;
          sendLog(level, kind, message, ms);
        },
      });
      session.start();
    });
  } catch (error) {
    $("state").textContent = "scenarios unavailable";
    sendLog("error", "talk.scenarios", error);
  }
}

$("stop").addEventListener("click", () => {
  window.speechSynthesis?.cancel();
  session?.stop();
});
$("mic").addEventListener("click", () => (microphone ? stopMicrophone() : startMicrophone()));
$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = $("text").value;
  $("text").value = "";
  await session?.say(text);
});
window.addEventListener("pagehide", () => session?.stop());
bindCode($("passphrase"));
$("passphrase").addEventListener("change", () => preselect().catch(() => {}));
loadScenarios();
