import { describe, expect, it, vi } from "vitest";
import { acceptableReply, parseTurn } from "../src/dialogue";
import { accessCode } from "../src/learners";
import { connectionFromProtocols, consumeLiveTicket } from "../src/live-route";
import { askGemini, askModels, cascade, type TurnRequest, withRetry } from "../src/gemini";
import { createLiveTransport } from "../web/src/lib/live-transport.js";
import { createSession } from "../web/src/lib/session.js";
import { encodeWav } from "../web/src/lib/wav.js";
import worker, { type Env } from "../src/worker";
import { testDb } from "./d1";

const request: TurnRequest = { system: "s", history: [], input: { text: "Hallo" } };
const answer = (reply: string, heard = "Hallo") =>
  Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ heard, reply }) }] } }] });
const scenario = { id: "safety-stop", opening: "Grüezi." };
const turn = { scenarioId: "safety-stop", history: [], text: "Der Not-Halt ist hier." };

describe("model cascade", () => {
  it("falls back to the next model and normalises Swiss spelling", async () => {
    const send = vi.fn().mockResolvedValueOnce(new Response("", { status: 429 })).mockResolvedValueOnce(answer("Weiß?"));
    const result = await askGemini("k", cascade("a, b"), request, undefined, send);
    expect(result).toEqual({ heard: "Hallo", reply: "Weiss?", model: "b" });
  });
  it("stops at a refused key and skips rejected replies", async () => {
    const refused = vi.fn().mockResolvedValue(new Response("", { status: 403 }));
    await expect(askGemini("k", ["a", "b"], request, undefined, refused)).rejects.toThrow("a: http_403");
    expect(refused).toHaveBeenCalledTimes(1);
    const bad = vi.fn().mockImplementation(async () => answer("x"));
    await expect(askGemini("k", ["a", "b"], request, () => false, bad)).rejects.toThrow("b: rejected_reply");
  });
});

describe("slow and failing providers", () => {
  const ok = () => Response.json({ candidates: [{ content: { parts: [{ text: "1" }] } }] });
  const value = (data: unknown) => data as number;

  it("starts the next model when the first stays silent and cancels the loser", async () => {
    vi.useFakeTimers();
    let cancelled = false;
    const send = vi.fn((url: string, init: RequestInit) =>
      url.includes("/slow:")
        ? new Promise<Response>((_, reject) => {
            init.signal?.addEventListener("abort", () => {
              cancelled = true;
              reject(init.signal?.reason);
            });
          })
        : Promise.resolve(ok()),
    );
    const result = askModels("k", ["slow", "fast"], {}, value, send as typeof fetch, 2500);
    await vi.advanceTimersByTimeAsync(2499);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ value: 1, model: "fast" });
    expect(cancelled).toBe(true);
    vi.useRealTimers();
  });
  it("gives the first model a second chance", async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(ok());
    expect((await askModels("k", withRetry(["a", "b"]), {}, value, send)).model).toBe("a");
  });
});

describe("turn input", () => {
  it("accepts text or audio for a known scenario only", () => {
    expect(parseTurn(turn)?.system).toContain("Swiss Standard German");
    expect(parseTurn({ ...turn, text: undefined, audio: "UklGRg==" })?.input).toEqual({ audio: "UklGRg==" });
    expect(parseTurn({ ...turn, scenarioId: "other" })).toBeNull();
    expect(parseTurn({ ...turn, history: [{ role: "system", text: "x" }] })).toBeNull();
    expect(parseTurn({ ...turn, text: " " })).toBeNull();
    expect(acceptableReply("Gut. Wo ist der Not-Halt?")).toBe(true);
  });
});

