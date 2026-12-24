import { useEffect, useState } from "react";
import { apiFetch, type Health, type Scenario, sendLog } from "./api.ts";
import { LANGUAGES } from "../../src/languages.ts";
import { initialLanguage, StoreContext, useStored } from "./store.ts";
import { Admin } from "./pages/Admin.tsx";
import { Dictionary } from "./pages/Dictionary.tsx";
import { Lessons } from "./pages/Lessons.tsx";
import { Practice } from "./pages/Practice.tsx";
import { ProgressPage } from "./pages/Progress.tsx";
import { Today } from "./pages/Today.tsx";

const PAGES = [
  ["today", "Today", Today],
  ["practice", "Practice", Practice],
  ["lessons", "Lessons", Lessons],
  ["dictionary", "Dictionary", Dictionary],
  ["progress", "Progress", ProgressPage],
  ["admin", "Admin", Admin],
] as const;

const route = () => location.hash.replace(/^#\/?/, "").split("?")[0] || "today";

export function App() {
  const [page, setPage] = useState(route);
  const [health, setHealth] = useState<Health | null>(null);
  const [offline, setOffline] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [code, setCode] = useStored("code", "", () => sessionStorage);
  const [draft, setDraft] = useState(code);
  const [lang, setLang] = useStored("jobsprache.lang", initialLanguage());

  useEffect(() => {
    const change = () => setPage(route());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  useEffect(() => {
    const started = performance.now();
    (async () => {
      try {
        const report = (await (await apiFetch("/api/health")).json()) as Health;
        setHealth(report);
        sendLog(report.ok ? "info" : "error", "page.health", report.ok, performance.now() - started);
        const list = (await (await apiFetch("/api/scenarios")).json()) as Scenario[];
        setScenarios([...list].sort((a, b) => a.module - b.module));
      } catch (error) {
        setOffline(true);
        sendLog("error", "page.health", error);
      }
    })();
  }, []);

  const current = PAGES.find(([id]) => id === page) ?? PAGES[0];
  const Page = current[2];
  const live = health?.mode === "live";

  return (
    <StoreContext value={{ health, offline, scenarios, code, setCode, lang, setLang, ready: Boolean(health) && (!live || Boolean(code)) }}>
      <div className="layout">
        <nav aria-label="Main">
          <div className="brand">JobSprache GR</div>
          <div className="links">
            {PAGES.map(([id, title]) => (
              <a key={id} href={`#/${id}`} aria-current={id === current[0] ? "page" : undefined}>
                {title}
              </a>
            ))}
          </div>
          <label className="field">
            <span>Explanations in</span>
            <select id="lang" value={lang} onChange={(e) => setLang(e.target.value)}>
              {Object.entries(LANGUAGES).map(([id, l]) => (
                <option key={id} value={id}>
                  {l.own}
                </option>
              ))}
            </select>
          </label>
          <p id="status" className={offline || health?.ok === false ? "status bad" : "status"}>
            {offline ? "Server is not responding" : health ? `${health.ok ? "OK" : "Problem"}, version ${health.version}` : "Checking the server …"}
          </p>
        </nav>
        <main>
          {live && (
            <form
              className={code ? "signin compact" : "signin card"}
              onSubmit={(e) => {
                e.preventDefault();
                setCode(draft);
              }}
            >
              <label className="field">
                <span>Passphrase or access code</span>
                <input id="passphrase" type="password" autoComplete="current-password" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => setCode(draft)} />
              </label>
              <button type="submit">{code ? "Change" : "Sign in"}</button>
            </form>
          )}
          <Page />
        </main>
      </div>
    </StoreContext>
  );
}
