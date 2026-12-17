import { bindCode, codeHeader } from "./code.js";

const $ = (id) => document.getElementById(id);
let ws = null;
let audioContext = null;
let stream = null;
let processor = null;
let source = null;
let mutedGain = null;
let sessionId = null;
let scenarioId = null;
let scenarioOpening = "";
let activeScenarioId = null;
let activeSlot = null;
let resumeHandle = null;
let passphrase = "";
let history = [];
let currentInput = "";
let currentOutput = "";
let nextAudioAt = 0;
const audioSources = new Set();
let stopping = false;

function addLine(text) {
  const item = document.createElement("li");
  item.textContent = text;
  $("log").append(item);
}

function base64Url(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function downsample(input, inputRate, outputRate = 16000) {
  if (inputRate === outputRate) return input;
  const ratio = inputRate / outputRate;
  const length = Math.floor(input.length / ratio);
  const output = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const position = i * ratio;
    const left = Math.floor(position);
    const right = Math.min(left + 1, input.length - 1);
    const fraction = position - left;
    output[i] = input[left] * (1 - fraction) + input[right] * fraction;
  }
  return output;
}

function pcm16(samples) {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return bytes;
}

function flushTranscript() {
  if (currentInput.trim() && currentInput.trim() !== "Start the workplace practice conversation now.") {
    history.push({ role: "user", text: currentInput.trim().slice(0, 1000) });
    addLine("You: " + currentInput.trim());
  }
  if (currentOutput.trim()) {
    history.push({ role: "model", text: currentOutput.trim().slice(0, 1000) });
    addLine("Coach: " + currentOutput.trim());
  }
  currentInput = "";
  currentOutput = "";
  history = history.slice(-60);
}

function playPcm(data, mimeType) {
  if (!audioContext || !data) return;
  const rate = Number(/rate=(\d+)/i.exec(mimeType ?? "")?.[1] ?? 24000);
  const bytes = decodeBase64(data);
  const length = Math.floor(bytes.length / 2);
  if (!length) return;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  const buffer = audioContext.createBuffer(1, length, rate);
  buffer.copyToChannel(samples, 0);
  const player = audioContext.createBufferSource();
  player.buffer = buffer;
  player.connect(audioContext.destination);
  const startAt = Math.max(nextAudioAt, audioContext.currentTime + 0.02);
  player.start(startAt);
  nextAudioAt = startAt + buffer.duration;
  audioSources.add(player);
  player.addEventListener("ended", () => audioSources.delete(player), { once: true });
}

function stopPlayback() {
  for (const player of audioSources) {
    try { player.stop(); } catch { /* already stopped */ }
  }
  audioSources.clear();
  if (audioContext) nextAudioAt = audioContext.currentTime;
}

function onMessage(event) {
  if (typeof event.data !== "string") return;
  let message;
  try { message = JSON.parse(event.data); } catch { return; }
  if (message.jobsprache?.slot) activeSlot = message.jobsprache.slot;
  if (message.sessionResumptionUpdate?.newHandle) resumeHandle = message.sessionResumptionUpdate.newHandle;
  if (message.setupComplete) {
    $("state").textContent = "connected";
    $("mic").disabled = false;
    $("stop").disabled = false;
    return;
  }
  if (message.error) {
    $("state").textContent = "provider error";
    addLine("The voice provider returned an error. Switch to turn-by-turn Practice if needed.");
    return;
  }
  if (message.sessionResumptionUpdate?.resumable) {
    $("state").textContent = "connected (resume checkpoint received)";
  }
  const content = message.serverContent;
  if (!content) return;
  if (content.inputTranscription?.text) currentInput += content.inputTranscription.text;
  if (content.outputTranscription?.text) currentOutput += content.outputTranscription.text;
  if (content.modelTurn?.parts) {
    for (const part of content.modelTurn.parts) {
      const audio = part.inlineData ?? part.inline_data;
      if (audio?.data && String(audio.mimeType ?? audio.mime_type).startsWith("audio/pcm")) {
        playPcm(audio.data, audio.mimeType ?? audio.mime_type);
      }
    }
  }
  if (content.interrupted) stopPlayback();
  if (content.turnComplete) flushTranscript();
}

async function startMicrophone() {
  if (!ws || ws.readyState !== WebSocket.OPEN || !audioContext) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const track = stream.getAudioTracks()[0];
    if (track?.readyState !== "live") throw new Error("microphone_not_live");
    source = audioContext.createMediaStreamSource(stream);
    processor = audioContext.createScriptProcessor(2048, 1, 1);
    mutedGain = audioContext.createGain();
    mutedGain.gain.value = 0;
    processor.onaudioprocess = (event) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const samples = downsample(event.inputBuffer.getChannelData(0), audioContext.sampleRate);
      const data = encodeBase64(pcm16(samples));
      ws.send(JSON.stringify({
        realtimeInput: {
          audio: { mimeType: "audio/pcm;rate=16000", data },
        },
      }));
    };
    source.connect(processor);
    processor.connect(mutedGain);
    mutedGain.connect(audioContext.destination);
    $("mic").textContent = "Stop microphone";
    $("state").textContent = "listening";
  } catch (error) {
    $("state").textContent = "microphone unavailable";
    addLine("Microphone error: " + (error instanceof Error ? error.message : "unknown"));
  }
}

function stopMicrophone() {
  if (processor) {
    processor.onaudioprocess = null;
    processor.disconnect();
    processor = null;
  }
  source?.disconnect();
  source = null;
  mutedGain?.disconnect();
  mutedGain = null;
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  $("mic").textContent = "Use microphone";
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
  }
}

