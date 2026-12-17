import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:8787",
    trace: "retain-on-failure",
    serviceWorkers: "block",
    permissions: ["microphone"],
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  webServer: {
    command:
      "npx wrangler d1 migrations apply jobsprache-db --local && npx wrangler dev --ip 127.0.0.1 --port 8787",
    url: "http://127.0.0.1:8787/api/health",
    env: { CI: "true", WRANGLER_SEND_METRICS: "false" },
    timeout: 90_000,
  },
});
