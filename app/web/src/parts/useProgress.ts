import { useEffect, useState } from "react";
import { api, type Progress, sendLog } from "../api.ts";
import { useStore } from "../store.ts";

export function useProgress(kind: string) {
  const { code, ready } = useStore();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!ready) return;
    api<Progress>("/api/progress", code).then(
      (p) => {
        setProgress(p);
        setError("");
      },
      (e: Error) => {
        setError(e.message);
        sendLog("warn", `${kind}.error`, e.message);
      },
    );
  }, [ready, code, kind]);
  return { progress, error };
}
