import { expect, test } from "@playwright/test";

test("home page reports health and the microphone works", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("OK, version");
  await page.getByRole("button", { name: "Test microphone" }).click();
  await expect(page.locator("#mic-status")).toHaveText("Microphone works");
  expect(errors).toEqual([]);
});

test("a client error reaches the diagnostic report", async ({ page }) => {
  await page.goto("/");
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
