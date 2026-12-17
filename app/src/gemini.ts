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

export function cascade(list: string | undefined): string[] {
  return (list ?? "").split(",").map((m) => m.trim()).filter(Boolean);
}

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
      maxOutputTokens: 1024,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: { heard: { type: "STRING" }, reply: { type: "STRING" } },
        required: ["heard", "reply"],
      },
    },
  };
}

// Tries each model until one returns JSON that `parse` accepts. Throws with the last failure.
export async function askModels<T>(
  key: string,
  models: string[],
  payload: unknown,
  parse: (data: unknown) => T | null,
  send: typeof fetch = (url, init) => fetch(url, init),
): Promise<{ value: T; model: string }> {
  const body = JSON.stringify(payload);
  let failure = "no_model";
  for (const model of models) {
    try {
      const response = await send(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body,
          signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
        },
      );
      if (!response.ok) {
        failure = `${model}: http_${response.status}`;
        if (response.status === 401 || response.status === 403) break; // the key itself is refused
        continue;
      }
      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      const value = parse(JSON.parse(text));
      if (value !== null) return { value, model };
      failure = `${model}: rejected_reply`;
    } catch (error) {
      failure = `${model}: ${error instanceof Error ? error.name : "error"}`;
    }
  }
  throw new Error(failure);
}

export async function askGemini(
  key: string,
  models: string[],
  request: TurnRequest,
  accept: (reply: string) => boolean = () => true,
  send?: typeof fetch,
): Promise<TurnResult> {
  const parse = (data: unknown) => {
    const { heard, reply } = (data ?? {}) as { heard?: unknown; reply?: unknown };
    const clean = typeof reply === "string" ? reply.trim().replaceAll("ß", "ss") : "";
    if (!clean || !accept(clean)) return null;
    return { heard: typeof heard === "string" ? heard.trim() : "", reply: clean };
  };
  const { value, model } = await askModels(key, models, requestBody(request), parse, send);
  return { ...value, model };
}
