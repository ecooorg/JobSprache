import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

test("the review page records an answer and exports it", async ({ page }) => {
  await page.goto(pathToFileURL("review/review.html").href);
  await page.locator("#reviewer").fill("Tester");
  await page.locator("article").first().getByRole("button", { name: "Richtig" }).click();
  await expect(page.locator("#count")).toContainText("1 /");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Antworten speichern" }).click();
  const chunks = await (await (await download).createReadStream()).toArray();
  const answers = JSON.parse(Buffer.concat(chunks).toString());
  expect(answers).toMatchObject([{ verdict: "approved", reviewer: "Tester" }]);
});
