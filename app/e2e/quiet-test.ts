// All browser tests come from one address, so their diagnostic events share one rate limit of 60 a minute.
// Tests that are not about the diagnostic log answer it locally, so that the limit cannot fail them.
import { test as base, expect } from "@playwright/test";

export { expect };
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/api/log", (route) => route.fulfill({ status: 201, json: { ok: true } }));
    await use(page);
  },
});
