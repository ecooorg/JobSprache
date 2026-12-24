import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { sendLog } from "./api.ts";
import "./styles.css";

window.addEventListener("error", (e) => sendLog("error", "js.error", `${e.message} @ ${e.filename}:${e.lineno}`));
window.addEventListener("unhandledrejection", (e) => sendLog("error", "js.rejection", e.reason));
navigator.serviceWorker
  ?.register(`${import.meta.env.BASE_URL}sw.js`)
  .catch((e) => sendLog("warn", "sw.register", e.name));

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
