// Builds data/lexicon.json (Swiss Standard German) from the textbook in data/sources and writes the
// native speaker's page review/review.html from data/lessons.json (Chur German). Both inputs are private.
// Usage: node scripts/import-lexicon.mjs [--check]
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const app = (path) => new URL(`../${path}`, import.meta.url);
const TEXTBOOK = "data/sources/Mein_Technik_Deutsch_v4.md";
const textbook = readFileSync(app(TEXTBOOK), "utf8");

// Text between a heading that starts with `from` and the next line that starts with `to`.
function section(text, from, to) {
  const start = text.indexOf(`\n${from}`);
  const end = text.indexOf(`\n${to}`, start + 1);
  if (start < 0 || end < 0) throw new Error(`Section not found: ${from} .. ${to}`);
  return text.slice(start + 1, end);
}

const plain = (value) => value.replace(/\*\*|\*/g, "").trim();
const swiss = (value) => value.replaceAll("ß", "ss");
// Splits on commas and semicolons that are not inside parentheses.
const items = (text) => text.split(/[,;](?![^(]*\))/).map((part) => part.trim()).filter(Boolean);
const withGloss = (text) => {
  const match = text.match(/^(.+?)\s*\((.+)\)\.?$/);
  return match ? [match[1].trim(), match[2].trim()] : null;
};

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

// Merge duplicates: "avoid" is kept, missing fields are filled.
const merged = new Map();
for (const record of records) {
  const id = createHash("sha256").update(`${record.kind}|${record.de.toLowerCase()}`).digest("hex").slice(0, 10);
  const old = merged.get(id);
  merged.set(id, { id, ...record, ...old, ru: old?.ru ?? record.ru, review: "none" });
}

// English meanings for learners, machine-written by the assistant and not yet reviewed by a person.
const english = JSON.parse(readFileSync(app("data/glosses-en.json"), "utf8"));
for (const id of Object.keys(english)) if (!merged.has(id)) throw new Error(`English meaning for unknown record ${id}`);
for (const record of merged.values()) record.en = english[record.id] ?? null;

const lexicon = [...merged.values()];
const output = `[\n${lexicon.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`;
const lessonWords = JSON.parse(readFileSync(app("data/lessons.json"), "utf8")).flatMap((l) =>
  l.items.map((i) => ({ id: i.id, dialect: i.dialect, de: i.de, topic: `${l.lesson}. ${l.title}` })),
);
// The review page holds private words, so it is not tracked by Git and is written on every run.
writeFileSync(app("review/review.html"), readFileSync(app("review/template.html"), "utf8").replace("__DATA__", () => JSON.stringify(lessonWords).replaceAll("<", "\\u003c")));
if (!process.argv.includes("--check")) writeFileSync(app("data/lexicon.json"), output);
else if (readFileSync(app("data/lexicon.json"), "utf8") !== output) {
  console.error('data/lexicon.json is out of date: run "npm run data:build"');
  process.exit(1);
}
console.log(`${lexicon.length} records, ${lessonWords.length} lesson words and phrases`);
