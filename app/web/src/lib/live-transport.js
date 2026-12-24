// Talks to /api/turn. Keeps the history of this conversation; the server stores none of it.
const MESSAGES = {
  unauthorized: "wrong passphrase or code",
  no_key: "No Gemini key is configured in the shared pool.",
  slow_down: "too many attempts, wait a minute",
  not_configured: "live mode is not set up",
};

export function createLiveTransport(scenario, passphrase, send = (url, init) => fetch(url, init)) {
  const history = [];

  async function post(path, body, signal) {
    const response = await send(path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-passphrase": encodeURIComponent(passphrase) },
      body: JSON.stringify(body),
      signal,
    });
    if (response.ok) return response.json();
    const { error: code } = await response.json().catch(() => ({}));
    const error = new Error(MESSAGES[code] ?? `server ${response.status}`);
    error.fatal = code in MESSAGES;
    throw error;
  }

  return {
    history: () => history.slice(-60),
    async analyze(sessionId, options = {}) {
      return post("/api/analyze", { sessionId, scenarioId: scenario.id, history: history.slice(-60) }, options.signal);
    },
    async connect(options = {}) {
      await post("/api/turn", { check: true }, options.signal);
    },
    async send(input, options = {}) {
      // The opening line is fixed, so it costs no API call.
      if (input === "") {
        if (!history.length) history.push({ role: "model", text: scenario.opening });
        return scenario.opening;
      }
      const body = typeof input === "string" ? { text: input } : input;
      const result = await post("/api/turn", { scenarioId: scenario.id, history: history.slice(-12), ...body }, options.signal);
      const said = typeof input === "string" ? input : result.heard;
      history.push({ role: "user", text: said || "(unclear)" }, { role: "model", text: result.reply });
      return { heard: result.heard, reply: result.reply };
    },
    close() {},
  };
}
