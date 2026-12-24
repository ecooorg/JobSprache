import { useState } from "react";
import { API, sendLog } from "../api.ts";
import { useStore } from "../store.ts";
import { Learners } from "./Learners.tsx";

export function Admin() {
  const { me, health } = useStore();
  const [mic, setMic] = useState("");

  // Audio only: the stream is closed immediately and nothing is recorded or sent.
  async function testMicrophone() {
    const started = performance.now();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) track.stop();
      setMic("Microphone works");
      sendLog("info", "mic.ok", "granted", performance.now() - started);
    } catch (error) {
      setMic(`Microphone unavailable: ${(error as Error).name}`);
      sendLog("warn", "mic.failed", (error as Error).name);
    }
  }

  return (
    <>
      <h1>Admin</h1>
      <section className="card">
        <h2>Device</h2>
        <button type="button" onClick={testMicrophone}>
          Test microphone
        </button>
        <p id="mic-status" aria-live="polite">
          {mic}
        </p>
        <a href={`${API}/diag.html`}>Diagnostics</a>
      </section>
      {me?.role === "owner" ? (
        <Learners />
      ) : (
        <p className="muted">{health?.mode === "live" ? "Sign in with the Owner passphrase to manage learners." : "Learner accounts exist in live mode only."}</p>
      )}
    </>
  );
}
