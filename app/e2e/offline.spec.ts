import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

test("the app is installable and its pages open without a connection, the API is never cached", async ({ page, context }) => {
  await page.goto("/#/lessons");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now served through the worker, which fills the cache
  await expect(page.locator("#status")).toContainText("OK, version");
  const cached = await page.evaluate(async () => (await (await caches.open("jobsprache-shell")).keys()).map((r) => new URL(r.url).pathname));
  expect(cached.some((p) => p.startsWith("/assets/") && p.endsWith(".js"))).toBe(true);
  expect(cached.filter((p) => p.startsWith("/api/"))).toEqual([]);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lessons" })).toBeVisible();
  const manifest = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href"));
  expect(manifest).toBe("/manifest.webmanifest");
});
