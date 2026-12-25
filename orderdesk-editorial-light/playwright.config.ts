import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against the production build by default, because that is what ships:
 *
 *   npm run build && npm run test:e2e
 *
 * Set E2E_BASE_URL to point at a server that is already running. There are two
 * projects. "flows" uses the app the way people do. "audit" opens every screen
 * in every important state at five widths and measures it.
 */
const PORT = 3210;
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  reporter: [["list"], ["./tests/e2e/audit/reporter.ts"]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    baseURL: external ?? `http://localhost:${PORT}`,
    trace: "off",
    // A control that is not there should fail its test, not use up all of its time.
    actionTimeout: 10_000,
    locale: "en-US",
    timezoneId: "America/Chicago",
    // The reveal is instant for people who ask for less motion, and for most tests.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "flows", testIgnore: "**/audit/**" },
    { name: "audit", testMatch: "**/audit/*.spec.ts" },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run start -- -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
