// Conversation state machine, independent of the page and of the voice provider.
// A transport has connect(), send(text or {audio}) -> reply text or {heard, reply}, and close().
export const SESSION_LIMIT_MS = 10 * 60 * 1000;
export const REPLY_TIMEOUT_MS = 8000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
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
}) {
  let state = "idle";
  let generation = 0; // replies from an earlier session are ignored
  let limitTimer;
  let activeController;

  const set = (next) => {
    state = next;
    onState(next);
  };

  function end(next = "ended") {
    generation++;
    clearTimeout(limitTimer);
    activeController?.abort();
    activeController = undefined;
    transport.close();
    set(next);
  }

  async function invoke(operation) {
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

  async function request(text, id) {
    try {
      return await invoke((signal) => transport.send(text, { signal }));
    } catch (error) {
      // A wrong passphrase or a used-up cap will not get better by reconnecting.
      if (id !== generation || error.fatal) throw error;
      onEvent("warn", "talk.reconnect", error.message);
      set("reconnecting");
      transport.close();
      await invoke((signal) => transport.connect({ signal }));
      if (id !== generation) throw error;
      return await invoke((signal) => transport.send(text, { signal }));
    }
  }

  async function turn(text) {
    const id = generation;
    const started = now();
    onEvent("info", "talk.turn.start", "started", 0);
    set("thinking");
    try {
      const reply = await request(text, id);
      if (id !== generation) return;
      onEvent("info", "talk.reply", "ok", now() - started);
      const answer = typeof reply === "string" ? { reply } : reply;
      if (typeof text !== "string") onMessage("you", answer.heard || "(not understood)");
      onMessage("coach", answer.reply);
      set("listening");
    } catch (error) {
      if (id !== generation) return;
      onEvent("error", "talk.failed", error.message);
      end("error");
      onEvent("info", "talk.ended", error.message);
    }
  }

  return {
    get state() {
      return state;
    },
    async start() {
      if (!["idle", "ended", "error"].includes(state)) return;
      const id = ++generation;
      set("connecting");
      try {
        await invoke((signal) => transport.connect({ signal }));
      } catch (error) {
        if (id !== generation) return;
        onEvent("error", "talk.connect", error.message);
        end("error");
        return;
      }
      if (id !== generation) return;
      limitTimer = setTimeout(() => end(), SESSION_LIMIT_MS);
      await turn("");
    },
    // Both return false when the session is not ready for a new turn.
    async say(text) {
      const clean = text.trim();
      if (state !== "listening" || !clean) return false;
      onMessage("you", clean);
      await turn(clean);
      return true;
    },
    async sayAudio(audio) {
      if (state !== "listening" || !audio) return false;
      await turn({ audio });
      return true;
    },
    stop() {
      if (!["idle", "ended", "error"].includes(state)) end();
    },
  };
}
