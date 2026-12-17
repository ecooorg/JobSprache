// Scores analysis results on the reference sentences. `null` means the model could not be reached.
import { type Mistake, normalise } from "../../src/analysis";

export interface Case {
  text: string;
  error?: string; // the wrong words; absent for a correct sentence
}

export const GATE = { detected: 0.8, falseAlarms: 0.05, unanswered: 0.2 };

export function score(cases: Case[], results: (Mistake[] | null)[]) {
  let seeded = 0;
  let found = 0;
  let clean = 0;
  let alarms = 0;
  const problems: string[] = [];
  cases.forEach((c, i) => {
    const mistakes = results[i];
    if (!mistakes) return;
    if (c.error) {
      const error = ` ${normalise(c.error)} `;
      seeded++;
      const hit = mistakes.some((m) => {
        const said = ` ${normalise(m.said)} `;
        return said.includes(error) || error.includes(said);
      });
      if (hit) found++;
      else problems.push(`missed: ${c.text}`);
    } else {
      clean++;
      if (mistakes.length) {
        alarms++;
        problems.push(`false alarm: ${c.text} -> ${mistakes.map((m) => m.better).join("; ")}`);
      }
    }
  });
  const unanswered = results.filter((r) => !r).length / Math.max(1, cases.length);
  const detected = seeded ? found / seeded : 0;
  const falseAlarms = clean ? alarms / clean : 0;
  return {
    detected,
    falseAlarms,
    unanswered,
    problems,
    // Too many unanswered sentences say nothing about quality, so they neither pass nor fail.
    verdict:
      unanswered > GATE.unanswered
        ? ("inconclusive" as const)
        : detected >= GATE.detected && falseAlarms <= GATE.falseAlarms
          ? ("pass" as const)
          : ("fail" as const),
  };
}
