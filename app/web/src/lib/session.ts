// Conversation state machine, independent of the page and of the voice provider.
// A transport has connect(), send(text or {audio}) -> reply text or {heard, reply}, and close().
import type { Reply, Transport, TurnInput } from "./types.ts";

export type State = "idle" | "connecting" | "listening" | "thinking" | "reconnecting" | "ended" | "error";

export interface SessionOptions {
  transport: Transport;
  onState: (state: State) => void;
  onMessage: (who: "you" | "coach", text: string) => void;
  onEvent: (level: string, kind: string, message: string, ms?: number) => void;
  timeoutMs?: number;
  now?: () => number;
}

export const SESSION_LIMIT_MS = 10 * 60 * 1000;
export const REPLY_TIMEOUT_MS = 8000;
export const MAX_FAILED_TURNS = 3; // in a row

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createSession({
  transport,
  onState,
  onMessage,
  onEvent,
  timeoutMs = REPLY_TIMEOUT_MS,
  now = () => performance.now(),
}: SessionOptions) {
  let state: State = "idle";
  let generation = 0; // replies from an earlier session are ignored
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  let activeController: AbortController | undefined;
  let failed = 0;

  const set = (next: State) => {
    state = next;
    onState(next);
  };

  function end(next: State = "ended") {
    generation++;
    clearTimeout(limitTimer);
    activeController?.abort();
    activeController = undefined;
    transport.close();
    set(next);
  }

  async function invoke<T>(operation: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    activeController = controller;
    try {
      return await withTimeout(operation(controller.signal), timeoutMs);
    } catch (error) {
      controller.abort();
      throw error;
    } finally {
      if (activeController === controller) activeController = undefined;
    }
  }

  async function request(text: TurnInput, id: number): Promise<Reply> {
    try {
      return await invoke((signal) => transport.send(text, { signal }));
    } catch (error) {
      // A wrong passphrase or a used-up cap will not get better by reconnecting.
      if (id !== generation || (error as { fatal?: boolean }).fatal) throw error;
      onEvent("warn", "talk.reconnect", (error as Error).message);
      set("reconnecting");
      transport.close();
      await invoke((signal) => transport.connect({ signal }));
      if (id !== generation) throw error;
      return await invoke((signal) => transport.send(text, { signal }));
    }
  }

  async function turn(text: TurnInput) {
    const id = generation;
    const started = now();
    onEvent("info", "talk.turn.start", "started", 0);
    set("thinking");
    try {
      const reply = await request(text, id);
      if (id !== generation) return;
      failed = 0;
      onEvent("info", "talk.reply", "ok", now() - started);
      const answer = typeof reply === "string" ? { reply } : reply;
      if (typeof text !== "string") onMessage("you", answer.heard || "(not understood)");
      onMessage("coach", answer.reply);
      set("listening");
    } catch (error) {
      if (id !== generation) return;
      // One lost reply must not cost the conversation: the learner can say it again.
      if (text !== "" && !(error as { fatal?: boolean }).fatal && ++failed < MAX_FAILED_TURNS) {
        onEvent("warn", "talk.turn.failed", (error as Error).message);
        set("listening");
        return;
      }
      onEvent("error", "talk.failed", (error as Error).message);
      end("error");
      onEvent("info", "talk.ended", (error as Error).message);
    }
  }

  return {
    get state() {
      return state;
    },
    async start() {
      if (!["idle", "ended", "error"].includes(state)) return;
      const id = ++generation;
      failed = 0;
      set("connecting");
      try {
        await invoke((signal) => transport.connect({ signal }));
      } catch (error) {
        if (id !== generation) return;
        onEvent("error", "talk.connect", (error as Error).message);
        end("error");
        return;
      }
      if (id !== generation) return;
      limitTimer = setTimeout(() => {
        onEvent("info", "talk.limit", "ten minutes");
        end();
      }, SESSION_LIMIT_MS);
      await turn("");
    },
    // Both return false when the session is not ready for a new turn.
    async say(text: string) {
      const clean = text.trim();
      if (state !== "listening" || !clean) return false;
      onMessage("you", clean);
      await turn(clean);
      return true;
    },
    async sayAudio(audio: string) {
      if (state !== "listening" || !audio) return false;
      await turn({ audio });
      return true;
    },
    stop() {
      if (!["idle", "ended", "error"].includes(state)) end();
    },
  };
}
