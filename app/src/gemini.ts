// One dialogue turn against the Gemini API, falling back along the model cascade.
// No imports: scripts/check-gemini.ts runs this file directly with Node.
export interface Turn {
  role: "user" | "model";
  text: string;
}

export interface TurnRequest {
  system: string;
  history: Turn[];
  input: { text: string } | { audio: string }; // audio: base64 WAV
}

export interface TurnResult {
  heard: string;
  reply: string;
  model: string;
}

export const MODEL_TIMEOUT_MS = 8000;
export const HEDGE_MS = 2500;

// The first model gets a second chance after the others: provider errors are mostly short.
export const withRetry = (models: string[]) => (models.length ? [...models, models[0]] : models);

export function cascade(list: string | undefined): string[] {
  return (list ?? "").split(",").map((m) => m.trim()).filter(Boolean);
}

// The only models the project's keys can use (Owner, 2026-12-24).
export const MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];

export const modelsFrom = (list: string | undefined) => {
  const configured = cascade(list);
  return withRetry(configured.length ? configured : MODELS);
};

export function requestBody({ system, history, input }: TurnRequest) {
  const last =
    "text" in input ? [{ text: input.text }] : [{ inlineData: { mimeType: "audio/wav", data: input.audio } }];
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      { role: "user", parts: [{ text: "Start." }] },
      ...history.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      { role: "user", parts: last },
    ],
    generationConfig: {
      maxOutputTokens: 384,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: { heard: { type: "STRING" }, reply: { type: "STRING" } },
        required: ["heard", "reply"],
      },
    },
  };
}

type Attempt<T> = { value: T } | { failure: string; fatal: boolean };

// Models are tried in order. The next one starts when one fails, or, with `hedgeMs`, when one is
// still silent after that time; the first acceptable answer wins and the rest are cancelled.
// Throws with the last failure when none answers.
export function askModels<T>(
  key: string,
  models: string[],
  payload: unknown,
  parse: (data: unknown) => T | null,
  send: typeof fetch = (url, init) => fetch(url, init),
  hedgeMs = 0,
  onAttempt?: (model: string, ms: number, outcome: string) => void,
): Promise<{ value: T; model: string }> {
  const body = JSON.stringify(payload);

  async function attempt(model: string, signal: AbortSignal): Promise<Attempt<T>> {
    const started = Date.now();
    const report = (outcome: string) => {
      try { onAttempt?.(model, Date.now() - started, outcome); } catch { /* diagnostics must not affect the turn */ }
    };
    try {
      const response = await send(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body, signal },
      );
      if (!response.ok) {
        const fatal = response.status === 401 || response.status === 403; // the key itself is refused
        report(`http_${response.status}`);
        return { failure: `${model}: http_${response.status}`, fatal };
      }
      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      const value = parse(JSON.parse(text));
      if (value !== null) {
        report("success");
        return { value };
      }
      report("rejected_reply");
      return { failure: `${model}: rejected_reply`, fatal: false };
    } catch (error) {
      const name = error instanceof Error ? error.name : "error";
      report(name === "TimeoutError" ? "timeout" : name === "AbortError" ? "aborted" : "error");
      return { failure: `${model}: ${name}`, fatal: false };
    }
  }

  return new Promise((resolve, reject) => {
    const running = new Set<AbortController>();
    let next = 0;
    let settled = false;
    let hedge: ReturnType<typeof setTimeout> | undefined;

    const settle = () => {
      settled = true;
      clearTimeout(hedge);
      for (const controller of running) controller.abort();
    };
    const start = () => {
      clearTimeout(hedge);
      if (settled || next >= models.length) return;
      const model = models[next++];
      const controller = new AbortController();
      running.add(controller);
      const limit = setTimeout(() => controller.abort(new DOMException("limit", "TimeoutError")), MODEL_TIMEOUT_MS);
      if (hedgeMs && next < models.length) hedge = setTimeout(start, hedgeMs);
      attempt(model, controller.signal).then((result) => {
        clearTimeout(limit);
        running.delete(controller);
        if (settled) return;
        if ("value" in result) {
          settle();
          resolve({ value: result.value, model });
        } else if (result.fatal || (next >= models.length && !running.size)) {
          settle();
          reject(new Error(result.failure));
        } else {
          start();
        }
      });
    };
    if (models.length) start();
    else reject(new Error("no_model"));
  });
}

export async function askGemini(
  key: string,
  models: string[],
  request: TurnRequest,
  accept: (reply: string) => boolean = () => true,
  send?: typeof fetch,
  hedgeMs = 0,
  onAttempt?: (model: string, ms: number, outcome: string) => void,
): Promise<TurnResult> {
  const parse = (data: unknown) => {
    const { heard, reply } = (data ?? {}) as { heard?: unknown; reply?: unknown };
    const clean = typeof reply === "string" ? reply.trim().replaceAll("ß", "ss") : "";
    if (!clean || !accept(clean)) return null;
    return { heard: typeof heard === "string" ? heard.trim() : "", reply: clean };
  };
  const { value, model } = await askModels(key, models, requestBody(request), parse, send, hedgeMs, onAttempt);
  return { ...value, model };
}
