// Accessibility and size checks that run with the other browser tests.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./quiet-test";

const PAGES = ["today", "practice", "lessons", "dictionary", "progress", "admin"];

const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`,
  );

const use = (page: Page, ui: string) => page.addInitScript((id) => localStorage.setItem("jobsprache.ui", id), ui);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const ui of ["a", "b", "c"]) {
  test(`interface ${ui}: every screen passes the automatic accessibility check`, async ({ page }) => {
    await use(page, ui);
    for (const name of PAGES) {
      await page.goto(`/#/${name}`);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator("#status")).toContainText("version");
      if (name === "today") await expect(page.getByRole("link", { name: "Continue" })).toBeVisible();
      expect(await violations(page), name).toEqual([]);
      expect(await sideways(page), name).toBeLessThanOrEqual(0);
    }
    await page.getByRole("button", { name: "Menu" }).click();
    expect(await violations(page), "menu").toEqual([]);
  });

  test(`interface ${ui}: a conversation and a lesson pass the accessibility check`, async ({ page }) => {
    await use(page, ui);
    await page.goto("/#/practice");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByLabel("Your answer").fill("Hallo.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.locator("#log li")).toHaveCount(3);
    expect(await violations(page), "conversation").toEqual([]);
    await page.goto("/#/lessons?topic=chur-03");
    await expect(page.locator(".contents li").first()).toBeVisible();
    expect(await violations(page), "lesson contents").toEqual([]);
    await page.goto("/#/study?topic=chur-03");
    await page.getByRole("button", { name: "Practise" }).click();
    expect(await violations(page), "question").toEqual([]);
    await page.locator(".options button, .actions .primary").first().click();
    await expect(page.locator(".answer").first()).toBeVisible();
    expect(await violations(page), "answer").toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

test("the application stays small enough for a slow phone network", async ({ page }) => {
  const sizes: number[] = [];
  page.on("response", async (response) => {
    if (/\.(js|css)$/.test(new URL(response.url()).pathname)) sizes.push((await response.body()).length);
  });
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("version");
  await page.waitForLoadState("networkidle");
  const total = sizes.reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThan(0);
  expect(total, "uncompressed bytes of scripts and styles").toBeLessThan(350_000);
});