describe("live websocket subprotocols", () => {
  const ticket = "a".repeat(64);
  it("accepts exactly one valid ticket and a bounded session-resume handle", () => {
    const resume = btoa("resume-handle").replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, resume.${resume}, slot.key_3`)).toEqual({
      ticket, resumeHandle: "resume-handle", slot: "key_3",
    });
  });
  it("rejects malformed, duplicate or unknown protocol values", () => {
    expect(connectionFromProtocols(null)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket.toUpperCase()}`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, ticket.${ticket}`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, resume.%%%`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, slot.key_10`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, slot.`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, jobsprache.v1, ticket.${ticket}`)).toBeNull();
    expect(connectionFromProtocols(`jobsprache.v1, ticket.${ticket}, extra.value`)).toBeNull();
  });
});

describe("streaming voice feature flag", () => {
  it("is disabled by default and requires a WebSocket upgrade when enabled", async () => {
    const off = await worker.fetch(new Request("https://x.test/api/live"), {
      ASSETS: { fetch: async () => new Response() },
      DB: testDb().db,
      GEMINI_API_KEY: "test-key",
      APP_PASSPHRASE: "zäme schaffe 2026",
    });
    expect(off.status).toBe(404);
    const ticketOff = await worker.fetch(new Request("https://x.test/api/live-ticket", { method: "POST" }), {
      ASSETS: { fetch: async () => new Response() },
      DB: testDb().db,
      GEMINI_API_KEY: "test-key",
      APP_PASSPHRASE: "zäme schaffe 2026",
    });
    expect(ticketOff.status).toBe(404);
    const on = await worker.fetch(new Request("https://x.test/api/live"), {
      ASSETS: { fetch: async () => new Response() },
      DB: testDb().db,
      GEMINI_API_KEY: "test-key",
      APP_PASSPHRASE: "zäme schaffe 2026",
      STREAMING_VOICE_ENABLED: "true",
    });
    expect(on.status).toBe(426);
  });
});

describe("/api/live-ticket", () => {
  it("issues a short-lived ticket and stores only its hash", async () => {
    const db = testDb().db;
    const response = await worker.fetch(new Request("https://x.test/api/live-ticket", {
      method: "POST",
      headers: {
        origin: "https://x.test",
        "x-passphrase": encodeURIComponent("zäme schaffe 2026"),
      },
    }), {
      ASSETS: { fetch: async () => new Response() },
      DB: db,
      GEMINI_API_KEY: "test-key",
      APP_PASSPHRASE: "zäme schaffe 2026",
      STREAMING_VOICE_ENABLED: "true",
    });
    expect(response.status).toBe(200);
    const { ticket, expiresIn } = await response.json() as { ticket: string; expiresIn: number };
    expect(ticket).toMatch(/^[0-9a-f]{64}$/);
    expect(expiresIn).toBe(60);
    const stored = await db.prepare("SELECT token_hash FROM live_tickets").first<{ token_hash: string }>();
    expect(stored?.token_hash).not.toBe(ticket);
    expect(await consumeLiveTicket(db, ticket)).toBe(true);
    expect(await consumeLiveTicket(db, ticket)).toBe(false);
    const expiredResponse = await worker.fetch(new Request("https://x.test/api/live-ticket", {
      method: "POST",
      headers: { origin: "https://x.test", "x-passphrase": encodeURIComponent("zäme schaffe 2026") },
    }), {
      ASSETS: { fetch: async () => new Response() },
      DB: db,
      GEMINI_API_KEY: "test-key",
      APP_PASSPHRASE: "zäme schaffe 2026",
      STREAMING_VOICE_ENABLED: "true",
    });
    const expired = await expiredResponse.json() as { ticket: string };
    await db.prepare("UPDATE live_tickets SET expires_at = '2000-01-01T00:00:00.000Z'").run();
    expect(await consumeLiveTicket(db, expired.ticket)).toBe(false);
  });
});

describe("/api/turn", () => {
  const live = { GEMINI_API_KEY: "test-key", APP_PASSPHRASE: "zäme schaffe 2026" };
  const env = (over: Partial<Env> = {}): Env => ({
    ASSETS: { fetch: async () => new Response() },
    DB: testDb().db,
    MODEL_CASCADE_STRONG: "m",
    ...live,
    ...over,
  });
  const post = (e: Env, body: unknown, passphrase = live.APP_PASSPHRASE) =>
    worker.fetch(
      new Request("https://x.test/api/turn", {
        method: "POST",
        headers: { "x-passphrase": encodeURIComponent(passphrase) },
        body: JSON.stringify(body),
      }),
      e,
    );

  it("is closed without secrets, with a short passphrase or a wrong one", async () => {
    expect((await post(env({ GEMINI_API_KEY: undefined }), turn)).status).toBe(503);
    expect((await post(env({ APP_PASSPHRASE: "123456789" }), turn)).status).toBe(503);
    expect((await post(env({ APP_PASSPHRASE: "1234567890" }), turn, "wrong")).status).toBe(401);
    expect((await post(env(), turn, "wrong passphrase")).status).toBe(401);
    const limited = env({ AUTH_LIMIT: { limit: async () => ({ success: false }) } });
    expect((await post(limited, turn)).status).toBe(429);
  });
  it("uses the shared pool when key slot zero is not configured", async () => {
    const upstream = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer("Gut."));
    const e = env({ GEMINI_API_KEY: undefined, GEMINI_API_KEY_3: "third-slot-key" });
    expect((await post(e, turn)).status).toBe(200);
    expect(upstream.mock.calls[0][1]?.headers).toMatchObject({ "x-goog-api-key": "third-slot-key" });
    upstream.mockRestore();
  });
  it("answers a turn and reports upstream failures without details", async () => {
    const upstream = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(answer("Und dann?"));
    const e = env();
    expect(await (await post(e, turn)).json()).toMatchObject({ reply: "Und dann?" });
    upstream.mockResolvedValueOnce(new Response("secret detail", { status: 500 }));
    const failed = await post(e, turn);
    expect([failed.status, await failed.json()]).toEqual([502, { error: "upstream" }]);
    upstream.mockRestore();
  });
  it("rotates the shared key pool across learner accounts", async () => {
    const upstream = vi.spyOn(globalThis, "fetch").mockImplementation(async () => answer("Gut?"));
    const e = env({ GEMINI_API_KEY_3: "key-of-three" });
    const code = await accessCode(live.APP_PASSPHRASE, 3);
    expect((await post(e, turn, code)).status).toBe(200);
    expect(upstream.mock.calls[0][1]?.headers).toMatchObject({ "x-goog-api-key": live.GEMINI_API_KEY });
    const learnerFour = await accessCode(live.APP_PASSPHRASE, 4);
    expect((await post(e, turn, learnerFour)).status).toBe(200);
    expect(upstream.mock.calls[1][1]?.headers).toMatchObject({ "x-goog-api-key": "key-of-three" });
    const learnerTen = await accessCode(live.APP_PASSPHRASE, 10);
    expect(learnerTen.startsWith("10-")).toBe(true);
    expect((await post(e, turn, learnerTen)).status).toBe(200);
    expect(upstream.mock.calls[2][1]?.headers).toMatchObject({ "x-goog-api-key": live.GEMINI_API_KEY });
    expect((await post(e, turn, code.replace("3-", "4-"))).status).toBe(401);
    expect(upstream).toHaveBeenCalledTimes(3);
    upstream.mockRestore();
  });
  it("shows access codes to the Owner only", async () => {
    const get = async (secret: string) =>
      worker.fetch(new Request("https://x.test/api/learners", { headers: { "x-passphrase": encodeURIComponent(secret) } }), env());
    const list = (await (await get(live.APP_PASSPHRASE)).json()) as { code: string }[];
    expect(list).toHaveLength(10);
    expect(list[9].code.startsWith("10-")).toBe(true);
    expect((await get(list[0].code)).status).toBe(401);
  });
});

describe("live transport", () => {
  it("shows what was heard and does not retry a wrong passphrase", async () => {
    const send = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return body.check ? Response.json({ ok: true }) : Response.json({ heard: "Hier.", reply: "Gut?" });
    });
    const messages: string[] = [];
    const options = { onState: () => {}, onEvent: () => {}, onMessage: (who: string, t: string) => messages.push(`${who}:${t}`) };
    const session = createSession({ ...options, transport: createLiveTransport(scenario, "p", send) });
    await session.start();
    await session.sayAudio("UklGRg==");
    expect(messages).toEqual(["coach:Grüezi.", "you:Hier.", "coach:Gut?"]);
    session.stop();

    const denied = vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 }));
    const closed = createSession({ ...options, transport: createLiveTransport(scenario, "p", denied) });
    await closed.start();
    expect(closed.state).toBe("error");
    expect(denied).toHaveBeenCalledTimes(1);
  });
  it("passes cancellation signals through to the dialogue fetch", async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ ok: true }));
    const transport = createLiveTransport(scenario, "p", send);
    const controller = new AbortController();
    await transport.connect({ signal: controller.signal });
    expect(send.mock.calls[0][1].signal).toBe(controller.signal);
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
  });
  it("writes a valid WAV header", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1]));
    expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe("RIFF");
    expect(wav.length).toBe(50);
  });
});
