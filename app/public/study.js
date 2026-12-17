import { bindCode, codeHeader } from "./code.js";
import { sendLog } from "./log.js";

const $ = (id) => document.getElementById(id);
let queue = [];
let current = null;

let moduleTitles = {};
fetch("/api/scenarios")
  .then((r) => r.json())
  .then((list) => {
    moduleTitles = Object.fromEntries(list.map((s) => [s.id, `Module ${s.module}: ${s.title}`]));
  })
  .catch(() => {});

function topicName(topic) {
  if (moduleTitles[topic]) return moduleTitles[topic];
  const lesson = /^lesson-0?(\d+)$/.exec(topic);
  if (lesson) return `Lesson ${lesson[1]}`;
  const [first, ...rest] = topic.split("-");
  return `${first[0].toUpperCase()}${first.slice(1)} ${rest.join(" ")}`.trim();
}

async function api(path, body) {
  const headers = codeHeader($("passphrase"));
  const init = body ? { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) } : { headers };
  const response = await fetch(path, init);
  if (response.ok) return response.json();
  const messages = { 401: "Enter your passphrase or access code.", 429: "Too many requests, wait a minute." };
  throw new Error(messages[response.status] ?? `Server error ${response.status}.`);
}

function fail(error) {
  $("status").textContent = error.message;
  sendLog("warn", "study.error", error.message);
}

function next() {
  current = queue.shift() ?? null;
  $("card").hidden = !current;
  $("answer").hidden = true;
  $("show").hidden = false;
  if (!current) {
    $("status").textContent = "Nothing left for now.";
    return showProgress().catch(fail);
  }
  $("status").textContent = `${queue.length + 1} to go`;
  $("prompt").textContent = current.ru;
  $("german").textContent = current.de ?? "";
  $("dialect").textContent = current.dialect ? `Chur: ${current.dialect}` : "";
}

async function showProgress() {
  const { topics, week } = await api("/api/progress");
  $("week").textContent = `Last 7 days: ${week.reviews} reviews, ${week.remembered} remembered.`;
  $("progress").replaceChildren(
    ...topics.map((t) => {
      const row = document.createElement("tr");
      for (const value of [topicName(t.topic), t.learned, t.started, t.total, t.due]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }),
  );
  const selected = $("topic").value || "all";
  $("topic").replaceChildren(new Option("All topics", "all"), ...topics.map((t) => new Option(topicName(t.topic), t.topic)));
  $("topic").value = selected;
}

$("load").addEventListener("click", async () => {
  try {
    await showProgress();
    queue = (await api(`/api/lesson?topic=${encodeURIComponent($("topic").value)}`)).cards;
    next();
  } catch (error) {
    fail(error);
  }
});
$("show").addEventListener("click", () => {
  $("answer").hidden = false;
  $("show").hidden = true;
});
$("speak").addEventListener("click", () => {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(current.de ?? current.dialect);
  utterance.lang = "de-CH";
  speechSynthesis.speak(utterance);
});
let saving = false;
for (const button of document.querySelectorAll("[data-rating]")) {
  button.addEventListener("click", async () => {
    if (saving || !current) return;
    saving = true;
    const rating = Number(button.dataset.rating);
    try {
      await api("/api/review", { id: crypto.randomUUID(), item: current.item, rating });
      if (rating === 1) queue.push(current); // repeat a forgotten word in the same lesson
      next();
    } catch (error) {
      fail(error);
    } finally {
      saving = false;
    }
  });
}
$("forget").addEventListener("click", async () => {
  if (!confirm("Delete all your learning data? This cannot be undone.")) return;
  try {
    await api("/api/forget", {});
    queue = [];
    $("card").hidden = true;
    await showProgress();
    $("status").textContent = "Deleted.";
  } catch (error) {
    fail(error);
  }
});

bindCode($("passphrase"));
fetch("/api/health")
  .then((r) => r.json())
  .then((health) => {
    $("login").hidden = health.mode !== "live";
    if (health.mode !== "live" || $("passphrase").value) return showProgress();
  })
  .catch(fail);
