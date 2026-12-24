import { expect, test } from "@playwright/test";

test("a lesson can be worked through and the progress is shown and deleted", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/#/progress");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#progress-status")).toHaveText("Deleted.");
  await page.getByRole("navigation").getByRole("link", { name: "Lessons" }).click();
  await page.getByRole("button", { name: "Start lesson" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("10 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Good" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("9 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Again" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("9 to go");
  await page.getByRole("navigation").getByRole("link", { name: "Progress" }).click();
  await page.reload();
  await expect(page.locator("#week")).toContainText("2 reviews, 1 remembered");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#week")).toContainText("0 reviews");
  expect(errors).toEqual([]);
});
