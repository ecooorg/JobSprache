// Rules that decide what a learner may be taught.
export interface LexiconRecord {
  id: string;
  kind: string;
  de: string | null;
  ru: string | null; // meaning as found in the source
  en?: string | null; // meaning shown to learners
  dialect: string | null;
  topic: string;
  label: string;
  usage: string;
  review: string;
  source: { file: string; section: string };
}

// D is never taught. C only after a native speaker approved or corrected it.
export function teachable(record: LexiconRecord): boolean {
  if (record.usage !== "ok" || record.label === "D" || record.review === "rejected") return false;
  if (!record.en) return false; // nothing is taught without an English explanation
  if (record.review === "approved" || record.review === "corrected") return true;
  return ["STD", "A", "B"].includes(record.label);
}

// Whether a learner used a scenario term: the term itself or one of its listed inflected forms.
// "sperre … ab" is a separable verb: the stem, later in the same clause the particle at its end.
export function saidTerm(lines: string[], term: string, forms: Record<string, string[]>): boolean {
  return [term.replace(/^(der|die|das) /, ""), ...(forms[term] ?? [])].some((form) => {
    const [stem, particle] = form.split(" … ");
    if (!particle) return lines.some((line) => containsForm(line, stem));
    const split = new RegExp(`(?<!\\p{L})${stem}(?!\\p{L})[^.!?,;]*(?<!\\p{L})${particle}(?=\\s*(?:[.!?,;]|$)|\\s+(?:und|oder|aber)(?!\\p{L}))`, "iu");
    return lines.some((line) => split.test(line));
  });
}

export function containsForm(text: string, form: string): boolean {
  const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "iu").test(text);
}
