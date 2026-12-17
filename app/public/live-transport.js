// Talks to /api/turn. Keeps the history of this conversation; the server stores none of it.
const MESSAGES = {
  unauthorized: "wrong passphrase or code",
  no_key: "no Gemini key is set up for this code",
  slow_down: "too many attempts, wait a minute",
  daily_cap: "daily limit reached",
  not_configured: "live mode is not set up",
};

export function createLiveTransport(scenario, passphrase, send = (url, init) => fetch(url, init)) {
  const history = [];

  async function post(path, body) {
    const response = await send(path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-passphrase": encodeURIComponent(passphrase) },
      body: JSON.stringify(body),
    });
    if (response.ok) return response.json();
    const { error: code } = await response.json().catch(() => ({}));
    const error = new Error(MESSAGES[code] ?? `server ${response.status}`);
    error.fatal = code in MESSAGES;
    throw error;
  }

  return {
    history: () => history.slice(-60),
    async analyze(sessionId) {
      return post("/api/analyze", { sessionId, scenarioId: scenario.id, history: history.slice(-60) });
    },
    async connect() {
      await post("/api/turn", { check: true });
    },
    async send(input) {
      // The opening line is fixed, so it costs no API call.
      if (input === "") {
        if (!history.length) history.push({ role: "model", text: scenario.opening });
        return scenario.opening;
      }
      const body = typeof input === "string" ? { text: input } : input;
      const result = await post("/api/turn", { scenarioId: scenario.id, history: history.slice(-12), ...body });
      const said = typeof input === "string" ? input : result.heard;
      history.push({ role: "user", text: said || "(unclear)" }, { role: "model", text: result.reply });
      return { heard: result.heard, reply: result.reply };
    },
    close() {},
  };
}
