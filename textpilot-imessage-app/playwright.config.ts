import { defineConfig, devices } from "@playwright/test";

/*
 * Against a server that is already running:
 *   BASE_URL=http://localhost:3100 npx playwright test
 * Against the production build, which this starts by itself:
 *   npm run build && npx playwright test
 *
 * @playwright/test is pinned to the browser that comes with the machine, so
 * there is nothing to install.
 */

const PORT = 3210;
const external = process.env.BASE_URL?.replace(/\/$/, "");
const baseURL = external ?? `http://localhost:${PORT}`;

/**
 * A test runs on the screens named in its tags, and only on the desktop when it
 * names none: most behaviour is the same at every size and needs checking once.
 */
const tagged = (screen: string) => new RegExp(`@${screen}\\b`);
const DESKTOP = /@desktop\b|^(?!.*@(?:laptop|tablet|phone)\b)/;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 30_000,
  expect: { timeout: 6_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL,
    browserName: "chromium",
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    colorScheme: "light",
    trace: "off",
    video: "off",
    screenshot: "only-on-failure",
    actionTimeout: 6_000,
    navigationTimeout: 20_000,
  },
  projects: [
    { name: "desktop", grep: DESKTOP, use: { viewport: { width: 1440, height: 900 } } },
    { name: "laptop", grep: tagged("laptop"), use: { viewport: { width: 1280, height: 720 } } },
    {
      name: "tablet",
      grep: tagged("tablet"),
      use: { viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: "phone",
      grep: tagged("phone"),
      use: {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
        userAgent: devices["iPhone 15"].userAgent,
      },
    },
  ],
  webServer: external
    ? undefined
    : {
        command: `npm run start -- -p ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
