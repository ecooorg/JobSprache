import { sendLog } from "./log.js";

const status = document.getElementById("status");
const micStatus = document.getElementById("mic-status");

function show(element, ok, text) {
  element.textContent = text;
  element.className = ok ? "ok" : "bad";
}

async function checkHealth() {
  const started = performance.now();
  try {
    const response = await fetch("/api/health");
    const health = await response.json();
    document.getElementById("mode").textContent = health.mode;
    show(status, health.ok, `${health.ok ? "OK" : "Problem"}, version ${health.version}`);
    sendLog(health.ok ? "info" : "error", "page.health", health.checks.database, performance.now() - started);
  } catch (error) {
    show(status, false, "Server is not responding");
    sendLog("error", "page.health", error);
  }
}

// Audio only: the stream is closed immediately and nothing is recorded or sent.
async function testMicrophone() {
  const started = performance.now();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    show(micStatus, true, "Microphone works");
    sendLog("info", "mic.ok", "granted", performance.now() - started);
  } catch (error) {
    show(micStatus, false, `Microphone unavailable: ${error.name}`);
    sendLog("warn", "mic.failed", error.name);
  }
}

document.getElementById("mic-test").addEventListener("click", testMicrophone);
checkHealth();
