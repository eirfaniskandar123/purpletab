import { defineConfig, devices } from "@playwright/test";

/** The port the build is served on. Set E2E_PORT to test another copy, such as a second worktree on 3200. */
const port = process.env.E2E_PORT || "3100";

/** Browser tests run against the built site, served like Cloudflare serves it: `npm run build`, then `npm run test:e2e`. */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  // Set PW_CHANNEL=chrome to use an installed Google Chrome instead of downloading Playwright's browser.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 }, channel: process.env.PW_CHANNEL || undefined },
    },
  ],
  webServer: { command: `npm run preview -- --port ${port}`, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
