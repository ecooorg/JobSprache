import { expect, test } from "@playwright/test";

test("a lesson can be worked through and the progress is shown and deleted", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/study.html");
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#status")).toHaveText("Deleted.");
  await page.getByRole("button", { name: "Start lesson" }).click();
  await expect(page.locator("#status")).toHaveText("10 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Good" }).click();
  await expect(page.locator("#status")).toHaveText("9 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Again" }).click();
  await expect(page.locator("#status")).toHaveText("9 to go");
  await page.reload();
  await expect(page.locator("#week")).toContainText("2 reviews, 1 remembered");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#week")).toContainText("0 reviews");
  expect(errors).toEqual([]);
});
