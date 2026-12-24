import { expect, test } from "@playwright/test";

test("a practice session survives a dropped connection and can be stopped", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/?fail=1#/practice");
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

test("live mode sends the passphrase, shows translations and feedback in the chosen language", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({ json: { ok: true, mode: "live" } }));
  await page.route("**/api/progress", (route) =>
    route.fulfill({ json: { topics: [], week: { reviews: 0, remembered: 0 }, next: "", practised: 0 } }),
  );
  const sent: string[] = [];
  await page.route("**/api/turn", (route) => {
    sent.push(route.request().headers()["x-passphrase"]);
    return route.fulfill({ json: { heard: "Hier.", reply: "Gut. Und die Schutzbrille?" } });
  });
  const translated: string[] = [];
  await page.route("**/api/translate", (route) => {
    const { text, lang } = route.request().postDataJSON();
    translated.push(text);
    return route.fulfill({ json: { translation: `${lang}: ${translated.length}` } });
  });
  let feedbackLanguage = "";
  await page.route("**/api/analyze", (route) => {
    feedbackLanguage = route.request().postDataJSON().lang;
    return route.fulfill({
      json: { summary: "Fine.", mistakes: [{ said: "Hier.", better: "Er ist hier.", why: "A full sentence." }], used: [], missed: ["die Gefahr"] },
    });
  });
  await page.goto("/#/practice");
  await page.getByLabel("Passphrase or access code").fill("test passphrase");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.locator("#lang").selectOption("en");
  await page.getByLabel("Read replies aloud").uncheck();
  await page.getByLabel("Hands-free").uncheck();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("Your answer").fill("Hier.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#log li")).toHaveCount(3);
  expect(sent).toEqual(["test%20passphrase", "test%20passphrase"]);
  await expect(page.locator("#log li.coach").last()).toContainText("en: 2");
  expect(translated).toHaveLength(2); // once per reply
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("#mistakes li")).toContainText("Hier. → Er ist hier.");
  await expect(page.locator("#mistakes li")).toContainText("A full sentence.");
  expect(feedbackLanguage).toBe("en");
});

test("a spoken sentence is sent as a WAV recording", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({ json: { ok: true, mode: "live" } }));
  await page.route("**/api/progress", (route) =>
    route.fulfill({ json: { topics: [], week: { reviews: 0, remembered: 0 }, next: "", practised: 0 } }),
  );
  const recordings: string[] = [];
  await page.route("**/api/turn", (route) => {
    const { audio } = route.request().postDataJSON();
    if (audio) recordings.push(audio);
    return route.fulfill({ json: { heard: "Hier.", reply: "Gut." } });
  });
  await page.route("**/api/translate", (route) => route.fulfill({ json: { translation: "" } }));
  await page.goto("/#/practice");
  await page.getByLabel("Passphrase or access code").fill("test passphrase");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Read replies aloud").uncheck();
  await page.getByRole("button", { name: "Start" }).click();
  // The fake microphone of the test browser beeps, which ends a "sentence" by itself.
  await expect.poll(() => recordings.length, { timeout: 30_000 }).toBeGreaterThan(0);
  expect(recordings[0].slice(0, 5)).toBe("UklGR");
});
