import { useEffect, useState } from "react";
import { api, apiFetch, type Health, type Me, type Scenario, sendLog } from "./api.ts";
import { Icon } from "./parts/Icon.tsx";
import { StoreContext, useStored } from "./store.ts";
import { UIS } from "./ui.ts";
import { Admin } from "./pages/Admin.tsx";
import { Dictionary } from "./pages/Dictionary.tsx";
import { Lessons } from "./pages/Lessons.tsx";
import { Practice } from "./pages/Practice.tsx";
import { ProgressPage } from "./pages/Progress.tsx";
import { Study } from "./pages/Study.tsx";
import { Today } from "./pages/Today.tsx";

const PAGES: Record<string, () => React.JSX.Element> = {
  today: Today,
  practice: Practice,
  lessons: Lessons,
  study: Study,
  dictionary: Dictionary,
  progress: ProgressPage,
  admin: Admin,
};

const address = () => location.hash.replace(/^#\/?/, "");

export function App() {
  const [hash, setHash] = useState(address);
  const [uiId, setUi] = useStored("jobsprache.ui", "a");
  const [menu, setMenu] = useState(false);
  const ui = UIS.find((u) => u.id === uiId) ?? UIS[0];
  const [health, setHealth] = useState<Health | null>(null);
  const [offline, setOffline] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [code, setCode] = useStored("code", "", () => sessionStorage);
  const [draft, setDraft] = useState(code);
  const [me, setMe] = useState<Me | null>(null);
  const [signInError, setSignInError] = useState("");

  useEffect(() => {
    const change = () => {
      setHash(address());
      setMenu(false);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.ui = ui.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ui.theme);
  }, [ui]);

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

  const name = hash.split("?")[0];
  const page = PAGES[name] ? name : "today";
  const Page = PAGES[page];
  const live = health?.mode === "live";
  const signedOut = live && !me;
  // A study session fills the screen; signing in needs the normal frame.
  const alone = page === "study" && !signedOut;
  const active = page === "study" || (page === "lessons" && !ui.nav.some(([id]) => id === "lessons")) ? ui.nav[0][0] : page;

  return (
    <StoreContext value={{ health, offline, scenarios, code, setCode, me, ready: Boolean(health) && (!live || Boolean(me)), ui }}>
      <div className={alone ? "layout alone" : "layout"}>
        <header className="top" hidden={alone}>
          <div className="brand">JobSprache GR</div>
          <fieldset className="switch">
            <legend className="sr-only">Interface on trial</legend>
            {UIS.map((u) => (
              <button key={u.id} type="button" aria-pressed={u === ui} aria-label={`Interface ${u.id.toUpperCase()}: ${u.name}`} onClick={() => setUi(u.id)}>
                {u.id.toUpperCase()}
              </button>
            ))}
          </fieldset>
          <button type="button" className="round" aria-label="Menu" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>
            <Icon name="profile" />
          </button>
          <div id="menu" className="card" hidden={!menu}>
            {live && me && (
              <p>
                Signed in as <strong translate="no">{me.name}</strong>
              </p>
            )}
            <a href="#/progress">Progress</a>
            {(!live || me?.role === "owner") && <a href="#/admin">Admin</a>}
            {live && me && (
              <button
                type="button"
                onClick={() => {
                  setCode("");
                  setDraft("");
                  setMenu(false);
                }}
              >
                Sign out
              </button>
            )}
            <p className="muted small">For another language, use the translate function of your browser.</p>
            <p id="status" className={offline || health?.ok === false ? "status bad" : "status"}>
              {offline ? "Server is not responding" : health ? `${health.ok ? "OK" : "Problem"}, version ${health.version}` : "Checking the server …"}
            </p>
          </div>
        </header>
        <nav aria-label="Main" hidden={alone}>
          {ui.nav.map(([id, title]) => (
            <a key={id} href={`#/${id}`} aria-current={id === active ? "page" : undefined}>
              <Icon name={id} />
              {title}
            </a>
          ))}
        </nav>
        <main>
          {(offline || health?.ok === false) && <p className="bad">{offline ? "Server is not responding. Trying again …" : "The server reports a problem."}</p>}
          {signedOut && (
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
              <button type="submit" className="primary">
                Sign in
              </button>
              {signInError && <p className="bad">{signInError}</p>}
            </form>
          )}
          <Page key={`${me?.name ?? ""} ${page === "lessons" || page === "study" ? hash : page}`} />
        </main>
      </div>
    </StoreContext>
  );
}
