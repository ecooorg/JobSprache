import scenarios from "../data/scenarios.json";
import { insertEvent } from "./diag";
import { isLive, json, learnerOf } from "./http";
import { nextGeminiKeys } from "./learners";
import type { Env } from "./worker";

const PROTOCOL = "jobsprache.v1";
const LIVE_MODEL_DEFAULT = "gemini-3.8-live";
const SETUP_TIMEOUT_MS = 8000;

function decodeProtocolValue(token: string, prefix: string): string | null {
  try {
    const encoded = token.slice(prefix.length).replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(encoded + "=".repeat((4 - (encoded.length % 4)) % 4));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

export function connectionFromProtocols(
  header: string | null,
): { ticket: string; resumeHandle: string | null; slot: string | null } | null {
  const protocols = (header ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (protocols.filter((value) => value === PROTOCOL).length !== 1) return null;
  const unknown = protocols.filter((value) =>
    value !== PROTOCOL && !value.startsWith("ticket.") && !value.startsWith("resume.") && !value.startsWith("slot."),
  );
  if (unknown.length) return null;
  const tickets = protocols.filter((value) => value.startsWith("ticket."));
  if (tickets.length !== 1 || !/^[0-9a-f]{64}$/.test(tickets[0].slice(7))) return null;
  const resumes = protocols.filter((value) => value.startsWith("resume."));
  if (resumes.length > 1) return null;
  const resumeHandle = resumes.length ? decodeProtocolValue(resumes[0], "resume.") : null;
  if (resumes.length && (!resumeHandle || resumeHandle.length > 4096)) return null;
  const slots = protocols.filter((value) => value.startsWith("slot."));
  if (slots.length > 1) return null;
  const slot = slots.length ? slots[0].slice(5) : null;
  if (slot !== null && !/^key_[0-9]$/.test(slot)) return null;
  return { ticket: tickets[0].slice(7), resumeHandle, slot };
}
export async function consumeLiveTicket(db: D1Database, ticket: string): Promise<boolean> {
  const consumed = await db.prepare(
    "DELETE FROM live_tickets WHERE token_hash = ?1 AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') RETURNING token_hash",
  ).bind(await ticketHash(ticket)).first<{ token_hash: string }>();
  return Boolean(consumed);
}

async function ticketHash(ticket: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ticket)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function liveTicketRoute(request: Request, env: Env, url: URL): Promise<Response> {
  if (env.STREAMING_VOICE_ENABLED !== "true") return json({ error: "not_found" }, 404);
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (request.headers.get("origin") !== url.origin) return json({ error: "forbidden" }, 403);
  const learner = await learnerOf(request, env);
  if (learner instanceof Response) return learner;
  if (!env.DB) return json({ error: "no_database" }, 503);
  await env.DB.prepare("DELETE FROM live_tickets WHERE expires_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')").run();
  const ticket = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  await env.DB.prepare("INSERT INTO live_tickets (token_hash, expires_at) VALUES (?1, ?2)")
    .bind(await ticketHash(ticket), expiresAt)
    .run();
  return json({ ticket, expiresIn: 60 });
}function systemPrompt(scenario: (typeof scenarios)[number]): string {
  return [
    "You are a patient workplace German conversation coach for an adult learner in Chur, Switzerland.",
    "Speak concise, natural Swiss Standard German. Do not invent Churerdeutsch words or claim a dialect form is verified when it is not.",
    "Use the scenario role and goals below. Ask one clear question at a time and wait for the learner.",
    "Correct only meaningful errors, briefly and kindly. Keep safety instructions accurate; never suggest bypassing machine guards, lockout procedures or emergency stops.",
    "The learner may speak with a non-native accent. Prioritise intelligibility and workplace communication over accent imitation.",
    `Begin by saying this exact opening: ${scenario.opening}`,
    `Your role: ${scenario.role}`,
    `Goals: ${scenario.goals.join("; ")}`,
    `Important terms: ${scenario.terms.join(", ")}`,
    `Useful vocabulary: ${scenario.vocabulary.map(([de, ru]) => `${de} (${ru})`).join("; ")}`,
  ].join("\n");
}

async function openGeminiSession(
  key: string,
  scenario: (typeof scenarios)[number],
  model: string,
  resumeHandle: string | null,
): Promise<{ socket: WebSocket; setupMessage: string; pending: string[] }> {
  const endpoint = "https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";
  const response = await fetch(endpoint, { headers: { Upgrade: "websocket", "x-goog-api-key": key } });
  const socket = response.webSocket;
  if (!socket) {
    await response.body?.cancel();
    throw new Error(`handshake_${response.status}`);
  }
  socket.binaryType = "arraybuffer";
  socket.accept({ allowHalfOpen: true });
  const pending: string[] = [];
  let setupMessage = "";
  let onMessage: ((event: MessageEvent) => void) | undefined;
  let onError: (() => void) | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("setup_timeout")), SETUP_TIMEOUT_MS);
      onMessage = (event: MessageEvent) => {
        if (typeof event.data !== "string") return;
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        if (message.setupComplete) {
          setupMessage = event.data;
          clearTimeout(timer);
          resolve();
        } else if (message.error) {
          clearTimeout(timer);
          reject(new Error("setup_rejected"));
        } else {
          pending.push(event.data);
        }
      };
      onError = () => {
        clearTimeout(timer);
        reject(new Error("upstream_socket_error"));
      };
      socket.addEventListener("message", onMessage);
      socket.addEventListener("error", onError);
      socket.send(JSON.stringify({
        setup: {
          model: `models/${model}`,
          generationConfig: { responseModalities: ["AUDIO"] },
          systemInstruction: { parts: [{ text: systemPrompt(scenario) }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          realtimeInputConfig: {
            automaticActivityDetection: { disabled: false, silenceDurationMs: 700 },
          },
          sessionResumption: resumeHandle ? { handle: resumeHandle } : {},
          contextWindowCompression: {
            triggerTokens: "10000",
            slidingWindow: { targetTokens: "512" },
          },
        },
      }));
    });
  } catch (error) {
    try { socket.close(1011, "setup_failed"); } catch { /* already closed */ }
    throw error;
  } finally {
    if (onMessage) socket.removeEventListener("message", onMessage);
    if (onError) socket.removeEventListener("error", onError);
  }
  return { socket, setupMessage, pending };
}

