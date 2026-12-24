import { useEffect, useState } from "react";
import { api, type Progress, sendLog } from "../api.ts";
import { useStore } from "../store.ts";

export function Today() {
  const { scenarios, code, ready } = useStore();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    api<Progress>("/api/progress", code).then(
      (p) => {
        setProgress(p);
        setError("");
      },
      (e: Error) => {
        setError(e.message);
        sendLog("warn", "today.error", e.message);
      },
    );
  }, [ready, code]);

  const scenario = scenarios.find((s) => s.id === progress?.next) ?? scenarios[0];
  const due = progress?.topics.reduce((sum, t) => sum + t.due, 0) ?? 0;
  const mistakes = progress?.topics.find((t) => t.topic === "my-mistakes")?.total ?? 0;

  return (
    <>
      <header>
        <h1>Grüezi!</h1>
        <p className="muted">Your next step, ready to start.</p>
      </header>
      {error && <p className="bad">{error}</p>}
      {scenario && (
        <section className="card hero">
          <div>
            <div className="eyebrow">Module {scenario.module}</div>
            <h2>{scenario.title}</h2>
            <p className="muted">{scenario.goals.join(" · ")}</p>
          </div>
          <a className="button primary" href={`#/practice?scenario=${scenario.id}`}>
            Start talking
          </a>
        </section>
      )}
      {progress && (
        <div className="grid">
          <section className="card">
            <h3>Review cards</h3>
            <div className="number">{due}</div>
            <p className="muted">due now</p>
            <a className="button" href="#/lessons">
              Review
            </a>
          </section>
          <section className="card">
            <h3>My mistakes</h3>
            <div className="number">{mistakes}</div>
            <p className="muted">from your conversations</p>
            <a className="button" href="#/lessons?topic=my-mistakes">
              Practise them
            </a>
          </section>
          <section className="card">
            <h3>Modules practised</h3>
            <div className="number">
              {progress.practised} / {scenarios.length}
            </div>
            <progress aria-label="Modules practised" value={progress.practised} max={scenarios.length || 1} />
          </section>
        </div>
      )}
    </>
  );
}
