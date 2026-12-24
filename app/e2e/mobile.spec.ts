import { expect, test } from "@playwright/test";

test("practice controls and microphone work in a mobile viewport", async ({ page }) => {
  await page.goto("/#/practice");
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  await expect(page.locator("#start")).toBeEnabled();
  await page.locator("#start").click();
  await expect(page.locator("#mic")).toBeEnabled();
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect(page.getByRole("button", { name: "Stop microphone" })).toBeVisible();
  await page.getByRole("button", { name: "Stop microphone" }).click();
  await expect(page.getByRole("button", { name: "Use microphone" })).toBeVisible();
  await expect(page.locator("#state")).not.toContainText("microphone unavailable");
});

test("hands-free mode opens the microphone on start", async ({ page }) => {
  await page.goto("/#/practice");
  await page.getByLabel("Hands-free").check();
  await page.locator("#start").click();
  await expect(page.getByRole("button", { name: "Stop microphone" })).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Use microphone" })).toBeDisabled();
});
