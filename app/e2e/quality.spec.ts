// Accessibility and size checks that run with the other browser tests.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./quiet-test";

const PAGES = ["today", "practice", "lessons", "dictionary", "progress", "admin"];

const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`,
  );

test("every screen passes the automatic accessibility check", async ({ page }) => {
  for (const name of PAGES) {
    await page.goto(`/#/${name}`);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#status")).toContainText("version");
    expect(await violations(page), name).toEqual([]);
  }
});

test("a conversation and a lesson card pass the accessibility check", async ({ page }) => {
  await page.goto("/#/practice");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("Your answer").fill("Hallo.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#log li")).toHaveCount(3);
  expect(await violations(page), "conversation").toEqual([]);
  await page.goto("/#/lessons?topic=chur-01");
  await expect(page.locator(".contents li").first()).toBeVisible();
  expect(await violations(page), "lesson contents").toEqual([]);
  await page.getByRole("button", { name: "Start lesson" }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  expect(await violations(page), "lesson card").toEqual([]);
});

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
