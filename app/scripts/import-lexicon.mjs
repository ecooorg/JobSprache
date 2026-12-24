// Builds data/lexicon.json and review/review.html from the source documents in data/sources.
// Usage: node scripts/import-lexicon.mjs [--check]
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const app = (path) => new URL(`../${path}`, import.meta.url);
const TEXTBOOK = "data/sources/Mein_Technik_Deutsch_v4.md";
const GLOSSARY = "data/sources/Churerdeutsch_Technik_Glossar_geprueft.md";
const textbook = readFileSync(app(TEXTBOOK), "utf8");
const glossary = readFileSync(app(GLOSSARY), "utf8");

// Text between a heading that starts with `from` and the next line that starts with `to`.
function section(text, from, to) {
  const start = text.indexOf(`\n${from}`);
  const end = text.indexOf(`\n${to}`, start + 1);
  if (start < 0 || end < 0) throw new Error(`Section not found: ${from} .. ${to}`);
  return text.slice(start + 1, end);
}

const plain = (value) => value.replace(/\*\*|\*/g, "").trim();
const swiss = (value) => value.replaceAll("ß", "ss");
const rows = (text) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|\s*:?-{3}/.test(line))
    .slice(1)
    .map((line) => line.split("|").slice(1, -1).map(plain));

// Splits on commas and semicolons that are not inside parentheses.
const items = (text) => text.split(/[,;](?![^(]*\))/).map((part) => part.trim()).filter(Boolean);
const withGloss = (text) => {
  const match = text.match(/^(.+?)\s*\((.+)\)\.?$/);
  return match ? [match[1].trim(), match[2].trim()] : null;
};

// One table cell may hold several words, glossed inline or by position in the next cell.
function splitCell(cell, gloss) {
  const glossed = items(cell).map(withGloss);
  if (!gloss && glossed.every(Boolean)) return glossed;
  const forms = items(cell);
  const meanings = items(gloss ?? "");
  if (forms.length > 1 && forms.length === meanings.length) return forms.map((form, i) => [form, meanings[i]]);
  const single = withGloss(cell);
  return [[single ? single[0] : cell, gloss || single?.[1] || null]];
}

const records = [];
const add = (file, where, record) =>
  records.push({
    kind: "word",
    de: null,
    ru: null,
    dialect: null,
    usage: "ok",
    ...record,
    source: { file, section: where },
  });

