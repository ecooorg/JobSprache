import { type FormEvent, useEffect, useRef, useState } from "react";
import { API, api, apiFetch, type Progress, sendLog, speak } from "../api.ts";
import { createLiveTransport, type LiveTransport } from "../lib/live-transport.ts";
import { createMockTransport } from "../lib/mock-transport.ts";
import { createSession, type State } from "../lib/session.ts";
import { useStore, useStored } from "../store.ts";
import { containsForm } from "../../../src/lexicon.ts";
import { useMicrophone } from "./microphone.ts";

interface Message {
  who: "you" | "coach";
  text: string;
  translation?: string;
}

interface Feedback {
  summary: string;
  retry?: () => void;
  mistakes?: { said: string; better: string; why: string }[];
  used?: string[];
  missed?: string[];
}

const ACTIVE = (state: string) => !["idle", "ended", "error"].includes(state);
const hashParam = (name: string) => new URLSearchParams(location.hash.split("?")[1] ?? "").get(name);

export function Practice() {
  const { health, scenarios, code, ready } = useStore();
  const live = health?.mode === "live";
  const [scenarioId, setScenarioId] = useState(() => hashParam("scenario") ?? "");
  const [state, setState] = useState<State>("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const [aloud, setAloud] = useStored("jobsprache.aloud", "yes");
  const [handsFree, setHandsFree] = useStored("jobsprache.handsfree", "");
  const [translate, setTranslate] = useStored("jobsprache.translate", "yes");
  const session = useRef<ReturnType<typeof createSession> | null>(null);
  const run = useRef(0);
  const turnStarted = useRef(0);
  const log = useRef<HTMLUListElement>(null);
  const settings = useRef({ aloud, live });
  settings.current = { aloud, live };
  const translated = useRef(new WeakSet<Message>());
  const microphone = useMicrophone(session, live);
  const useHandsFree = handsFree ? handsFree === "yes" : live;

  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
  const active = ACTIVE(state);
  const said = messages.filter((m) => m.who === "you").map((m) => m.text);

  // Without a choice in the address, the server suggests the next scenario.
  useEffect(() => {
    if (scenarioId || !ready || !live) return;
    api<Progress>("/api/progress", code).then(
      (p) => setScenarioId((current) => current || p.next),
      () => {},
    );
  }, [scenarioId, ready, live, code]);

  useEffect(
    () => () => {
      run.current++;
      window.speechSynthesis?.cancel();
      session.current?.stop();
    },
    [],
  );

  // The newest line stays in view, so hands-free practice needs no scrolling.
  useEffect(() => {
    if (messages.length > 1) log.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  // Translations are fetched after the reply is shown, so they never delay the voice.
  useEffect(() => {
    if (!live || translate !== "yes") return;
    for (const message of messages) {
      if (message.who !== "coach" || message.translation !== undefined || translated.current.has(message)) continue;
      // Asked once per reply, also while the answer is still on its way.
      translated.current.add(message);
      const store = (translation: string) =>
        setMessages((all) => all.map((m) => (m === message ? { ...m, translation } : m)));
      api<{ translation: string }>("/api/translate", code, { text: message.text }).then(
        (r) => store(r.translation),
        (e: Error) => sendLog("warn", "talk.translate", e.message),
      );
    }
  }, [messages, translate, live, code]);

  async function analyse(transport: LiveTransport, sessionId: string, id: number) {
    if (!transport.history().some((t) => t.role === "user")) return;
    setFeedback({ summary: "Checking your German …" });
    try {
      const result = (await transport.analyze(sessionId, { signal: AbortSignal.timeout(60_000) })) as Feedback;
      if (run.current === id) setFeedback(result);
    } catch (error) {
      if (run.current !== id) return;
      setFeedback({
        summary: `Feedback unavailable: ${(error as Error).message}`,
        retry: () => analyse(transport, sessionId, id),
      });
      sendLog("warn", "talk.analysis", (error as Error).message);
    }
  }

  function start() {
    if (!scenario) return;
    const id = ++run.current;
    setMessages([]);
    setFeedback(null);
    setNotice("");
    window.speechSynthesis?.cancel();
    const failures = Number(new URLSearchParams(location.search).get("fail") ?? 0);
    const transport = live
      ? createLiveTransport({ ...scenario }, code, (url: string, init: RequestInit) => apiFetch(url, init))
      : createMockTransport(scenario, { failures });
    const sessionId = crypto.randomUUID();
    session.current = createSession({
      transport,
      timeoutMs: live ? 20_000 : undefined,
      onState: (next: State) => {
        setState(next);
        if (!ACTIVE(next)) {
          microphone.stop();
          if (live) analyse(transport as LiveTransport, sessionId, id);
        }
      },
      onMessage: (who: Message["who"], message: string) => {
        setMessages((all) => [...all, { who, text: message }]);
        if (who === "coach" && settings.current.live && settings.current.aloud === "yes") {
          speak(message, 1, () => sendLog("info", "talk.first_audio", "speech_synthesis", performance.now() - turnStarted.current));
        }
      },
      onEvent: (level: string, kind: string, message: string, ms?: number) => {
        if (kind === "talk.turn.start") {
          turnStarted.current = performance.now();
          return;
        }
        if (kind === "talk.connect" || kind === "talk.failed") setNotice(`Stopped: ${message}`);
        if (kind === "talk.turn.failed") setNotice("No reply this time. Please say or type it again.");
        if (kind === "talk.reply") setNotice("");
        if (kind === "talk.limit") setNotice("The ten-minute limit is reached. Press Start for a new conversation.");
        sendLog(level, kind, message, ms);
      },
    });
    session.current.start();
    if (useHandsFree) microphone.start();
  }

  function stop() {
    window.speechSynthesis?.cancel();
    session.current?.stop();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = text;
    setText("");
    await session.current?.say(value);
  }

  return (
    <div className="practice">
      <div className="talk">
        <header className="row">
          <h1>Practice</h1>
          <label className="field grow">
            <span>Scenario</span>
            <select id="scenario" value={scenario?.id ?? ""} disabled={active} onChange={(e) => setScenarioId(e.target.value)}>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.module}. {s.title}
                </option>
              ))}
            </select>
          </label>
          <button id="start" type="button" className="primary" disabled={active || !ready || !scenario} onClick={start}>
            Start
          </button>
          <button type="button" className="danger" disabled={!active} onClick={stop}>
            Stop
          </button>
        </header>
        <p className="muted small">
          {live
            ? "Speak or type in German. Each answer you speak is sent to Google Gemini as a short recording and is not stored by this app. How Google may use it depends on the plan of the key. Corrected phrases are saved for your lessons."
            : "Simulator: replies are scripted and speech is not recognised yet."}
        </p>
        <div className="row small">
          <label className="check">
            <input type="checkbox" checked={aloud === "yes"} onChange={(e) => setAloud(e.target.checked ? "yes" : "no")} /> Read replies aloud
          </label>
          <label className="check">
            <input type="checkbox" checked={useHandsFree} onChange={(e) => setHandsFree(e.target.checked ? "yes" : "no")} /> Hands-free
          </label>
          {live && (
            <label className="check">
              <input type="checkbox" checked={translate === "yes"} onChange={(e) => setTranslate(e.target.checked ? "yes" : "no")} /> English translation
            </label>
          )}
        </div>
        {notice && <p className="bad">{notice}</p>}
        <ul id="log" aria-live="polite" ref={log}>
          {messages.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the log only grows
            <li key={i} className={m.who}>
              <div className="said">
                <span className="sr-only">{m.who === "you" ? "You" : "Coach"}: </span>
                <span lang="de-CH" translate={m.who === "coach" ? "no" : undefined}>
                  {m.text}
                </span>
              </div>
              {m.who === "coach" && translate === "yes" && m.translation && <div className="muted">{m.translation}</div>}
              {m.who === "coach" && (
                <div className="row">
                  <button type="button" onClick={() => speak(m.text)}>
                    Repeat
                  </button>
                  <button type="button" onClick={() => speak(m.text, 0.7)}>
                    Slower
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {feedback && (
          <section className="card" id="feedback" aria-live="polite">
            <h2>Feedback</h2>
            <p>{feedback.summary}</p>
            {feedback.retry && (
              <button type="button" onClick={feedback.retry}>
                Try again
              </button>
            )}
            <ul id="mistakes">
              {feedback.mistakes?.map((m) => (
                <li key={m.said} className="mistake">
                  <strong lang="de-CH" translate="no">
                    {m.said} → {m.better}
                  </strong>
                  <div>{m.why}</div>
                </li>
              ))}
            </ul>
            {feedback.used && (
              <p className="muted">
                Terms used: {feedback.used.join(", ") || "none"}. Not yet: {feedback.missed?.join(", ") || "none"}.
              </p>
            )}
            <a className="button" href="#/lessons?topic=my-mistakes">
              Practise the mistakes
            </a>
          </section>
        )}
        <div className="controls">
          <div className="micbox">
            <button
              id="mic"
              type="button"
              className={microphone.on ? "mic on" : "mic"}
              disabled={!active}
              aria-label={microphone.on ? "Stop microphone" : "Use microphone"}
              onClick={() => (microphone.on ? microphone.stop() : microphone.start())}
            >
              <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <div className="muted">
              State: <b id="state">{microphone.error || state}</b>
              {microphone.on && state === "listening" ? " — just speak" : ""}
            </div>
          </div>
          <form className="row" onSubmit={submit}>
            <input className="grow" type="text" maxLength={500} autoComplete="off" aria-label="Your answer" placeholder="Or type your answer in German" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="primary" disabled={state !== "listening"}>
              Send
            </button>
          </form>
        </div>
        {health?.features?.streamingVoice && <a href={`${API}/stream.html`}>Experimental streaming voice (beta)</a>}
      </div>
      {scenario && (
        <aside>
          <h2>Your goals</h2>
          <ul className="plain">
            {scenario.goals.map((goal) => (
              <li key={goal} lang="de-CH">
                {goal}
              </li>
            ))}
          </ul>
          <h2>Useful words</h2>
          <ul className="plain words">
            {scenario.terms.map((term) => {
              const used = said.some((line) => containsForm(line, term.replace(/^(der|die|das) /, "")));
              return (
                <li key={term} className={used ? "used" : ""} lang="de-CH" translate="no">
                  {term}
                  {used ? " ✓" : ""}
                </li>
              );
            })}
          </ul>
        </aside>
      )}
    </div>
  );
}
