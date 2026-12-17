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
