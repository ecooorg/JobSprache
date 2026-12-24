// Learner access codes identify learning profiles only.
export const LEARNER_COUNT = 10; // ten learner profiles, plus the Owner
export async function accessCode(passphrase: string, learner: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`jobsprache-access-v1\n${passphrase}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`learner:${learner}`)));
  return `${learner}-${Array.from(mac.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
