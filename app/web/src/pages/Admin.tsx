import { type FormEvent, useState } from "react";
import { API, api, sendLog } from "../api.ts";
import { useStore } from "../store.ts";

export function Admin() {
  const { code, health } = useStore();
  const [codes, setCodes] = useState<{ learner: number; code: string }[]>([]);
  const [status, setStatus] = useState("");
  const [mic, setMic] = useState("");

  async function show(event: FormEvent) {
    event.preventDefault();
    try {
      setCodes(await api("/api/learners", code));
      setStatus("");
    } catch (error) {
      setCodes([]);
      setStatus(health?.mode === "live" ? (error as Error).message : "Access codes exist in live mode only.");
    }
  }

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
      <section className="card">
        <h2>Access codes</h2>
        <p className="muted">For the Owner. Each learner gets a code for a separate learning profile.</p>
        <form onSubmit={show}>
          <button type="submit">Show codes</button>
        </form>
        <p aria-live="polite">{status}</p>
        <ul id="codes">
          {codes.map((c) => (
            <li key={c.learner}>
              Learner {c.learner}: <code>{c.code}</code>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
