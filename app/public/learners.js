import "./log.js";

const $ = (id) => document.getElementById(id);

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("codes").replaceChildren();
  $("status").textContent = "";
  try {
    const response = await fetch("/api/learners", {
      headers: { "x-passphrase": encodeURIComponent($("passphrase").value) },
    });
    if (!response.ok) {
      $("status").textContent = response.status === 401 ? "Wrong passphrase." : `Not available (${response.status}).`;
      return;
    }
    for (const { code, key, configured } of await response.json()) {
      const item = document.createElement("li");
      item.textContent = `${code} — ${key}${configured ? "" : " (key missing)"}`;
      $("codes").append(item);
    }
  } catch (error) {
    $("status").textContent = `Not available: ${error.message}`;
  }
});
