// Settings shared by all screens. The code is kept for this tab only, preferences on the device.
import { createContext, useContext, useState } from "react";
import type { Health, Me, Scenario } from "./api.ts";
import type { Ui } from "./ui.ts";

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

export interface Store {
  health: Health | null;
  offline: boolean;
  scenarios: Scenario[];
  code: string;
  setCode: (code: string) => void;
  /** Who the server says is signed in; null until then. */
  me: Me | null;
  /** True once the server can be asked for this learner's data. */
  ready: boolean;
  /** The interface chosen on this device. */
  ui: Ui;
}

export const StoreContext = createContext<Store | null>(null);
export const useStore = () => useContext(StoreContext) as Store;
