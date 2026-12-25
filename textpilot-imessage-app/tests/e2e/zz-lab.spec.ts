import { audit, readable } from "../support/audit";
import { test } from "../support/test";

const PATH = process.env.LAB ?? "/lab/landing?auto=0&pace=0";
const SCREENS = {
  phone: [[320, 568], [390, 844]],
  tablet: [[768, 1024], [1024, 768]],
  desktop: [[1280, 720], [1440, 900], [1920, 1080]],
} as const;

for (const [screen, sizes] of Object.entries(SCREENS)) {
  test(`lab ${screen}`, { tag: `@${screen}` }, async ({ page, problems }) => {
    problems.allow(/./, "just looking");
    test.setTimeout(60_000);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto(PATH);
      const from = Date.now();
      const flaws = readable(await audit(page));
      console.log(`\n== ${screen} ${width}x${height}: ${flaws.length} flaws, ${Date.now() - from}ms\n${flaws.join("\n")}`);
      await page.screenshot({ path: `/tmp/claude-0/s/826397130931/scratchpad/qa/lab-${width}.png`, fullPage: true });
    }
    console.log([...new Set(problems.found)].join("\n"));
  });
}
