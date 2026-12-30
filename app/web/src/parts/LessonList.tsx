import { type Progress, topicName } from "../api.ts";
import { MISTAKES, nextStep, type Topic } from "../lib/study.ts";
import { useStore } from "../store.ts";
import { GROUPS } from "../ui.ts";
import { Icon } from "./Icon.tsx";

const number = (t: Topic) => Number(t.topic.slice(5));

function Row({ topic, next, label }: { topic: Topic; next?: boolean; label?: string }) {
  const { scenarios } = useStore();
  const name = topicName(topic, scenarios);
  const done = topic.started >= topic.total;
  return (
    <li className={`lesson ${next ? "next" : ""} ${done ? "done" : ""}`}>
      <a href={`#/lessons?topic=${topic.topic}`}>
        {label && <span className="badge">{done ? <Icon name="check" /> : label}</span>}
        <span className="title">
          <span className="sr-only">{label ? `Lesson ${label}: ` : ""}</span>
          {label ? name.replace(/^Lesson \d+: /, "") : name}
          {next && <span className="tag">Next</span>}
        </span>
        <progress aria-label={`Progress in ${name}`} value={topic.started} max={topic.total || 1} />
        <span className="muted small">
          {topic.started} / {topic.total}
          <span className="sr-only"> started</span>
        </span>
      </a>
    </li>
  );
}

/** All lessons in groups. The group with the next lesson is open; every lesson can be chosen. */
export function LessonList({ progress }: { progress: Progress }) {
  const { ui } = useStore();
  const { lesson } = nextStep(progress);
  const lessons = progress.topics.filter((t) => t.topic.startsWith("chur-"));
  const mistakes = progress.topics.find((t) => t.topic === MISTAKES);
  const others = progress.topics.filter((t) => !t.topic.startsWith("chur-") && t !== mistakes);
  const all: Topic = { topic: "all", title: "All topics, mixed", total: 0, started: 0, learned: 0, due: 0 };
  return (
    <div className={`lessons ${ui.lessons}`}>
      {GROUPS.map(([first, title], i) => {
        const end = GROUPS[i + 1]?.[0] ?? Number.POSITIVE_INFINITY;
        const group = lessons.filter((t) => number(t) >= first && number(t) < end);
        const open = lesson ? group.includes(lesson) : i === 0;
        return (
          group.length > 0 && (
            <details key={title} open={open}>
              <summary>
                <h2>{title}</h2>
                <span className="muted small">
                  {group.filter((t) => t.started >= t.total).length} of {group.length} done
                </span>
              </summary>
              <ol>
                {group.map((t) => (
                  <Row key={t.topic} topic={t} label={String(number(t))} next={t === lesson} />
                ))}
              </ol>
            </details>
          )
        );
      })}
      {mistakes && (
        <ul>
          <Row topic={mistakes} />
        </ul>
      )}
      {others.length > 0 && (
        <details>
          <summary>
            <h2>Swiss Standard German for work</h2>
            <span className="muted small">{others.length} topics</span>
          </summary>
          <ul>
            <li className="lesson">
              <a href={`#/study?topic=${all.topic}`}>
                <span className="title">{all.title}</span>
              </a>
            </li>
            {others.map((t) => (
              <Row key={t.topic} topic={t} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