function validCloseCode(code: number): number {
  return code === 1000 || (code >= 3000 && code <= 4999) ? code : 1011;
}

function bridge(server: WebSocket, upstream: WebSocket, onFirstAudio: (ms: number) => void): void {
  let lastInputAt: number | null = null;
  let measured = false;
  server.accept({ allowHalfOpen: true });
  upstream.addEventListener("message", (event) => {
    if (typeof event.data === "string") {
      try {
        const message = JSON.parse(event.data) as { serverContent?: { inputTranscription?: { text?: string }; modelTurn?: { parts?: Array<{ inlineData?: { mimeType?: string }; inline_data?: { mime_type?: string } }> }; turnComplete?: boolean; interrupted?: boolean } };
        const content = message.serverContent;
        if (content?.inputTranscription?.text && !measured) lastInputAt = Date.now();
        const hasAudio = content?.modelTurn?.parts?.some((part) =>
          (part.inlineData?.mimeType ?? part.inline_data?.mime_type ?? "").startsWith("audio/pcm"),
        );
        if (hasAudio && lastInputAt !== null && !measured) {
          measured = true;
          onFirstAudio(Date.now() - lastInputAt);
        }
        if (content?.turnComplete || content?.interrupted) {
          lastInputAt = null;
          measured = false;
        }
      } catch {
        // Non-JSON provider frames are forwarded unchanged.
      }
    }
    if (server.readyState !== WebSocket.CLOSED && server.readyState !== WebSocket.CLOSING) {
      try { server.send(event.data as string | ArrayBuffer); } catch { /* peer disconnected */ }
    }
  });
  server.addEventListener("message", (event) => {
    if (typeof event.data !== "string" || event.data.length > 100_000) {
      server.close(1009, "invalid_message");
      return;
    }
    try {
      const message = JSON.parse(event.data) as Record<string, unknown>;
      if (!message.realtimeInput) {
        server.close(1008, "realtime_input_only");
        return;
      }
      if (upstream.readyState === WebSocket.OPEN) upstream.send(event.data);
    } catch {
      server.close(1008, "invalid_json");
    }
  });
  server.addEventListener("close", (event) => {
    if (upstream.readyState === WebSocket.OPEN) upstream.close(validCloseCode(event.code), "client_closed");
  });
  upstream.addEventListener("close", (event) => {
    if (server.readyState === WebSocket.OPEN) server.close(validCloseCode(event.code), "provider_closed");
  });
  server.addEventListener("error", () => {
    if (upstream.readyState === WebSocket.OPEN) upstream.close(1011, "client_error");
  });
  upstream.addEventListener("error", () => {
    if (server.readyState === WebSocket.OPEN) server.close(1011, "provider_error");
  });
}

