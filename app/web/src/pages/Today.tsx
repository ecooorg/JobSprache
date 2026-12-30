import type { Progress } from "../api.ts";
import { MISTAKES, nextStep } from "../lib/study.ts";
import { LessonList } from "../parts/LessonList.tsx";
import { useProgress } from "../parts/useProgress.ts";
import { useStore } from "../store.ts";

function Continue({ progress }: { progress: Progress }) {
  const { due, lesson, topic } = nextStep(progress);
  return (
    <section className="card continue">
      <div className="eyebrow">Next step</div>
      <h2>{due ? `Review ${due} ${due === 1 ? "card" : "cards"}` : (lesson?.title ?? "Everything is learned")}</h2>
      {lesson && (
        <>
          <p className="muted">{due ? `Then: ${lesson.title}` : `${lesson.started} of ${lesson.total} started`}</p>
          <progress aria-label="Progress in the lesson" value={lesson.started} max={lesson.total || 1} />
        </>
      )}
      <a className="button primary big" href={`#/study?topic=${topic}`}>
        Continue
      </a>
    </section>
  );
}

export function Today() {
  const { scenarios, me, ui } = useStore();
  const { progress, error } = useProgress("today");
  const scenario = scenarios.find((s) => s.id === progress?.next) ?? scenarios[0];
  const mistakes = progress?.topics.find((t) => t.topic === MISTAKES)?.total ?? 0;
  const chur = progress?.topics.filter((t) => t.topic.startsWith("chur-")) ?? [];

  return (
    <>
      <h1>
        Grüezi{me?.role === "learner" ? ` ${me.name}` : ""}!
      </h1>
      {error && <p className="bad">{error}</p>}
      <div className={`home ${ui.home}`}>
        {progress && <Continue progress={progress} />}
        {ui.home !== "course" && scenario && (
          <a className="card tile talk-tile" href={`#/practice?scenario=${scenario.id}`}>
            <strong>Start talking</strong>
            <span>{scenario.title}</span>
          </a>
        )}
        {ui.home !== "course" && progress && (
          <>
            <a className="card tile mistakes-tile" href={`#/lessons?topic=${MISTAKES}`}>
              <strong>My mistakes</strong>
              <span>{mistakes ? `${mistakes} to practise` : "None yet"}</span>
            </a>
            <a className="card tile week-tile" href="#/progress">
              <strong>Last 7 days</strong>
              <span>{progress.week.reviews} reviews</span>
            </a>
          </>
        )}
        {ui.home === "tiles" && progress && (
          <a className="card tile lessons-tile" href="#/lessons">
            <strong>All lessons</strong>
            <span>
              {chur.filter((t) => t.started >= t.total).length} of {chur.length} done
            </span>
          </a>
        )}
      </div>
      {ui.home === "course" && progress && <LessonList progress={progress} />}
    </>
  );
}