async function analyseConversation() {
  flushTranscript();
  if (!history.some((turn) => turn.role === "user")) return;
  $("feedback").hidden = false;
  $("summary").textContent = "Checking your German …";
  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { ...codeHeader($("passphrase")), "content-type": "application/json" },
      body: JSON.stringify({ sessionId, scenarioId, history }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "analysis_failed");
    $("summary").textContent = result.summary;
    $("mistakes").replaceChildren(...result.mistakes.map((mistake) => {
      const item = document.createElement("li");
      item.textContent = mistake.said + " → " + mistake.better + ". " + mistake.why;
      return item;
    }));
    $("terms").textContent = "Terms used: " + (result.used.join(", ") || "none") + ". Not yet: " + (result.missed.join(", ") || "none") + ".";
  } catch (error) {
    $("summary").textContent = "Feedback unavailable: " + (error instanceof Error ? error.message : "unknown");
  }
}

async function stopSession() {
  stopping = true;
  stopMicrophone();
  if (ws && ws.readyState < WebSocket.CLOSING) ws.close(1000, "learner_stopped");
  ws = null;
  resumeHandle = null;
  activeSlot = null;
  activeScenarioId = null;
  $("scenario").disabled = false;
  $("passphrase").disabled = false;
  $("start").disabled = false;
  $("stop").disabled = true;
  $("mic").disabled = true;
  $("state").textContent = "analysing";
  await analyseConversation();
  $("state").textContent = "stopped";
  await audioContext?.close().catch(() => {});
  audioContext = null;
  stopping = false;
}

async function connect() {
  passphrase = $("passphrase").value;
  scenarioId = $("scenario").value;
  if (!passphrase || !scenarioId) return;
  const canResume = Boolean(resumeHandle && activeSlot && sessionId && activeScenarioId === scenarioId);
  if (!canResume) {
    $("log").replaceChildren();
    $("feedback").hidden = true;
    $("mistakes").replaceChildren();
    $("terms").textContent = "";
    currentInput = "";
    currentOutput = "";
  }
  const selected = $("scenario").selectedOptions[0]?.textContent ?? scenarioId;
  addLine((canResume ? "Resuming " : "Starting ") + selected);
  if (!canResume) {
    history = scenarioOpening ? [{ role: "model", text: scenarioOpening }] : [];
    sessionId = crypto.randomUUID();
    resumeHandle = null;
    activeSlot = null;
    activeScenarioId = scenarioId;
  }
  $("state").textContent = canResume ? "reconnecting" : "connecting";
  $("start").disabled = true;
  $("scenario").disabled = true;
  $("passphrase").disabled = true;
  try {
    if (!audioContext || audioContext.state === "closed") audioContext = new AudioContext({ sampleRate: 16000 });
    await audioContext.resume();
    const ticketResponse = await fetch("/api/live-ticket", {
      method: "POST",
      headers: codeHeader($("passphrase")),
    });
    const ticketBody = await ticketResponse.json();
    if (!ticketResponse.ok) throw new Error(ticketBody.error ?? "ticket_failed");
    const scheme = location.protocol === "https:" ? "wss:" : "ws:";
    const url = scheme + "//" + location.host + "/api/live?scenario=" + encodeURIComponent(scenarioId);
    const protocols = ["jobsprache.v1", "ticket." + ticketBody.ticket];
    if (canResume) protocols.push("resume." + base64Url(resumeHandle), "slot." + activeSlot);
    ws = new WebSocket(url, protocols);
    ws.addEventListener("message", onMessage);
    ws.addEventListener("open", () => { $("state").textContent = "setting up"; });
    ws.addEventListener("error", () => { $("state").textContent = "connection error"; });
    ws.addEventListener("close", () => {
      if (!stopping) {
        stopMicrophone();
        $("state").textContent = "disconnected — reconnect or use turn-by-turn Practice";
        $("start").disabled = false;
        $("scenario").disabled = Boolean(resumeHandle);
        $("passphrase").disabled = Boolean(resumeHandle);
        $("stop").disabled = true;
        $("mic").disabled = true;
      }
    });
  } catch (error) {
    $("state").textContent = "connection failed";
    $("start").disabled = false;
    addLine(error instanceof Error ? error.message : "unknown error");
  }
}

async function init() {
  bindCode($("passphrase"));
  try {
    const health = await (await fetch("/api/health")).json();
    if (!health.features?.streamingVoice) {
      $("about").textContent = "Streaming voice is disabled by the server feature flag. Turn-by-turn Practice remains available.";
      return;
    }
    $("about").textContent = "Experimental full-duplex speech-to-speech. Audio is streamed to Gemini Live and is not stored by this app; transcribed turns are sent for feedback when you stop.";
    const scenarios = await (await fetch("/api/scenarios")).json();
    for (const scenario of [...scenarios].sort((a, b) => a.module - b.module)) {
      $("scenario").append(new Option(`${scenario.module}. ${scenario.title}`, scenario.id));
    }
    $("start").disabled = false;
    $("start").addEventListener("click", () => {
      scenarioOpening = scenarios.find((scenario) => scenario.id === $("scenario").value)?.opening ?? "";
      connect();
    });
    $("stop").addEventListener("click", stopSession);
    $("mic").addEventListener("click", () => stream ? stopMicrophone() : startMicrophone());
  } catch {
    $("about").textContent = "Unable to check streaming voice status.";
  }
}

window.addEventListener("pagehide", () => {
  stopMicrophone();
  if (ws?.readyState === WebSocket.OPEN) ws.close(1000, "page_hidden");
});
init();
