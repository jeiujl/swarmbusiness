import type { Page } from "@playwright/test";
import { audit, BETWEEN_ROWS, readable, still, type Allowed } from "../support/audit";
import { DINNER_LINK } from "../support/shared";
import { Studio } from "../support/studio";
import { expect, test, UNUSED } from "../support/test";

/*
 * Every width people really have, from the smallest phone to a big desktop
 * window. The audit knows what a layout flaw is; this decides where to look.
 * Console errors and failed requests fail any test, here and everywhere else.
 */

/** Things the audit reports that are meant to be that way. Each needs its reason. */
const ALLOWED: Allowed[] = [];

const SCREENS = {
  phone: [[320, 568], [360, 740], [390, 844], [430, 932]],
  tablet: [[768, 1024], [834, 1194], [1024, 768], [1180, 820]],
  desktop: [[1024, 768], [1280, 720], [1366, 768], [1440, 900], [1728, 1117], [1920, 1080]],
} as const;

const clean = async (page: Page, when: string) => expect.soft(readable(await audit(page, ALLOWED)), when).toEqual([]);

for (const [screen, sizes] of Object.entries(SCREENS)) {
  for (const [width, height] of sizes) {
    test(`${width} by ${height}, ${screen}: nothing cut, covered or squeezed`, { tag: `@${screen}` }, async ({ page, talk, companion }) => {
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height });
      await talk.open();
      await clean(page, "on arrival");

      // It only loads once it's near.
      await new Studio(page).open("a sample");
      await clean(page, "with something to share");

      await talk.play("dinner");
      await talk.tap("Book it");
      await still(page, BETWEEN_ROWS);
      await clean(page, "with a table booked");

      await companion.open();
      await companion.raise();
      await clean(page, "with the companion open");
    });
  }
}

test.describe("every kind of card fits", { tag: ["@desktop", "@phone"] }, () => {
  for (const [preset, then] of [
    ["flight", "Grab it"],
    ["receipt", "Send it"],
    ["briefing", "What’s tomorrow look like?"],
    ["package", "Side gate is good"],
    ["call", "Draft the follow-up"],
  ] as const) {
    test(preset, async ({ page, talk }) => {
      await talk.open();
      await talk.play(preset);
      await clean(page, "at the question");
      await talk.tap(then);
      await still(page, BETWEEN_ROWS);
      await clean(page, `after “${then}”`);
    });
  }

  test("lists, links and reminders", async ({ page, talk }) => {
    await talk.open();
    await talk.say("remind me to call mom at 6");
    await clean(page, "a reminder");
    await talk.say("what do you know about me");
    await clean(page, "a list");
    await talk.say("how much is it");
    await clean(page, "a link");
  });
});

test.describe("while it loads", { tag: ["@desktop", "@phone"] }, () => {
  type Shifts = { moved: string[]; movedBy: number };

  /** How far things move without anyone asking, scored the way browsers do. 0 is nothing; 0.1 is where it gets annoying. */
  const watchShifts = (page: Page) =>
    page.addInitScript(() => {
      const shifts: Shifts = { moved: [], movedBy: 0 };
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources: { node?: Node }[] })[]) {
          if (entry.hadRecentInput) continue;
          shifts.movedBy += entry.value;
          for (const { node } of entry.sources) {
            const el = node instanceof Element ? node : node?.parentElement;
            shifts.moved.push(`${el?.tagName.toLowerCase()} “${(el?.textContent ?? "").trim().slice(0, 40)}” at ${Math.round(entry.startTime)}ms`);
          }
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
  const shiftsOn = (page: Page) => page.evaluate(() => (window as unknown as { shifts: Shifts }).shifts);

  test("nothing jumps, even when the fonts are slow", async ({ page, talk }) => {
    await watchShifts(page);
    await page.route(/\.(?:woff2?|ttf|otf)(?:\?|$)/, async (route) => {
      await new Promise((done) => setTimeout(done, 700));
      await route.continue();
    });
    await talk.open("/?auto=0");
    await page.evaluate(() => document.fonts.ready);
    await expect(talk.composer).toBeVisible();
    const { moved, movedBy } = await shiftsOn(page);
    expect(movedBy, moved.join("\n")).toBeLessThan(0.02);
  });

  test("nothing jumps on the way down the page", async ({ page, talk }) => {
    await watchShifts(page);
    await talk.open("/?auto=0");
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 3) {
        scrollTo({ top: y, behavior: "instant" });
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      }
    });
    const { moved, movedBy } = await shiftsOn(page);
    expect(movedBy, moved.join("\n")).toBeLessThan(0.02);
  });
});

test("nothing is fetched early and then not used", async ({ context, problems }) => {
  problems.allow(/^404 from GET .*nothing-here|Failed to load resource: .*404/, "asking for a page that isn’t there");
  const paths = ["/?auto=0", "/privacy", DINNER_LINK, "/nothing-here"];
  const wasted = await Promise.all(
    paths.map(async (path) => {
      const page = await context.newPage();
      const verdict = page.waitForEvent("console", { predicate: (m) => UNUSED.test(m.text()), timeout: 12_000 });
      await page.goto(path);
      return verdict.then((m) => [`${path}: ${m.text().split(" was preloaded")[0]}`], () => []);
    }),
  );
  expect(wasted.flat()).toEqual([]);
});

test.describe("before the scripts arrive", { tag: ["@desktop", "@phone"] }, () => {
  test.use({ javaScriptEnabled: false });

  test("the words are already there to read", async ({ page, problems }) => {
    problems.allow(/ csp$/, "with scripts switched off the browser refuses to fetch any");
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const heading of await page.getByRole("heading").all()) {
      await heading.scrollIntoViewIfNeeded();
      const seen = await heading.evaluate((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      expect.soft(seen, `“${(await heading.textContent())?.trim()}” can be seen`).toBe(true);
    }
  });
});

test("sections are there when you scroll to them, not faded in", async ({ page, talk }) => {
  await talk.open();
  const faded = await page.evaluate(async () => {
    const seen: string[] = [];
    for (const el of document.querySelectorAll("section, main h2, main h3, main p, main li, main figure")) {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise(requestAnimationFrame);
      // Measured in the very frame it came into view.
      const { opacity } = getComputedStyle(el);
      if (!el.closest("[data-testid], [role=dialog], [aria-hidden=true]") && Number(opacity) < 1 && el.checkVisibility()) {
        seen.push(`${el.tagName.toLowerCase()} “${(el.textContent ?? "").trim().slice(0, 50)}” at ${opacity}`);
      }
    }
    return seen;
  });
  expect(faded).toEqual([]);
});
