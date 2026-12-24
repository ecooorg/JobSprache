import { useEffect, useState } from "react";
import { api, apiFetch, type Health, type Me, type Scenario, sendLog } from "./api.ts";
import { StoreContext, useStored } from "./store.ts";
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
  const [me, setMe] = useState<Me | null>(null);
  const [signInError, setSignInError] = useState("");

  useEffect(() => {
    const change = () => setPage(route());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  const [attempt, setAttempt] = useState(0);

  // A lost connection is retried, so the page recovers without a reload.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each attempt schedules the next
  useEffect(() => {
    if (!offline) return;
    const timer = setTimeout(() => setAttempt((n) => n + 1), 5000);
    return () => clearTimeout(timer);
  }, [offline, attempt]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again
  useEffect(() => {
    const started = performance.now();
    (async () => {
      try {
        const report = (await (await apiFetch("/api/health")).json()) as Health;
        setHealth(report);
        setOffline(false);
        sendLog(report.ok ? "info" : "error", "page.health", report.ok, performance.now() - started);
        const list = (await (await apiFetch("/api/scenarios")).json()) as Scenario[];
        setScenarios([...list].sort((a, b) => a.module - b.module));
      } catch (error) {
        setOffline(true);
        sendLog("error", "page.health", error);
      }
    })();
  }, [attempt]);

  useEffect(() => {
    setMe(null);
    setSignInError("");
    if (health?.mode !== "live" || !code) return;
    let stale = false;
    api<Me>("/api/me", code).then(
      (who) => !stale && setMe(who),
      (e: Error) => !stale && setSignInError(e.message === "Enter your password." ? "Wrong password." : e.message),
    );
    return () => {
      stale = true;
    };
  }, [health, code]);

  const current = PAGES.find(([id]) => id === page) ?? PAGES[0];
  const Page = current[2];
  const live = health?.mode === "live";

  return (
    <StoreContext value={{ health, offline, scenarios, code, setCode, me, ready: Boolean(health) && (!live || Boolean(me)) }}>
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
          <p className="muted small">For another language, use the translate function of your browser.</p>
          <p id="status" className={offline || health?.ok === false ? "status bad" : "status"}>
            {offline ? "Server is not responding" : health ? `${health.ok ? "OK" : "Problem"}, version ${health.version}` : "Checking the server …"}
          </p>
        </nav>
        <main>
          {live && me && (
            <p className="signin compact">
              Signed in as <strong translate="no">{me.name}</strong>{" "}
              <button
                type="button"
                onClick={() => {
                  setCode("");
                  setDraft("");
                }}
              >
                Sign out
              </button>
            </p>
          )}
          {live && !me && (
            <form
              className="signin card"
              onSubmit={(e) => {
                e.preventDefault();
                setCode(draft.trim());
              }}
            >
              <label className="field">
                <span>Password</span>
                <input id="passphrase" type="password" autoComplete="current-password" value={draft} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <button type="submit">Sign in</button>
              {signInError && <p className="bad">{signInError}</p>}
            </form>
          )}
          <Page key={me?.name ?? ""} />
        </main>
      </div>
    </StoreContext>
  );
}
