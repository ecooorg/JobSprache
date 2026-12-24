import { expect, test } from "./quiet-test";

test("home page reports health and the microphone works", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("OK, version");
  await expect(page.getByRole("link", { name: "Start talking" })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Admin" }).click();
  await page.getByRole("button", { name: "Test microphone" }).click();
  await expect(page.locator("#mic-status")).toHaveText("Microphone works");
  expect(errors).toEqual([]);
});

test("every screen opens without errors or sideways scrolling", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/");
  for (const name of ["Today", "Practice", "Lessons", "Dictionary", "Progress", "Admin"]) {
    if (["Progress", "Admin"].includes(name)) await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("#status")).toContainText("OK, version");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("today's module opens in practice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start talking" }).click();
  await expect(page.locator("#scenario")).not.toHaveValue("");
});

test("the dictionary can be searched", async ({ page }) => {
  await page.goto("/#/dictionary");
  await expect(page.locator(".entry").first()).toBeVisible();
  await page.getByLabel("Search the dictionary").fill("zzzzqqq");
  await expect(page.locator("#found")).toHaveText("0 entries");
});

test("a client error reaches the diagnostic report", async ({ page }) => {
  await page.unroute("**/api/log");
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("OK, version");
  const stored = page.waitForResponse((r) => r.url().endsWith("/api/log") && Boolean(r.request().postData()?.includes("e2e-boom")));
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("e2e-boom");
    });
  });
  expect((await stored).status()).toBe(201);
  await page.goto("/diag.html");
  await expect(page.locator("#report")).toContainText("e2e-boom");
});
