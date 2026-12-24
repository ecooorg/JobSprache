import type { Transport, TurnInput } from "./types.ts";

// Scripted stand-in for the voice provider. It does not understand what was said.
export function createMockTransport(
  scenario: { opening: string; terms: string[] },
  { delayMs = 250, failures = 0 } = {},
): Transport {
  let turn = 0;
  let remaining = failures;
  let open = false;
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, delayMs));
  return {
    async connect() {
      await wait();
      open = true;
    },
    async send(text: TurnInput) {
      await wait();
      if (!open) throw new Error("not_connected");
      if (text && remaining > 0) {
        remaining--;
        throw new Error("simulated_drop");
      }
      if (!text) return scenario.opening;
      if (turn >= scenario.terms.length) return "Vielen Dank, das war alles. Bis zum nächsten Mal!";
      const term = scenario.terms[turn++];
      return `Verstanden. Erklären Sie mir bitte mehr und benutzen Sie dabei: ${term}.`;
    },
    close() {
      open = false;
    },
  };
}
