// Settings shared by all screens. The code is kept for this tab only, preferences on the device.
import { createContext, useContext, useState } from "react";
import type { Health, Scenario } from "./api.ts";
import { LANGUAGES, type Language } from "../../src/languages.ts";

function stored(area: () => Storage, key: string, fallback: string) {
  try {
    return area().getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function useStored(key: string, fallback: string, area: () => Storage = () => localStorage) {
  const [value, set] = useState(() => stored(area, key, fallback));
  return [
    value,
    (next: string) => {
      set(next);
      try {
        area().setItem(key, next);
      } catch {}
    },
  ] as const;
}

export function initialLanguage(): Language {
  const short = navigator.language.slice(0, 2);
  return short in LANGUAGES ? (short as Language) : "ru";
}

export interface Store {
  health: Health | null;
  offline: boolean;
  scenarios: Scenario[];
  code: string;
  setCode: (code: string) => void;
  lang: string;
  setLang: (lang: string) => void;
  /** True once the server can be asked for this learner's data. */
  ready: boolean;
}

export const StoreContext = createContext<Store | null>(null);
export const useStore = () => useContext(StoreContext) as Store;
