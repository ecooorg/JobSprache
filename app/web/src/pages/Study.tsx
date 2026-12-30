import { useEffect, useMemo, useRef, useState } from "react";
import { api, type Entry, hashParam, type Progress, sendLog, speak } from "../api.ts";
import { choices, MISTAKES, nextStep, parts } from "../lib/study.ts";
import { Icon } from "../parts/Icon.tsx";
import { useStore, useStored } from "../store.ts";
import { Word } from "./Lessons.tsx";

interface Card extends Entry {
  fresh: boolean;
}

const SWIPE = 80; // pixels

/** One study session without navigation around it: short parts of look, recall, result. Every answer is saved at once. */
export function Study() {
  const { code, ready, ui } = useStore();
  const topic = hashParam("topic") ?? "all";
  const [plan, setPlan] = useState<Card[][] | null>(null);
  const [part, setPart] = useState(0);
  const [phase, setPhase] = useState<"look" | "recall" | "result">("look");
  const [queue, setQueue] = useState<Card[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [following, setFollowing] = useState<ReturnType<typeof nextStep> | null>(null);
  const [shown, setShown] = useState(false);
  const [picked, setPicked] = useState<Entry | null>(null);
  const [repeated, setRepeated] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [sound, setSound] = useStored("jobsprache.answers", "yes");
  const saving = useRef(false);
  const pending = useRef(""); // kept until saved, so that a retry cannot count twice
  const stage = useRef<HTMLElement>(null);
  const touch = useRef(0);
  const card = queue[0];
  // In "understand" the German or Chur word is the question; for an own mistake that would be the answer.
  const understand = ui.study === "understand" && card?.topic !== MISTAKES;
  const exit = topic === "due" || topic === "all" || ui.home === "course" ? "#/today" : `#/lessons?topic=${topic}`;

  const fail = (error: Error) => {
    setMessage(error.message);
    sendLog("warn", "study.error", error.message);
  };

  function open(cards: Card[], number: number) {
    setPart(number);
    setQueue(cards);
    setRepeated([]);
    setShown(false);
    setPicked(null);
    setPhase(cards.some((c) => c.fresh) ? "look" : "recall");
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: one session per visit; a new address remounts the page
  useEffect(() => {
    if (!ready) return;
    (async () => {
      const lesson = await api<{ cards: Entry[]; due: number }>(`/api/lesson?topic=${encodeURIComponent(topic)}`, code);
      if (ui.study === "choice") setEntries(await api<Entry[]>("/api/dictionary", code));
      const found = parts(lesson.cards.map((c, i) => ({ ...c, fresh: i >= lesson.due })));
      setPlan(found);
      if (found.length) open(found[0], 0);
    })().catch(fail);
  }, [ready, code]);

  // The next words are read from the top, also by a screen reader.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when another card or step appears
  useEffect(() => {
    window.scrollTo(0, 0);
    stage.current?.focus();
  }, [phase, card, part]);

  const options = useMemo(() => (ui.study === "choice" && card ? choices(card, entries) : null), [ui.study, card, entries]);

  function finish() {
    setPhase("result");
    api<Progress>("/api/progress", code).then((p) => setFollowing(nextStep(p)), fail);
  }

  /** Saves the answer; `false` means it can be tried again. */
  async function save(rating: number): Promise<boolean> {
    if (saving.current || !card) return false;
    saving.current = true;
    try {
      pending.current ||= crypto.randomUUID();
      await api("/api/review", code, { id: pending.current, item: card.item, rating });
      pending.current = "";
      setMessage("");
      if (rating === 1) setRepeated((r) => (r.includes(card.item) ? r : [...r, card.item]));
      return true;
    } catch (error) {
      fail(error as Error);
      return false;
    } finally {
      saving.current = false;
    }
  }

  // A forgotten word comes back in the same part.
  function advance(again: boolean) {
    const rest = again ? [...queue.slice(1), { ...card }] : queue.slice(1);
    setShown(false);
    setPicked(null);
    setQueue(rest);
    if (!rest.length) finish();
  }

  const rate = async (rating: number) => (await save(rating)) && advance(rating === 1);
  const pick = async (option: Entry) => !picked && (await save(option.item === card.item ? 3 : 1)) && setPicked(option);

  function reveal() {
    setShown(true);
    if (ui.study === "understand" && sound === "yes") speak(card.de ?? "");
  }

  const cards = plan?.[part] ?? [];
  const left = new Set(queue.map((c) => c.item)).size;

  return (
    <div className="study">
      <header>
        <a className="round" href={exit} aria-label="Close the lesson">
          <Icon name="close" />
        </a>
        <progress aria-label="Progress in this part" value={cards.length - left} max={cards.length || 1} />
        <span className="muted small">{plan && plan.length > 1 ? `Part ${part + 1} of ${plan.length}` : ""}</span>
      </header>
      <h1 className="sr-only">Lesson</h1>
      <p id="lesson-status" className="muted small" aria-live="polite">
        {message || (plan && !plan.length ? "Nothing left for now." : phase === "recall" && card ? `${queue.length} to go` : "")}
      </p>
      {plan && !plan.length && (
        <a className="button primary big" href={exit}>
          Back
        </a>
      )}

      {plan && phase === "look" && cards.length > 0 && (
        <>
          <section className="stage" ref={stage} tabIndex={-1} aria-label="New words">
            <h2>New words</h2>
            <ul className="plain contents">
              {cards
                .filter((c) => c.fresh)
                .map((c) => (
                  <li key={c.item}>
                    <Word entry={c} />
                  </li>
                ))}
            </ul>
          </section>
          <div className="actions">
            <button type="button" className="primary big" onClick={() => setPhase("recall")}>
              Practise
            </button>
          </div>
        </>
      )}

      {phase === "recall" && card && (
        <>
          <section
            className="stage flash card"
            ref={stage}
            tabIndex={-1}
            aria-label="Card"
            onTouchStart={(e) => {
              touch.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              const moved = e.changedTouches[0].clientX - touch.current;
              if (ui.study === "understand" && shown && Math.abs(moved) > SWIPE) rate(moved > 0 ? 3 : 1);
            }}
          >
            {understand ? (
              <p className="prompt" lang={card.dialect ? "gsw" : "de-CH"} translate="no">
                {card.dialect ?? card.de}
              </p>
            ) : (
              <p className="prompt">{card.en}</p>
            )}
            {(shown || picked) && (
              <>
                {!understand && card.dialect && (
                  <p className="prompt answer" lang="gsw" translate="no">
                    {card.dialect}
                  </p>
                )}
                {!(understand && !card.dialect) && (
                  <p className={card.dialect ? "second" : "prompt answer"} lang="de-CH" translate="no">
                    {card.de}
                  </p>
                )}
                {understand && <p className="answer second">{card.en}</p>}
                {card.note && <p className="second muted">{card.note}</p>}
                <div className="row center">
                  <button type="button" onClick={() => speak(card.de ?? "")}>
                    Listen
                  </button>
                  <button type="button" onClick={() => speak(card.de ?? "", 0.7)}>
                    Slower
                  </button>
                  {ui.study === "understand" && (
                    <button type="button" aria-pressed={sound === "yes"} onClick={() => setSound(sound === "yes" ? "no" : "yes")}>
                      Sound {sound === "yes" ? "on" : "off"}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
          <div className="actions">
            {options ? (
              <>
                <div className="options">
                  {options.map((o) => (
                    <button
                      key={o.item}
                      type="button"
                      disabled={Boolean(picked) && o.item !== card.item && o !== picked}
                      className={picked ? (o.item === card.item ? "right" : o === picked ? "wrong" : "") : ""}
                      onClick={() => pick(o)}
                    >
                      <strong lang={o.dialect ? "gsw" : "de-CH"} translate="no">
                        {o.dialect ?? o.de}
                      </strong>
                    </button>
                  ))}
                </div>
                {picked && (
                  <>
                    <p className="verdict" role="status">
                      {picked.item === card.item ? "Right!" : "Not this one. It comes back in a moment."}
                    </p>
                    <button type="button" className="primary big" onClick={() => advance(picked.item !== card.item)}>
                      Next
                    </button>
                  </>
                )}
              </>
            ) : !shown ? (
              <button type="button" className="primary big" onClick={reveal}>
                Show answer
              </button>
            ) : ui.study === "rate" ? (
              <div className="ratings">
                {["Again", "Hard", "Good", "Easy"].map((label, i) => (
                  <button key={label} type="button" className={`rate-${i + 1}`} onClick={() => rate(i + 1)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="ratings">
                <button type="button" className="rate-1" onClick={() => rate(1)}>
                  Not yet
                </button>
                <button type="button" className="rate-3" onClick={() => rate(3)}>
                  I knew it
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {plan && phase === "result" && (
        <>
          <section className="stage result" ref={stage} tabIndex={-1} aria-label="Result">
            <h2>{part + 1 < plan.length ? `Part ${part + 1} is done` : "Well done, that is all"}</h2>
            <p className="number">
              {cards.length - repeated.length} / {cards.length}
            </p>
            <p className="muted">known at the first try</p>
          </section>
          <div className="actions">
            {part + 1 < plan.length ? (
              <button type="button" className="primary big" onClick={() => open(plan[part + 1], part + 1)}>
                Next part
              </button>
            ) : (
              following?.lesson &&
              following.lesson.topic !== topic && (
                <a className="button primary big" href={`#/study?topic=${following.lesson.topic}`}>
                  Go on: {following.lesson.title}
                </a>
              )
            )}
            <a className="button big" href={exit}>
              Finish
            </a>
          </div>
        </>
      )}
    </div>
  );
}
