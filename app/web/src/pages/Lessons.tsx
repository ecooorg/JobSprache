import { useEffect, useRef, useState } from "react";
import { api, type Progress, sendLog, speak, topicName } from "../api.ts";
import { useStore } from "../store.ts";

interface Item {
  item: string;
  en: string;
  de: string | null;
  dialect: string | null;
}

export function Lessons() {
  const { scenarios, code, ready } = useStore();
  const [topic, setTopic] = useState(() => new URLSearchParams(location.hash.split("?")[1] ?? "").get("topic") ?? "all");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [queue, setQueue] = useState<Item[]>([]);
  const [shown, setShown] = useState(false);
  const [status, setStatus] = useState("");
  const saving = useRef(false);
  const pending = useRef(""); // kept until saved, so that a retry cannot count twice
  const card = queue[0];

  const fail = (error: Error) => {
    setStatus(error.message);
    sendLog("warn", "study.error", error.message);
  };
  const load = async () => setProgress(await api<Progress>("/api/progress", code));

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when the learner changes
  useEffect(() => {
    if (ready) load().catch(fail);
  }, [ready, code]);

  function next(rest: Item[]) {
    pending.current = "";
    setQueue(rest);
    setShown(false);
    if (rest.length) setStatus(`${rest.length} to go`);
    else {
      setStatus("Nothing left for now.");
      load().catch(fail);
    }
  }

  async function begin() {
    try {
      await load();
      next((await api<{ cards: Item[] }>(`/api/lesson?topic=${encodeURIComponent(topic)}`, code)).cards);
    } catch (error) {
      fail(error as Error);
    }
  }

  async function rate(rating: number) {
    if (saving.current || !card) return;
    saving.current = true;
    try {
      pending.current ||= crypto.randomUUID();
      await api("/api/review", code, { id: pending.current, item: card.item, rating });
      pending.current = "";
      // A forgotten word comes back in the same lesson.
      next(rating === 1 ? [...queue.slice(1), card] : queue.slice(1));
    } catch (error) {
      fail(error as Error);
    } finally {
      saving.current = false;
    }
  }

  const topics = progress?.topics.map((t) => t.topic) ?? [];

  return (
    <>
      <h1>Lessons</h1>
      <div className="row">
        <label className="field grow">
          <span>Topic</span>
          <select id="topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="all">All topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {topicName(t, scenarios)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="primary" onClick={begin} disabled={!ready}>
          Start lesson
        </button>
      </div>
      <p id="lesson-status" aria-live="polite">
        {status}
      </p>
      {card && (
        <section className="card flash">
          <p className="prompt">{card.en}</p>
          {shown ? (
            <>
              <p className="prompt answer" lang="de-CH" translate="no">
                {card.de}
              </p>
              {card.dialect && <p className="muted">
                  Chur: <span translate="no">{card.dialect}</span>
                </p>}
              <div className="row">
                <button type="button" onClick={() => speak(card.de ?? card.dialect ?? "")}>
                  Listen
                </button>
                <button type="button" onClick={() => speak(card.de ?? card.dialect ?? "", 0.7)}>
                  Slower
                </button>
              </div>
              <div className="row ratings">
                {["Again", "Hard", "Good", "Easy"].map((label, i) => (
                  <button key={label} type="button" onClick={() => rate(i + 1)}>
                    {label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button type="button" className="primary" onClick={() => setShown(true)}>
              Show answer
            </button>
          )}
        </section>
      )}
    </>
  );
}