// Lessons: Swiss Standard German phrases and new words with Russian translations.
const lessons = section(textbook, "## Часть 2.", "## Часть 3.").split(/\n### Урок /).slice(1);
for (const lesson of lessons) {
  const number = Number.parseInt(lesson, 10);
  const topic = `lesson-${String(number).padStart(2, "0")}`;
  for (const line of lesson.split("\n")) {
    const phrase = line.match(/^\d+\.\s+(.+?)\s+—\s+(.+)$/);
    if (phrase) {
      const de = swiss(plain(phrase[1]).replace(/\s*\([A-Z]\d{2}\)/, ""));
      add(TEXTBOOK, `lesson ${number}`, { kind: "phrase", de, ru: plain(phrase[2]), topic, label: "STD" });
    }
    if (line.startsWith("**Новые слова:**")) {
      for (const item of items(line.replace("**Новые слова:**", ""))) {
        const pair = withGloss(item);
        if (pair) add(TEXTBOOK, `lesson ${number}`, { de: swiss(pair[0]), ru: pair[1], topic, label: "STD" });
      }
    }
  }
}

// Module vocabulary (Swiss Standard German), one lesson topic per module.
for (const module of JSON.parse(readFileSync(app("data/scenarios.json"), "utf8"))) {
  for (const [de, ru] of module.vocabulary) {
    add("data/scenarios.json", `module ${module.module}`, { de, ru, topic: module.id, label: "STD" });
  }
}

// Chur dictionary (secondary source, label B).
for (const [dialect, ru] of rows(section(textbook, "### 6.1.", "### 6.2."))) {
  add(TEXTBOOK, "6.1", { kind: "phrase", dialect, ru, topic: "chur-phrases", label: "B" });
}
const words = section(textbook, "### 6.2.", "### 6.3.");
for (const [dialect, de, ru] of rows(words)) {
  add(TEXTBOOK, "6.2", { dialect, de: swiss(de), ru, topic: "chur-workshop", label: "B" });
}
for (const line of words.split("\n")) {
  const group = line.match(/^\*\*(Перевозка|Еда|Полезные)[^*]*\*\*\s*(.+)$/);
  if (!group) continue;
  for (const item of items(group[2])) {
    const pair = withGloss(item.replace(/\.$/, ""));
    if (pair) add(TEXTBOOK, "6.2", { dialect: pair[0], ru: pair[1], topic: "chur-general", label: "B" });
  }
}
// Words to understand but not to use at work.
for (const [dialect, ru] of rows(section(textbook, "### 6.3.", "### 6.4."))) {
  add(TEXTBOOK, "6.3", { dialect, ru, topic: "chur-avoid", label: "B", usage: "avoid" });
}

// Forms found in primary sources (label A).
for (const [dialect, gloss, label] of rows(section(glossary, "## 3.", "## 4."))) {
  // "Similar form" means the exact word was not found, so it is not attested.
  if (!label?.startsWith("[A]") || label.includes("похожая форма")) continue;
  const usage = label.includes("значение иное") ? "avoid" : "ok";
  for (const [form, ru] of splitCell(dialect, gloss)) {
    add(GLOSSARY, "3", { dialect: form, ru, topic: "chur-attested", label: "A", usage });
  }
}

// Forms derived by rule (label C): hypotheses, never taught without review.
const derived = section(glossary, "### 6.1.", "## 7.");
for (const line of derived.split("\n")) {
  const group = line.match(/^\*\*\[C\][^*]*\*\*\s*(.+)$/);
  if (!group) continue;
  for (const item of items(group[1].replace(/\.$/, ""))) {
    const pair = withGloss(item);
    // "wrong → corrected": keep the corrected form.
    const dialect = plain((pair ? pair[0] : item.split("(")[0]).split("→").at(-1));
    if (!/^[\p{L}][\p{L} /-]*$/u.test(dialect)) continue;
    add(GLOSSARY, "6", { dialect, de: pair && !/\p{Script=Cyrillic}/u.test(pair[1]) ? swiss(plain(pair[1].split(";")[0])) : null, topic: "chur-derived", label: "C" });
  }
}

// Merge duplicates: the strongest label wins, "avoid" is kept, missing fields are filled.
const strength = { STD: 0, A: 1, B: 2, C: 3, D: 4 };
const merged = new Map();
for (const record of records) {
  const key = `${record.kind}|${(record.dialect ?? record.de).toLowerCase()}`;
  const id = createHash("sha256").update(key).digest("hex").slice(0, 10);
  const old = merged.get(id);
  if (!old) {
    merged.set(id, { id, ...record, review: "none" });
    continue;
  }
  const [best, other] = strength[record.label] < strength[old.label] ? [record, old] : [old, record];
  merged.set(id, {
    ...old,
    ...best,
    id,
    de: best.de ?? other.de,
    ru: best.ru ?? other.ru,
    usage: [old.usage, record.usage].includes("avoid") ? "avoid" : "ok",
    review: "none",
  });
}

// Missing German and Russian equivalents, written by the assistant; a source value always wins.
const translations = JSON.parse(readFileSync(app("data/translations.json"), "utf8"));
for (const record of merged.values()) {
  const extra = translations[record.dialect];
  if (extra && !record.ru) Object.assign(record, { de: record.de ?? extra.de, ru: extra.ru, translated: true });
}

// English meanings for learners, machine-written by the assistant and not yet reviewed by a person.
const english = JSON.parse(readFileSync(app("data/glosses-en.json"), "utf8"));
for (const id of Object.keys(english)) if (!merged.has(id)) throw new Error(`English meaning for unknown record ${id}`);
for (const record of merged.values()) record.en = english[record.id] ?? null;

for (const review of JSON.parse(readFileSync(app("data/reviews.json"), "utf8"))) {
  const record = merged.get(review.id);
  if (!record) throw new Error(`Review for unknown record ${review.id}`);
  record.review = review.verdict;
  if (review.verdict === "corrected") record.dialect = review.correction;
}

const lexicon = [...merged.values()];
const escaped = JSON.stringify(lexicon.filter((r) => r.dialect)).replaceAll("<", "\\u003c");
const outputs = {
  "data/lexicon.json": `[\n${lexicon.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`,
  "review/review.html": readFileSync(app("review/template.html"), "utf8").replace("__DATA__", () => escaped),
};

mkdirSync(app("review"), { recursive: true });
for (const [path, content] of Object.entries(outputs)) {
  if (!process.argv.includes("--check")) writeFileSync(app(path), content);
  else if (readFileSync(app(path), "utf8") !== content) {
    console.error(`${path} is out of date: run "npm run data:build"`);
    process.exit(1);
  }
}
console.log(`${lexicon.length} records`);
