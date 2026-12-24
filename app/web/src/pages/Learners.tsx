// The Owner adds learners, gives them passwords and sees how they are doing.
import { type FormEvent, useEffect, useState } from "react";
import { api, type Progress, sendLog, topicName } from "../api.ts";
import { useStore } from "../store.ts";

interface Learner {
  id: number;
  name: string;
  active: number;
  conversations: number;
  reviews: number;
  remembered: number;
  mistakes: number;
  lastActive: string | null;
}

interface Detail {
  name: string;
  progress: Progress;
  mistakes: { said: string; better: string; why: string; count: number }[];
}

export function Learners() {
  const { code, scenarios } = useStore();
  const [list, setList] = useState<Learner[]>([]);
  const [name, setName] = useState("");
  const [issued, setIssued] = useState<{ name: string; password: string } | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [status, setStatus] = useState("");

  const fail = (error: Error) => {
    setStatus(error.message);
    sendLog("warn", "learners.error", error.message);
  };
  const load = () => api<{ learners: Learner[] }>("/api/learners", code).then((r) => setList(r.learners), fail);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when the sign-in changes
  useEffect(() => {
    load();
  }, [code]);

  async function change<T>(body: unknown, done: (result: T) => void) {
    try {
      done(await api<T>("/api/learners", code, body));
      setStatus("");
      await load();
    } catch (error) {
      fail(error as Error);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    change<{ name: string; password: string }>({ action: "add", name }, (r) => {
      setIssued(r);
      setName("");
    });
  }

  function reset(learner: Learner) {
    if (!confirm(`Give ${learner.name} a new password? The old one stops working.`)) return;
    change<{ password: string }>({ action: "reset", id: learner.id }, (r) => setIssued({ name: learner.name, password: r.password }));
  }

  const show = (learner: Learner) =>
    api<Omit<Detail, "name">>(`/api/learners?id=${learner.id}`, code).then((r) => setDetail({ ...r, name: learner.name }), fail);

  return (
    <section className="card">
      <h2>Learners</h2>
      <p className="muted">Each learner signs in with an own password and has a separate progress. A first name is enough.</p>
      <form className="row" onSubmit={add}>
        <input className="grow" type="text" maxLength={40} aria-label="Name of the new learner" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="primary" disabled={!name.trim()}>
          Add learner
        </button>
      </form>
      {issued && (
        <p id="issued" className="card">
          Password for {issued.name}: <code translate="no">{issued.password}</code>
          <br />
          <span className="muted small">Write it down now; it is not shown again.</span>
        </p>
      )}
      <p aria-live="polite">{status}</p>
      {list.length === 0 && <p className="muted">No learners yet.</p>}
      <ul id="learners" className="plain">
        {list.map((l) => (
          <li key={l.id} className="card">
            <strong>{l.name}</strong>
            {l.active ? "" : " (blocked)"}
            <div className="muted small">
              {l.conversations} conversations · last 7 days: {l.reviews} reviews, {l.remembered} remembered · {l.mistakes} mistakes collected ·{" "}
              {l.lastActive ? `last active ${l.lastActive.slice(0, 10)}` : "not active yet"}
            </div>
            <div className="row">
              <button type="button" onClick={() => show(l)}>
                Progress
              </button>
              <button type="button" onClick={() => reset(l)}>
                New password
              </button>
              <button type="button" className={l.active ? "danger" : ""} onClick={() => change({ action: l.active ? "disable" : "enable", id: l.id }, () => {})}>
                {l.active ? "Block" : "Unblock"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {detail && (
        <div id="detail">
          <h3>{detail.name}</h3>
          <p>
            Modules practised: {detail.progress.practised} / {scenarios.length}
          </p>
          <ul>
            {detail.progress.topics
              .filter((t) => t.started > 0)
              .map((t) => (
                <li key={t.topic}>
                  {topicName(t.topic, scenarios)}: {t.learned} learned of {t.started} started, {t.due} due
                </li>
              ))}
          </ul>
          <ul>
            {detail.mistakes.map((m) => (
              <li key={m.said + m.better}>
                <span translate="no">
                  {m.said} → {m.better}
                </span>{" "}
                ({m.count}×)
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
