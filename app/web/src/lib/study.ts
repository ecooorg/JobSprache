// Pure rules of a study session.
import type { Entry, Progress } from "../api.ts";

export const PART = 8;
export const MISTAKES = "my-mistakes";

// "schloofa" also finds "schlòòfa": phones have no key for most of these accents.
export const fold = (value: string) => value.toLowerCase().replaceAll("ß", "ss").normalize("NFD").replace(/\p{M}/gu, "");

/** Cuts a lesson into short parts; a rest of one or two cards joins the part before it. */
export function parts<T>(cards: T[], size = PART): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < cards.length; i += size) result.push(cards.slice(i, i + size));
  const last = result.at(-1);
  if (result.length > 1 && last && last.length <= 2) {
    result.pop();
    result.at(-1)?.push(...last);
  }
  return result;
}

const SMALL = new Set(["der", "die", "das", "ein", "eine", "the", "and", "for", "with", "somebody", "something", "very", "casual", "coarse", "older", "slang", "word"]);
const words = (text: string) => new Set((text.toLowerCase().match(/\p{L}{3,}/gu) ?? []).filter((w) => !SMALL.has(w)));
const alike = (a: string, b: string) => {
  const known = words(a);
  return a === b || [...words(b)].some((w) => known.has(w));
};

/**
 * The right answer and three wrong ones that differ in meaning, first from the same topic; null when there are too few,
 * and for the learner's own mistakes, where unrelated sentences would give the answer away.
 */
export function choices(card: Entry, entries: Entry[], random: () => number = Math.random): Entry[] | null {
  if (card.topic === MISTAKES) return null;
  const picked: Entry[] = [];
  const usable = entries.filter((e) => e.kind === card.kind && e.item !== card.item && Boolean(e.dialect) === Boolean(card.dialect));
  for (const near of [true, false]) {
    const pool = usable.filter((e) => (e.topic === card.topic) === near);
    while (picked.length < 3 && pool.length) {
      const [next] = pool.splice(Math.floor(random() * pool.length), 1);
      if (![card, ...picked].some((e) => alike(e.en, next.en) || alike(e.de ?? "", next.de ?? "") || (e.dialect && e.dialect === next.dialect))) picked.push(next);
    }
  }
  if (picked.length < 3) return null;
  picked.splice(Math.floor(random() * 4), 0, card);
  return picked;
}

export type Topic = Progress["topics"][number];

/** What to do next: repeat what is due, then the first unfinished lesson. */
export function nextStep(progress: Progress) {
  const due = progress.topics.reduce((sum, t) => sum + t.due, 0);
  const lesson = progress.topics.find((t) => t.topic.startsWith("chur-") && t.started < t.total);
  return { due, lesson, topic: due ? "due" : (lesson?.topic ?? "all") };
}
