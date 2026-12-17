// Each learner spends only their own Gemini key. Learner 0 is the Owner (APP_PASSPHRASE);
// learners 1-9 get an access code derived from it, so no further secrets are needed. The Owner's API key
// is mixed in: its randomness stops a learner from guessing a short passphrase from their own code.
export const LEARNERS = 10;

export const keyName = (learner: number) => (learner ? `GEMINI_API_KEY_${learner}` : "GEMINI_API_KEY");

export async function accessCode(passphrase: string, ownerKey: string, learner: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(`${ownerKey}\n${passphrase}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`learner:${learner}`)));
  return `${learner}-${Array.from(mac.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
