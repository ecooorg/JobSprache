// The passphrase or access code, remembered for this tab only.
const KEY = "code";

export function bindCode(input) {
  try {
    input.value = sessionStorage.getItem(KEY) ?? "";
  } catch {}
  input.addEventListener("input", () => {
    try {
      sessionStorage.setItem(KEY, input.value);
    } catch {}
  });
}

export const codeHeader = (input) => ({ "x-passphrase": encodeURIComponent(input.value) });
