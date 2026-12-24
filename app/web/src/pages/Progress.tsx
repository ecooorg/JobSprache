import { useEffect, useState } from "react";
import { api, type Progress, sendLog, topicName } from "../api.ts";
import { useStore } from "../store.ts";

export function ProgressPage() {
  const { scenarios, code, ready } = useStore();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [status, setStatus] = useState("");

  const fail = (error: Error) => {
    setStatus(error.message);
    sendLog("warn", "progress.error", error.message);
  };
  const load = () => api<Progress>("/api/progress", code).then(setProgress, fail);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when the learner changes
  useEffect(() => {
    if (ready) load();
  }, [ready, code]);

  async function forget() {
    if (!confirm("Delete all your learning data? This cannot be undone in the app. The Owner's private backups keep earlier copies.")) return;
    try {
      await api("/api/forget", code, {});
      await load();
      setStatus("Deleted.");
    } catch (error) {
      fail(error as Error);
    }
  }

  return (
    <>
      <h1>Progress</h1>
      {progress && (
        <p id="week">
          Last 7 days: {progress.week.reviews} reviews, {progress.week.remembered} remembered.
        </p>
      )}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a table wider than the screen must be scrollable by keyboard */}
      <section className="scroll" tabIndex={0} aria-label="Progress by topic">
        <table>
          <thead>
            <tr>
              <th>Topic</th>
              <th>Learned</th>
              <th>Started</th>
              <th>Words</th>
              <th>Due</th>
            </tr>
          </thead>
          <tbody>
            {progress?.topics.map((t) => (
              <tr key={t.topic}>
                <td>{topicName(t.topic, scenarios)}</td>
                <td>{t.learned}</td>
                <td>{t.started}</td>
                <td>{t.total}</td>
                <td>{t.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p aria-live="polite" id="progress-status">
        {status}
      </p>
      <button type="button" className="danger" onClick={forget} disabled={!ready}>
        Delete my learning data
      </button>
    </>
  );
}
