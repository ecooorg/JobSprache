import { afterEach, describe, expect, it, vi } from "vitest";
import { createSession, SESSION_LIMIT_MS } from "../web/src/lib/session.js";

afterEach(() => vi.useRealTimers());

describe("a ten-minute conversation", () => {
  it("survives a dropped connection every few turns and ends at the limit", async () => {
    vi.useFakeTimers();
    let calls = 0;
    const transport = {
      connect: async () => {},
      send: async () => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        if (++calls % 7 === 0) throw new Error("drop");
        return "Weiter?";
      },
      close: () => {},
    };
    const events: string[] = [];
    const session = createSession({
      transport,
      onState: () => {},
      onMessage: () => {},
      onEvent: (_level: string, kind: string) => events.push(kind),
    });
    const started = session.start();
    await vi.advanceTimersByTimeAsync(2000);
    await started;
    let turns = 0;
    for (let at = 2000; at + 30_000 < SESSION_LIMIT_MS; at += 20_000) {
      const turn = session.say("Ja.");
      await vi.advanceTimersByTimeAsync(20_000);
      expect(await turn).toBe(true);
      expect(session.state).toBe("listening");
      turns++;
    }
    expect(turns).toBeGreaterThanOrEqual(28);
    expect(events.filter((e) => e === "talk.reconnect").length).toBeGreaterThanOrEqual(3);
    expect(events).not.toContain("talk.failed");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(session.state).toBe("ended");
  });
});
