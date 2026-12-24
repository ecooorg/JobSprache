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

export function containsForm(text: string, form: string): boolean {
  const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "iu").test(text);
}
