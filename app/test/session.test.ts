import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import scenarios from "../data/scenarios.json";
import { createMockTransport } from "../web/src/lib/mock-transport.ts";
import { createSession, REPLY_TIMEOUT_MS, SESSION_LIMIT_MS } from "../web/src/lib/session.ts";
import { createVad } from "../web/src/lib/vad.ts";

const scenario = scenarios[0];
type Transport = ReturnType<typeof createMockTransport>;

function setup(transport: Transport = createMockTransport(scenario, { delayMs: 10 })) {
  const states: string[] = [];
  const messages: string[] = [];
  const events: string[] = [];
  const session = createSession({
    transport,
    onState: (s: string) => states.push(s),
    onMessage: (who: string, text: string) => messages.push(`${who}:${text}`),
    onEvent: (_level: string, kind: string) => events.push(kind),
  });
  return { session, states, messages, events };
}
const run = async (promise: Promise<unknown>, ms = 100) => {
  await vi.advanceTimersByTimeAsync(ms);
  return promise;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("session", () => {
  it("opens with the scenario and answers a turn", async () => {
    const { session, messages, states, events } = setup();
    await run(session.start());
    expect(await run(session.say("  Hier ist der Not-Halt.  "))).toBe(true);
    expect(messages[0]).toBe(`coach:${scenario.opening}`);
    expect(messages[1]).toBe("you:Hier ist der Not-Halt.");
    expect(messages[2]).toContain(scenario.terms[0]);
    expect(states.at(-1)).toBe("listening");
    expect(events).toContain("talk.turn.start");
  });
  it("refuses empty and overlapping turns", async () => {
    const { session } = setup();
    await run(session.start());
    expect(await session.say("   ")).toBe(false);
    const first = session.say("eins");
    expect(await session.say("zwei")).toBe(false);
    await run(first);
  });
  it("reconnects once after a dropped connection", async () => {
    const { session, events, states } = setup(createMockTransport(scenario, { delayMs: 10, failures: 1 }));
    await run(session.start());
    await run(session.say("Hallo"));
    expect(events).toContain("talk.reconnect");
    expect(states.at(-1)).toBe("listening");
  });
  it("aborts a timed-out provider request before reconnecting and retrying", async () => {
    let sends = 0;
    let firstSignal: AbortSignal | undefined;
    const transport = {
      connect: async () => {},
      send: async (input: string, options?: { signal?: AbortSignal }) => {
        if (input === "") return scenario.opening;
        sends++;
        if (sends === 1) {
          firstSignal = options?.signal;
          return new Promise<string>((_resolve, reject) => {
            options?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
          });
        }
        return "Weiter?";
      },
      close: () => {},
    };
    const session = createSession({
      transport,
      onState: () => {},
      onMessage: () => {},
      onEvent: () => {},
      timeoutMs: 50,
    });
    await session.start();
    const pending = session.say("Hallo");
    await vi.advanceTimersByTimeAsync(50);
    await pending;
    expect(firstSignal?.aborted).toBe(true);
    expect(sends).toBe(2);
    expect(session.state).toBe("listening");
  });
  it("aborts an in-flight request when the learner stops the session", async () => {
    let signal: AbortSignal | undefined;
    let sends = 0;
    const transport = {
      connect: async () => {},
      send: async (input: string, options?: { signal?: AbortSignal }) => {
        if (input === "") return scenario.opening;
        sends++;
        signal = options?.signal;
        return new Promise<string>((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      },
      close: () => {},
    };
    const { session } = setup(transport as Transport);
    await run(session.start());
    const pending = session.say("Hallo");
    session.stop();
    await pending;
    expect(signal?.aborted).toBe(true);
    expect(sends).toBe(1);
    expect(session.state).toBe("ended");
  });
  it("keeps the conversation when one reply is lost, and ends after three in a row", async () => {
    const { session, events } = setup(createMockTransport(scenario, { delayMs: 10, failures: 6 }));
    await run(session.start());
    await run(session.say("eins"));
    expect(events).toContain("talk.turn.failed");
    expect(session.state).toBe("listening");
    await run(session.say("zwei"));
    await run(session.say("drei"));
    expect(events).toContain("talk.failed");
    expect(session.state).toBe("error");
  });
  it("ends at once when the password is refused", async () => {
    const refused = {
      connect: async () => {},
      send: async (input: string) => {
        if (input === "") return scenario.opening;
        throw Object.assign(new Error("wrong password"), { fatal: true });
      },
      close: () => {},
    };
    const { session, events } = setup(refused as Transport);
    await run(session.start());
    await run(session.say("Hallo"));
    expect(session.state).toBe("error");
    expect(events).not.toContain("talk.reconnect");
  });
  it("gives up on a provider that never answers", async () => {
    const silent = { connect: async () => {}, send: () => new Promise<string>(() => {}), close: () => {} };
    const { session } = setup(silent);
    await run(session.start(), REPLY_TIMEOUT_MS * 2 + 100);
    expect(session.state).toBe("error");
  });
  it("ignores a reply that arrives after stop", async () => {
    const { session, messages } = setup();
    await run(session.start());
    const pending = session.say("Hallo");
    session.stop();
    await run(pending);
    expect(messages.filter((m) => m.startsWith("coach:"))).toHaveLength(1);
    expect(session.state).toBe("ended");
  });
  it("stops at the time limit", async () => {
    const { session } = setup();
    await run(session.start());
    await vi.advanceTimersByTimeAsync(SESSION_LIMIT_MS);
    expect(session.state).toBe("ended");
  });
});

describe("end-of-speech detection", () => {
  it("reports a sentence after a pause and ignores clicks", () => {
    const vad = createVad({ threshold: 0.1, silenceMs: 500, minSpeechMs: 200 });
    expect(vad.push(0.5, 0)).toEqual({ type: "start" });
    vad.push(0.5, 600);
    expect(vad.push(0, 900)).toBeNull();
    expect(vad.push(0, 1100)).toEqual({ type: "end", durationMs: 600 });
    vad.push(0.5, 2000);
    expect(vad.push(0, 2600)).toEqual({ type: "noise" });
  });
});
