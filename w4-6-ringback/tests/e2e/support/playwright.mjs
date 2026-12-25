import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";

/** What to say when there is no Playwright, in full, because the message is all somebody gets. */
export const HOW_TO_GET_PLAYWRIGHT = `The end-to-end checks drive a real browser with Playwright, and it is not installed here.
It is left out of package.json because nobody needs it to build, run or deploy RingBack.

  npm install --no-save playwright
  npx playwright install chromium

A copy installed for the whole machine works as well: npm install --global playwright`;

/** The copy of Playwright this machine has, in the project or for everybody. Null without one. */
export function findPlaywright() {
  const require = createRequire(import.meta.url);
  const places = [
    () => "playwright",
    () =>
      join(execFileSync("npm", ["root", "--global"], { encoding: "utf8" }).trim(), "playwright"),
  ];
  for (const place of places) {
    try {
      return require(place());
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND" && error.code !== "ENOENT") throw error;
    }
  }
  return null;
}
