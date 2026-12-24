// The level is analysed in the browser to find the end of a sentence.
// In the simulator nothing leaves the device; in live mode that sentence is sent as one recording.
import { type RefObject, useEffect, useRef, useState } from "react";
import { sendLog } from "../api.ts";
import type { createSession } from "../lib/session.ts";
import { createVad } from "../lib/vad.ts";
import { toBase64Wav } from "../lib/wav.ts";

type Session = ReturnType<typeof createSession>;

export function useMicrophone(session: RefObject<Session | null>, live: boolean) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const release = useRef<(() => void) | null>(null);
  const wanted = useRef(0);

  function stop() {
    wanted.current++;
    release.current?.();
    release.current = null;
    setOn(false);
  }

  async function start() {
    stop();
    setError("");
    const request = wanted.current;
    const current = session.current;
    if (!current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
      if (request !== wanted.current || ["ended", "error"].includes(current.state)) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      const context = new AudioContext();
      // Some phones create it suspended, and then nothing would be heard.
      context.resume().catch(() => {});
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const vad = createVad();
      let recorder: MediaRecorder | null = null;
      let since = 0;
      let speechAt: number | null = null;
      const drop = () => {
        if (recorder) recorder.ondataavailable = recorder.onstop = null;
        if (recorder?.state === "recording") recorder.stop();
        recorder = null;
        speechAt = null;
        vad.reset();
      };
      const send = () => {
        const chunks: Blob[] = [];
        const finished = recorder as MediaRecorder;
        recorder = null;
        speechAt = null;
        vad.reset();
        finished.ondataavailable = (e) => chunks.push(e.data);
        finished.onstop = async () => {
          try {
            const audio = await toBase64Wav(new Blob(chunks, { type: finished.mimeType }), context);
            await current.sayAudio(audio);
          } catch (e) {
            sendLog("warn", "talk.recording", (e as Error).name);
          }
        };
        finished.stop();
      };
      const timer = setInterval(() => {
        if (current.state !== "listening" || (live && window.speechSynthesis?.speaking)) return drop();
        const time = performance.now();
        // Restart an idle recording so silence does not pile up.
        if (live && recorder && speechAt === null && time - since > 15_000) drop();
        if (live && !recorder) {
          recorder = new MediaRecorder(stream);
          recorder.start();
          since = time;
        }
        analyser.getFloatTimeDomainData(samples);
        const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
        const event = vad.push(level, time);
        if (event?.type === "start") speechAt = time;
        if (event?.type === "noise") speechAt = null;
        const tooLong = speechAt !== null && time - speechAt > 20_000;
        if (live && recorder && (event?.type === "end" || tooLong)) send();
        else if (!live && event?.type === "end") current.say(`(spoken, ${((event.durationMs ?? 0) / 1000).toFixed(1)} s)`);
      }, 50);
      release.current = () => {
        clearInterval(timer);
        drop();
        for (const track of stream.getTracks()) track.stop();
        context.close();
      };
      // A phone call or another app can take the microphone away.
      for (const track of stream.getTracks()) {
        track.onended = () => {
          stop();
          setError("microphone lost, tap the button to continue");
          sendLog("warn", "talk.mic", "track_ended");
        };
      }
      setOn(true);
    } catch (e) {
      sendLog("warn", "talk.mic", (e as Error).name);
      setError(`microphone unavailable: ${(e as Error).name}`);
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: release the device when the screen closes
  useEffect(() => stop, []);

  return { on, error, start, stop };
}
