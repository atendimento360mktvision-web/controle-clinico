import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3847";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL, locale: "pt-BR" },
  webServer: process.env.PLAYWRIGHT_SKIP_WEBSERVER
    ? undefined
    : {
        command: "npm run build && npx next start --port 3847 --hostname 127.0.0.1",
        url: `${baseURL}/entrar`,
        reuseExistingServer: true,
        timeout: 180_000,
        env: { ...process.env, TZ: "UTC", LANG: "C", LC_ALL: "C" },
      },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
