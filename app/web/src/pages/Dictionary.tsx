import { useEffect, useState } from "react";
import { api, sendLog, speak, topicName } from "../api.ts";
import { useStore } from "../store.ts";

interface Entry {
  item: string;
  topic: string;
  en: string;
  de: string | null;
  dialect: string | null;
}

const LIMIT = 60;
const fold = (value: string) => value.toLowerCase().replaceAll("ß", "ss");

export function Dictionary() {
  const { scenarios, code, ready } = useStore();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    api<Entry[]>("/api/dictionary", code).then(
      (list) => {
        setEntries(list);
        setError("");
      },
      (e: Error) => {
        setError(e.message);
        sendLog("warn", "dictionary.error", e.message);
      },
    );
  }, [ready, code]);

  const needle = fold(query.trim());
  const found = needle ? entries.filter((e) => [e.de, e.dialect, e.en].some((v) => v && fold(v).includes(needle))) : entries;

  return (
    <>
      <h1>Dictionary</h1>
      <p className="muted small">English meanings are machine-written and not yet reviewed by a person.</p>
      <input type="search" aria-label="Search the dictionary" placeholder="Search in German, dialect or English" value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && <p className="bad">{error}</p>}
      <p id="found" className="muted" aria-live="polite">
        {found.length} entries{found.length > LIMIT ? `, the first ${LIMIT} are shown` : ""}
      </p>
      <ul className="plain entries">
        {found.slice(0, LIMIT).map((e) => (
          <li key={e.item} className="card entry">
            <div className="grow">
              <strong lang="de-CH" translate="no">
                {e.de ?? e.dialect}
              </strong>
              {e.de && e.dialect && <div>
                  Chur: <span translate="no">{e.dialect}</span>
                </div>}
              <div className="muted">{e.en}</div>
              <div className="eyebrow">{topicName(e.topic, scenarios)}</div>
            </div>
            <button type="button" aria-label={`Listen to ${e.de ?? e.dialect}`} onClick={() => speak(e.de ?? e.dialect ?? "")}>
              Listen
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
