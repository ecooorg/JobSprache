import type { Page } from "@playwright/test";
import { expect, test } from "./quiet-test";

test("a lesson can be worked through and the progress is shown and deleted", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/#/progress");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#progress-status")).toHaveText("Deleted.");
  await page.goto("/#/study?topic=all");
  await expect(page.getByRole("heading", { name: "New words" })).toBeVisible();
  await page.getByRole("button", { name: "Practise" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("10 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Good" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("9 to go");
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "Again" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("9 to go");
  await page.getByRole("link", { name: "Close the lesson" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await page.reload();
  await expect(page.locator("#week")).toContainText("2 reviews, 1 remembered");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#week")).toContainText("0 reviews");
  expect(errors).toEqual([]);
});

const reset = async (page: Page) => {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/#/progress");
  await page.getByRole("button", { name: "Delete my learning data" }).click();
  await expect(page.locator("#progress-status")).toHaveText("Deleted.");
};

test("a chosen lesson lists its words and phrases and is offered in full, in short parts", async ({ page }) => {
  await reset(page);
  await page.getByRole("link", { name: "Lessons", exact: true }).click();
  await expect(page.locator(".lesson.next")).toHaveCount(1);
  await page.getByText("Work", { exact: true }).click();
  await page.locator('a[href="#/lessons?topic=chur-09"]').click();
  await expect(page.locator(".contents li").first()).toBeVisible();
  const total = await page.locator(".contents li").count();
  expect(total).toBeGreaterThan(35);
  await expect(page.getByRole("heading", { name: /^Phrases/ })).toBeVisible();
  await page.getByRole("link", { name: "Start lesson" }).click();
  await expect(page.getByText(/^Part 1 of [45]$/)).toBeVisible();
  await expect(page.locator(".contents li")).toHaveCount(8);
  await page.getByRole("button", { name: "Practise" }).click();
  for (let left = 8; left > 0; left--) {
    await expect(page.locator("#lesson-status")).toHaveText(`${left} to go`);
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: "Easy" }).click();
  }
  await expect(page.locator(".result")).toContainText("8 / 8");
  await page.getByRole("button", { name: "Next part" }).click();
  await expect(page.getByText(/^Part 2 of/)).toBeVisible();
  await page.getByRole("link", { name: "Close the lesson" }).click();
  await expect(page.getByText(`8 of ${total} started`)).toBeVisible();
});

test("the interfaces can be switched, stay chosen and teach in their own way", async ({ page }) => {
  await reset(page);
  await page.getByRole("button", { name: "Interface B: Tiles" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Interface B: Tiles" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Practise" }).click();
  await expect(page.locator(".options button")).toHaveCount(4);
  await page.locator(".options button").first().click();
  await expect(page.locator(".options .right")).toHaveCount(1);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("#lesson-status")).toHaveText(/^[78] to go$/);

  await page.getByRole("link", { name: "Close the lesson" }).click();
  await page.getByRole("button", { name: "Interface C: Focus" }).click();
  await page.getByRole("link", { name: "Learn", exact: true }).click();
  await expect(page.locator(".lesson.next")).toHaveCount(1);
  await page.goto("/#/study?topic=chur-02");
  await page.getByRole("button", { name: "Practise" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: "I knew it" }).click();
  await expect(page.locator("#lesson-status")).toHaveText("7 to go");
});

test("an own mistake never shows its answer as the question", async ({ page }) => {
  const mistake = { item: "m1", topic: "my-mistakes", kind: "phrase", en: "Correct this: «Ich gehen.»", note: "The verb follows ich.", de: "Ich gehe.", dialect: null };
  await page.route("**/api/lesson?*", (route) => route.fulfill({ json: { cards: [mistake], due: 1, fresh: 0, next: null } }));
  await reset(page);
  for (const name of ["Interface B: Tiles", "Interface C: Focus"]) {
    await page.goto("/#/progress");
    await page.getByRole("button", { name }).click();
    await page.goto("/#/study?topic=my-mistakes");
    const practise = page.getByRole("button", { name: "Practise" });
    if (await practise.isVisible()) await practise.click();
    await expect(page.locator(".prompt").first()).toHaveText(mistake.en);
    await expect(page.getByText(mistake.de)).toHaveCount(0);
    await expect(page.getByText(mistake.note)).toHaveCount(0);
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(page.getByText(mistake.de)).toBeVisible();
    await expect(page.getByText(mistake.note)).toBeVisible();
  }
});
