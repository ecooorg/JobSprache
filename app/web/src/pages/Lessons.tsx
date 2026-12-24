import { useEffect, useState } from "react";
import { api, type Entry, hashParam, sendLog, speak, topicName } from "../api.ts";
import { Icon } from "../parts/Icon.tsx";
import { LessonList } from "../parts/LessonList.tsx";
import { useProgress } from "../parts/useProgress.ts";
import { useStore } from "../store.ts";

/** The list of lessons, or one lesson with its words and phrases (`?topic=`). */
export function Lessons() {
  const { scenarios, code, ready, ui } = useStore();
  const topic = hashParam("topic");
  const { progress, error } = useProgress("study");
  const [entries, setEntries] = useState<Entry[]>([]);

  useEffect(() => {
    if (!ready || !topic) return;
    api<Entry[]>("/api/dictionary", code).then(
      (all) => setEntries(all.filter((e) => e.topic === topic)),
      (e: Error) => sendLog("warn", "study.error", e.message),
    );
  }, [ready, code, topic]);

  if (!topic) {
    return (
      <>
        <h1>Lessons</h1>
        {error && <p className="bad">{error}</p>}
        {progress && <LessonList progress={progress} />}
      </>
    );
  }

  const state = progress?.topics.find((t) => t.topic === topic);
  return (
    <>
      <a className="back" href={ui.home === "course" ? "#/today" : "#/lessons"}>
        <Icon name="back" /> All lessons
      </a>
      <h1>{topicName(state ?? { topic }, scenarios)}</h1>
      {error && <p className="bad">{error}</p>}
      {progress && (
        <p className="muted">{state ? `${state.started} of ${state.total} started, ${state.learned} learned` : "Nothing here yet."}</p>
      )}
      {state && (
        <div className="start">
          <a className="button primary big" href={`#/study?topic=${topic}`}>
            {state.started ? "Continue lesson" : "Start lesson"}
          </a>
        </div>
      )}
      {[
        ["word", "Words"],
        ["phrase", "Phrases"],
      ].map(([kind, heading]) => {
        const list = entries.filter((e) => e.kind === kind);
        return (
          list.length > 0 && (
            <section key={kind}>
              <h2>
                {heading} ({list.length})
              </h2>
              <ul className="plain contents">
                {list.map((e) => (
                  <li key={e.item}>
                    <Word entry={e} />
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </>
  );
}

export function Word({ entry: e }: { entry: Entry }) {
  return (
    <>
      <div className="word">
        {e.dialect && (
          <strong lang="gsw" translate="no">
            {e.dialect}
          </strong>
        )}
        <span lang="de-CH" translate="no">
          {e.de}
        </span>
        <span className="muted">{e.en}</span>
      </div>
      <button type="button" className="round" aria-label={`Listen to ${e.de}`} onClick={() => speak(e.de ?? "")}>
        <Icon name="sound" />
      </button>
    </>
  );
}
