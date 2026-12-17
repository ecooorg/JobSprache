// Conversation state machine, independent of the page and of the voice provider.
// A transport has connect(), send(text) -> reply text, and close(). The live one replaces the mock later.
export const SESSION_LIMIT_MS = 10 * 60 * 1000;
export const REPLY_TIMEOUT_MS = 8000;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createSession({ transport, onState, onMessage, onEvent, now = () => performance.now() }) {
  let state = "idle";
  let generation = 0; // replies from an earlier session are ignored
  let limitTimer;

  const set = (next) => {
    state = next;
    onState(next);
  };

  function end(next = "ended") {
    generation++;
    clearTimeout(limitTimer);
    transport.close();
    set(next);
  }

  async function request(text, id) {
    try {
      return await withTimeout(transport.send(text), REPLY_TIMEOUT_MS);
    } catch (error) {
      if (id !== generation) throw error;
      onEvent("warn", "talk.reconnect", error.message);
      set("reconnecting");
      transport.close();
      await withTimeout(transport.connect(), REPLY_TIMEOUT_MS);
      if (id !== generation) throw error;
      return await withTimeout(transport.send(text), REPLY_TIMEOUT_MS);
    }
  }

  async function turn(text) {
    const id = generation;
    const started = now();
    set("thinking");
    try {
      const reply = await request(text, id);
      if (id !== generation) return;
      onEvent("info", "talk.reply", "ok", now() - started);
      onMessage("coach", reply);
      set("listening");
    } catch (error) {
      if (id !== generation) return;
      onEvent("error", "talk.failed", error.message);
      end("error");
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
        await withTimeout(transport.connect(), REPLY_TIMEOUT_MS);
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
    // Returns false when the session is not ready for a new turn.
    async say(text) {
      const clean = text.trim();
      if (state !== "listening" || !clean) return false;
      onMessage("you", clean);
      await turn(clean);
      return true;
    },
    stop() {
      if (!["idle", "ended", "error"].includes(state)) end();
    },
  };
}
