import "./log.js";

const output = document.getElementById("report");
const copyStatus = document.getElementById("copy-status");

async function load() {
  try {
    const response = await fetch("/api/diag");
    const report = await response.json();
    const browser = { agent: navigator.userAgent, online: navigator.onLine, time: new Date().toISOString() };
    output.textContent = JSON.stringify({ ...report, browser }, null, 2);
  } catch (error) {
    output.textContent = `Report unavailable: ${error}`;
  }
}

document.getElementById("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    copyStatus.textContent = "Copied";
  } catch {
    copyStatus.textContent = "Copy failed: select the text and copy it manually";
  }
});

load();