export async function liveRoute(request: Request, env: Env, url: URL, version: string): Promise<Response> {
  if (env.STREAMING_VOICE_ENABLED !== "true") return json({ error: "not_found" }, 404);
  if (!isLive(env)) return json({ error: "not_configured" }, 503);
  if (request.method !== "GET" || request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return json({ error: "websocket_required" }, 426);
  }
  const origin = request.headers.get("origin");
  if (origin !== url.origin) return json({ error: "forbidden" }, 403);
  const auth = connectionFromProtocols(request.headers.get("sec-websocket-protocol"));
  if (!auth) return json({ error: "unauthorized" }, 401);
  const scenarioId = url.searchParams.get("scenario");
  const scenario = scenarios.find((item) => item.id === scenarioId);
  if (!scenario) return json({ error: "bad_scenario" }, 400);
  if (!env.DB) return json({ error: "no_database" }, 503);
  if (!(await consumeLiveTicket(env.DB, auth.ticket))) return json({ error: "unauthorized" }, 401);
  const keys = await nextGeminiKeys(env.DB, (name) => env[name as keyof Env] as string | undefined);
  if (!keys.length) return json({ error: "no_key" }, 503);
  const model = env.LIVE_VOICE_MODEL || LIVE_MODEL_DEFAULT;
  const preferredIndex = auth.slot ? keys.findIndex((entry) => entry.slot === auth.slot) : -1;
  const orderedKeys = preferredIndex >= 0 ? [...keys.slice(preferredIndex), ...keys.slice(0, preferredIndex)] : keys;
  let upstream: WebSocket | undefined;
  let setupMessage = "";
  let pending: string[] = [];
  let slot = "";
  const started = Date.now();
  for (const entry of orderedKeys) {
    try {
      const opened = await openGeminiSession(entry.key, scenario, model, auth.resumeHandle);
      upstream = opened.socket;
      setupMessage = opened.setupMessage;
      pending = opened.pending;
      slot = entry.slot;
      break;
    } catch (error) {
      const rawReason = error instanceof Error ? error.message : "setup_failed";
      const reason = /^(handshake_\d{3}|setup_timeout|setup_rejected|upstream_socket_error)$/.test(rawReason) ? rawReason : "setup_failed";
      await insertEvent(env.DB, {
        level: "warn",
        kind: "live.key_error",
        message: `${entry.slot}|${reason}`,
        value_ms: null,
      }, version).catch(() => false);
    }
  }
  if (!upstream) return json({ error: "upstream" }, 502);
  await insertEvent(env.DB, {
    level: "info",
    kind: "live.model",
    message: `${slot}|${model}`,
    value_ms: Date.now() - started,
  }, version).catch(() => false);
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  bridge(server, upstream, (ms) => insertEvent(env.DB as D1Database, {
    level: "info",
    kind: "live.turn",
    message: `${slot}|${model}`,
    value_ms: ms,
  }, version).catch(() => false));
  server.send(JSON.stringify({ jobsprache: { slot } }));
  server.send(setupMessage);
  if (!auth.resumeHandle) {
    upstream.send(JSON.stringify({
      text: "Start the workplace practice conversation now.",
    }));
  }
  for (const message of pending) server.send(message);
  return new Response(null, {
    status: 101,
    headers: { "Sec-WebSocket-Protocol": PROTOCOL },
    webSocket: client,
  });
}
