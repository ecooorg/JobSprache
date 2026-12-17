import { expect, test } from "@playwright/test";

test("practice controls and microphone work in a mobile viewport", async ({ page }) => {
  await page.goto("/talk.html");
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  await expect(page.locator("#start")).toBeEnabled();
  await page.locator("#start").click();
  await expect(page.locator("#mic")).toBeEnabled();
  await page.locator("#mic").click();
  await expect(page.locator("#mic")).toHaveText("Stop microphone");
  await page.locator("#mic").click();
  await expect(page.locator("#mic")).toHaveText("Use microphone");
  await expect(page.locator("#state")).not.toContainText("microphone unavailable");
});
