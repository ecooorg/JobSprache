// Every call to the Worker goes through here, so that another origin (GitHub Pages) works the same.
export const API = import.meta.env.VITE_API_URL ?? "";

export const apiFetch = (path: string, init?: RequestInit) => fetch(API + path, init);

export const codeHeader = (code: string): Record<string, string> => ({ "x-passphrase": encodeURIComponent(code) });

const MESSAGES: Record<number, string> = {
  401: "Enter your password.",
  429: "Too many requests, wait a minute.",
};

export async function api<T>(path: string, code: string, body?: unknown): Promise<T> {
  const headers = codeHeader(code);
  const init = body
    ? { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) }
    : { headers };
  const response = await apiFetch(path, init);
  if (response.ok) return response.json() as Promise<T>;
  throw new Error(MESSAGES[response.status] ?? `Server error ${response.status}.`);
}

// Client errors and timings. Sends no media or identifiers.
export function sendLog(level: string, kind: string, message: unknown, valueMs?: number) {
  const body = JSON.stringify({ level, kind, message: String(message).slice(0, 300), value_ms: valueMs });
  return apiFetch("/api/log", { method: "POST", headers: { "content-type": "application/json" }, body }).catch(() => {});
}

/** A value after the `?` in the address of a screen. */
export const hashParam = (name: string) => new URLSearchParams(location.hash.split("?")[1] ?? "").get(name);

export interface Me {
  role: "owner" | "learner";
  name: string;
}

export interface Health {
  ok: boolean;
  version: string;
  mode: "live" | "mock";
  features?: { streamingVoice?: boolean };
}

export interface Scenario {
  id: string;
  module: number;
  title: string;
  role: string;
  opening: string;
  goals: string[];
  terms: string[];
}

export interface Progress {
  topics: { topic: string; title?: string; total: number; started: number; learned: number; due: number }[];
  week: { reviews: number; remembered: number };
  next: string;
  practised: number;
}

export interface Entry {
  item: string;
  topic: string;
  title?: string;
  kind: string;
  en: string;
  de: string | null;
  dialect: string | null;
  note?: string;
}

export function topicName({ topic, title }: { topic: string; title?: string }, scenarios: Scenario[]) {
  if (title) return title;
  const scenario = scenarios.find((s) => s.id === topic);
  if (scenario) return `Module ${scenario.module}: ${scenario.title}`;
  const lesson = /^lesson-0?(\d+)$/.exec(topic);
  if (lesson) return `Textbook lesson ${lesson[1]}`;
  const [first, ...rest] = topic.split("-");
  return `${first.charAt(0).toUpperCase()}${first.slice(1)} ${rest.join(" ")}`.trim();
}

export function speak(text: string, rate = 1, onStart?: () => void) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-CH";
  utterance.rate = rate;
  if (onStart) utterance.onstart = onStart;
  speechSynthesis.speak(utterance);
}
