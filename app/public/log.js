// Shared client-side error and timing reporter. Sends no media or identifiers.
export function sendLog(level, kind, message, valueMs) {
  const body = JSON.stringify({ level, kind, message: String(message).slice(0, 300), value_ms: valueMs });
  return fetch("/api/log", { method: "POST", headers: { "content-type": "application/json" }, body }).catch(
    () => {},
  );
}

window.addEventListener("error", (e) => sendLog("error", "js.error", `${e.message} @ ${e.filename}:${e.lineno}`));
window.addEventListener("unhandledrejection", (e) => sendLog("error", "js.rejection", e.reason));

// Every page loads this module, so the offline shell is registered here.
navigator.serviceWorker?.register("/sw.js").catch((e) => sendLog("warn", "sw.register", e.name));
