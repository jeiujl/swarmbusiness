import { defineConfig, devices } from "@playwright/test";

/*
 * npm run build, then npm run test:e2e.
 *
 *   BASE_URL=http://localhost:3000   test a server that is already running
 *   SLOW=1                           also give the pitch in real time, all sixty seconds
 *
 * Desktop runs everything a mouse and a keyboard can do. The other sizes run what is
 * tagged @every-size, and the phones what is tagged @touch.
 */

const OWN_SERVER = "http://localhost:3210";
const baseURL = process.env.BASE_URL ?? OWN_SERVER;

const slow = process.env.SLOW ? [] : [/@slow/];
const PHONE = devices["Pixel 7"];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { viewport: { width: 1440, height: 900 } },
      grepInvert: [/@touch/, ...slow],
    },
    {
      name: "laptop",
      use: { viewport: { width: 1280, height: 720 } },
      grep: /@every-size/,
      grepInvert: slow,
    },
    {
      name: "phone",
      use: { ...PHONE },
      grep: [/@every-size/, /@touch/],
      grepInvert: slow,
    },
    {
      name: "small-phone",
      use: { ...PHONE, viewport: { width: 360, height: 740 } },
      grep: [/@every-size/, /@touch/],
      grepInvert: slow,
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run start -- --port 3210",
        url: OWN_SERVER,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
