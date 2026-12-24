import type { CallOptions, Transport, TurnInput } from "./types.ts";

// Talks to /api/turn. Keeps the history of this conversation; the server stores none of it.
const MESSAGES: Record<string, string> = {
  unauthorized: "wrong password",
  no_key: "No Gemini key is configured in the shared pool.",
  not_configured: "live mode is not set up",
};

export interface LiveTransport extends Transport {
  history(): { role: "user" | "model"; text: string }[];
  analyze(sessionId: string, options?: CallOptions): Promise<unknown>;
}

export function createLiveTransport(
  scenario: { id: string; opening: string },
  passphrase: string,
  send: (url: string, init: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
): LiveTransport {
  const history: { role: "user" | "model"; text: string }[] = [];

  async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const response = await send(path, {
      method: "POST",
      headers: { "content-type": "application/json", "x-passphrase": encodeURIComponent(passphrase) },
      body: JSON.stringify(body),
      signal,
    });
    if (response.ok) return response.json() as Promise<T>;
    const { error: code = "" } = (await response.json().catch(() => ({}))) as { error?: string };
    // A fatal error will not get better by reconnecting.
    if (code === "slow_down") throw new Error("too many requests, wait a minute");
    throw Object.assign(new Error(MESSAGES[code] ?? `server ${response.status}`), { fatal: code in MESSAGES });
  }

  return {
    history: () => history.slice(-60),
    async analyze(sessionId: string, options: CallOptions = {}) {
      return post("/api/analyze", { sessionId, scenarioId: scenario.id, history: history.slice(-60) }, options.signal);
    },
    async connect(options: CallOptions = {}) {
      await post("/api/turn", { check: true }, options.signal);
    },
    async send(input: TurnInput, options: CallOptions = {}) {
      // The opening line is fixed, so it costs no API call.
      if (input === "") {
        if (!history.length) history.push({ role: "model", text: scenario.opening });
        return scenario.opening;
      }
      const body = typeof input === "string" ? { text: input } : input;
      const result = await post<{ heard: string; reply: string }>("/api/turn", { scenarioId: scenario.id, history: history.slice(-12), ...body }, options.signal);
      const said = typeof input === "string" ? input : result.heard;
      history.push({ role: "user", text: said || "(unclear)" }, { role: "model", text: result.reply });
      return { heard: result.heard, reply: result.reply };
    },
    close() {},
  };
}
