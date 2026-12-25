import { defineConfig } from "@playwright/test";

/*
 * By default the tests build CityGap, start it on a free port and stop it at the end. Set
 * E2E_BASE_URL to test a server that is already running, which skips the build.
 */
const runningServer = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  /* Each page redraws a detailed map, so more workers than this slow each other down on four cores. */
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_500 },
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    /* Playwright reads the port from the server's output and passes it to the test workers. */
    baseURL: runningServer ?? `http://localhost:${process.env.E2E_PORT}`,
    browserName: "chromium",
    locale: "en-CA",
    timezoneId: "America/Toronto",
    trace: "off",
    video: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: runningServer
    ? undefined
    : {
        command: "npm run build && npm run start -- --port 0",
        /* Not a literal, because TypeScript rejects named groups below its ES2018 target. */
        wait: { stdout: new RegExp("http://localhost:(?<e2e_port>\\d+)") },
        timeout: 300_000,
      },
});
