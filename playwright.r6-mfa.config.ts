import { defineConfig, devices } from "@playwright/test";
// Dedicated, marker-owned R6B browser suite. Intentionally outside the
// default browser testDir so it does not add skips or alter R1-R5 cases.
export default defineConfig({
  testDir: "./tests/mfa-browser",
  timeout: 45000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : undefined,
  },
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 120000,
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
});
