// Local end-of-speech detection from a microphone level (0..1). Nothing is recorded or sent.
export type VadEvent = { type: "start" } | { type: "noise" } | { type: "end"; durationMs: number };

export function createVad({ threshold = 0.04, silenceMs = 700, minSpeechMs = 250 } = {}) {
  let startedAt: number | null = null;
  let lastVoiceAt = 0;
  return {
    push(level: number, now: number): VadEvent | null {
      if (level >= threshold) {
        lastVoiceAt = now;
        if (startedAt === null) {
          startedAt = now;
          return { type: "start" };
        }
        return null;
      }
      if (startedAt === null || now - lastVoiceAt < silenceMs) return null;
      const durationMs = lastVoiceAt - startedAt;
      startedAt = null;
      return durationMs >= minSpeechMs ? { type: "end", durationMs } : { type: "noise" };
    },
    reset() {
      startedAt = null;
    },
  };
}
