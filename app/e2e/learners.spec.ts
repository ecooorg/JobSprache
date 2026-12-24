import { expect, test } from "./quiet-test";

test("the Owner adds a learner and reads the progress", async ({ page }) => {
  await page.route("**/api/health", (route) => route.fulfill({ json: { ok: true, mode: "live" } }));
  await page.route("**/api/me", (route) =>
    route.request().headers()["x-passphrase"] === "owner"
      ? route.fulfill({ json: { role: "owner", name: "Owner" } })
      : route.fulfill({ status: 401, json: { error: "unauthorized" } }),
  );
  const anna = { id: 101, name: "Anna", active: 1, conversations: 2, reviews: 5, remembered: 4, mistakes: 1, lastActive: null };
  let added = false;
  await page.route("**/api/learners**", (route) => {
    if (route.request().method() === "POST") {
      added = true;
      return route.fulfill({ status: 201, json: { id: 101, name: "Anna", password: "abcd-efgh-jkmn" } });
    }
    if (route.request().url().includes("id=101")) {
      return route.fulfill({
        json: { progress: { topics: [], week: { reviews: 5, remembered: 4 }, next: "", practised: 2 }, mistakes: [] },
      });
    }
    return route.fulfill({ json: { learners: added ? [anna] : [], poolSize: 1 } });
  });
  await page.goto("/#/admin");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong password.")).toBeVisible();
  await page.getByLabel("Password").fill("owner");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Name of the new learner").fill("Anna");
  await page.getByRole("button", { name: "Add learner" }).click();
  await expect(page.locator("#issued")).toContainText("abcd-efgh-jkmn");
  await page.getByRole("button", { name: "Progress" }).click();
  await expect(page.locator("#detail")).toContainText("Modules practised: 2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator("#learners")).toHaveCount(0);
});
