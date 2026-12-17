import { expect, test } from "@playwright/test";

test("a practice session survives a dropped connection and can be stopped", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/talk.html?fail=1");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#log li")).toHaveCount(1);
  await page.getByLabel("Your answer").fill("Der Not-Halt ist hier.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#log li")).toHaveCount(3);
  await expect(page.locator("#state")).toHaveText("listening");
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect(page.getByRole("button", { name: "Stop microphone" })).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("#state")).toHaveText("ended");
  await expect(page.getByRole("button", { name: "Use microphone" })).toBeDisabled();
  expect(errors).toEqual([]);
});

test("live mode sends a typed turn with the passphrase and shows the reply", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({ json: { ok: true, mode: "live" } }));
  const sent: string[] = [];
  await page.route("**/api/turn", (route) => {
    sent.push(route.request().headers()["x-passphrase"]);
    return route.fulfill({ json: { heard: "Hier.", reply: "Gut. Und die Schutzbrille?" } });
  });
  await page.goto("/talk.html");
  await page.getByLabel("Passphrase").fill("test passphrase");
  await page.getByLabel("Read replies aloud").uncheck();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("Your answer").fill("Hier.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#log li")).toHaveCount(3);
  expect(sent).toEqual(["test%20passphrase", "test%20passphrase"]);
  await page.route("**/api/analyze", (route) =>
    route.fulfill({
      json: { summary: "Хорошо.", mistakes: [{ said: "Hier.", better: "Er ist hier.", why: "Полное предложение." }], used: [], missed: ["die Gefahr"] },
    }),
  );
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("#mistakes li")).toHaveText("Hier. → Er ist hier.. Полное предложение.");
});

test("a browser recording converts to WAV", async ({ page }) => {
  await page.goto("/talk.html");
  const head = await page.evaluate(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      recorder.stop();
    });
    const path = "/wav.js";
    const { toBase64Wav } = await import(path);
    const audio: string = await toBase64Wav(new Blob(chunks), new AudioContext());
    return { start: audio.slice(0, 5), length: audio.length };
  });
  expect(head.start).toBe("UklGR");
  expect(head.length).toBeGreaterThan(10_000);
});
