import type { Locator, Page } from "@playwright/test";
import { PRESETS, type Talk } from "../support/talk";
import { expect, test, TODAY } from "../support/test";

/* The first ten seconds: what's on screen before anyone scrolls, and the demo that runs by itself. */

const OPENING = "Book dinner for 4 Friday";

/** All of it, give or take a rounding error. */
const WHOLE = { ratio: 0.99 };

const box = async (it: Locator) => {
  const b = await it.boundingBox();
  if (!b) throw new Error(`Not on the page: ${it}`);
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};

const hero = (page: Page, talk: Talk) => ({
  headline: page.getByRole("heading", { level: 1 }),
  email: page.locator("#top").getByRole("textbox", { name: /email/i }),
  phone: page.getByTestId("phone"),
  texts: PRESETS.map((id) => talk.preset(id)),
});

test.describe("above the fold", () => {
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720]]) {
    test(`${width} by ${height}: words and texts on the left, the phone on the right`, async ({ page, talk }) => {
      await page.setViewportSize({ width, height });
      await talk.open();
      const { headline, email, phone, texts } = hero(page, talk);
      for (const it of [headline, email, ...texts]) await expect(it).toBeInViewport(WHOLE);

      const [h, e, p] = [await box(headline), await box(email), await box(phone)];
      expect(h.bottom).toBeLessThanOrEqual(e.y);
      for (const t of [headline, email, ...texts]) expect((await box(t)).right, `${t} clears the phone`).toBeLessThanOrEqual(p.x);
      await expect(talk.composer, "the phone’s own composer").toBeInViewport(WHOLE);
    });
  }

  test("1024 by 768: still side by side", async ({ page, talk }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await talk.open();
    const { headline, email, phone } = hero(page, talk);
    await expect(headline).toBeInViewport(WHOLE);
    await expect(email).toBeInViewport(WHOLE);
    await expect(phone).toBeInViewport({ ratio: 0.5 });
    expect((await box(headline)).right).toBeLessThanOrEqual((await box(phone)).x);
  });

  for (const [screen, width, height] of [["tablet", 768, 1024], ["phone", 390, 844], ["phone", 360, 740], ["phone", 320, 640]] as const) {
    test(`${width} by ${height}: the headline, at least half of the phone, then the rest`, { tag: `@${screen}` }, async ({ page, talk }) => {
      await page.setViewportSize({ width, height });
      await talk.open();
      const { headline, email, phone, texts } = hero(page, talk);
      await expect(headline).toBeInViewport(WHOLE);
      const [h, p, e] = [await box(headline), await box(phone), await box(email)];
      expect(h.bottom, "headline above the phone").toBeLessThanOrEqual(p.y);
      expect(p.y + p.height / 2, "the phone’s top half is on screen").toBeLessThanOrEqual(height);
      // Below the phone or, where there's room, beside it. Never in its way.
      const clear = (b: typeof e) => b.y >= p.bottom || b.right <= p.x;
      expect(clear(e), "the email field keeps clear of the phone").toBe(true);
      for (const t of texts) {
        const b = await box(t);
        expect(b.y, "texts after the email field").toBeGreaterThan(e.y);
        expect(clear(b), "texts keep clear of the phone").toBe(true);
      }
    });
  }
});

test.describe("the opening demo", () => {
  test("types a text, sends it, and stops at “Want it?”", { tag: ["@desktop", "@laptop"] }, async ({ page, talk }) => {
    await page.clock.install({ time: TODAY });
    await talk.open("/");

    const typed = new Set<string>();
    for (let i = 0; i < 300 && !(await talk.mine.count()); i++) {
      typed.add(await talk.composer.inputValue());
      await page.clock.runFor(40);
    }
    const partly = [...typed].filter((t) => t && t !== OPENING);
    expect(partly.length, "seen being typed").toBeGreaterThan(5);
    for (const t of partly) expect(OPENING.startsWith(t), t).toBe(true);

    await expect(talk.mine).toHaveText(new RegExp(OPENING));
    await page.clock.runFor(20_000);
    await talk.settled();
    await expect(talk.lastReply).toContainText("Want it?");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
    await expect(talk.offer("Book it")).toBeInViewport(WHOLE);
    await expect(talk.composer).toHaveValue("");

    const end = await talk.read();
    await page.clock.runFor(60_000);
    expect(await talk.read(), "then it waits for the visitor").toEqual(end);
    await talk.tap("Book it");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
  });

  test("runs at a pace people can follow", async ({ page, talk }) => {
    const from = Date.now();
    await page.goto("/");
    await expect(talk.mine).toHaveCount(1, { timeout: 8_000 });
    await expect(talk.offer("Book it")).toBeVisible({ timeout: 15_000 });
    const took = (Date.now() - from) / 1000;
    expect(took, "seconds until the first “Book it”").toBeLessThan(15);
    expect(took).toBeGreaterThan(4);
  });

  const midway = async (page: Page, talk: Talk) => {
    await page.clock.install({ time: TODAY });
    await talk.open("/");
    for (let i = 0; i < 300 && (await talk.composer.inputValue()).length < 6; i++) await page.clock.runFor(40);
    expect((await talk.composer.inputValue()).length, "the demo is typing").toBeGreaterThanOrEqual(6);
  };

  test("gives way the moment someone taps a different text", async ({ page, talk }) => {
    await midway(page, talk);
    await talk.preset("package").click();
    await page.clock.runFor(30_000);
    await talk.settled();
    expect((await talk.read()).filter((m) => m.from === "me").map((m) => m.text)).toEqual([expect.stringContaining("Track my package")]);
    await expect(talk.composer).toHaveValue("");
  });

  test("gives way to typing, and keeps only what the visitor typed", async ({ page, talk }) => {
    await midway(page, talk);
    await talk.composer.click();
    await expect(talk.composer).toHaveValue("");
    await page.keyboard.type("hello");
    await page.clock.runFor(20_000);
    await expect(talk.composer).toHaveValue("hello");
    await expect(talk.mine).toHaveCount(0);
  });

  for (const [what, act] of [
    ["a click anywhere", (page: Page) => page.getByRole("heading", { level: 1 }).click()],
    ["a key", (page: Page) => page.keyboard.press("Tab")],
  ] as const) {
    test(`gives way to ${what}`, async ({ page, talk }) => {
      await midway(page, talk);
      await act(page);
      await page.clock.runFor(20_000);
      await expect(talk.composer).toHaveValue("");
      await expect(talk.mine).toHaveCount(0);

      await talk.preset("dinner").click();
      await page.clock.runFor(20_000);
      await talk.settled();
      await expect(talk.mine, "the visitor’s own go still works").toHaveCount(1);
    });
  }

  for (const [when, path, reducedMotion] of [
    ["asked not to", "/?auto=0", "no-preference"],
    ["motion is reduced", "/", "reduce"],
  ] as const) {
    test(`doesn’t run when ${when}`, async ({ page, talk }) => {
      await page.emulateMedia({ reducedMotion });
      await page.clock.install({ time: TODAY });
      await talk.open(path);
      const start = await talk.read();
      for (let i = 0; i < 40; i++) {
        await page.clock.runFor(500);
        expect(await talk.composer.inputValue()).toBe("");
      }
      expect(await talk.read()).toEqual(start);
      await expect(talk.preset("dinner"), "there’s still something to tap").toBeVisible();
    });
  }
});

test("a text tapped the moment the page comes to life goes to the phone", { tag: ["@desktop", "@laptop"] }, async ({ page, talk }) => {
  await page.addInitScript(() => {
    const seen = window as { cornerOpened?: boolean };
    seen.cornerOpened = false;
    let tapped = false;
    const look = () => {
      const button = document.querySelector<HTMLElement>('[data-preset="dinner"]');
      if (!tapped && button && Object.keys(button).some((key) => key.startsWith("__reactProps"))) {
        tapped = true;
        button.click();
      }
      if (document.querySelector('[data-testid="dock"] [role="log"]')) seen.cornerOpened = true;
      setTimeout(look);
    };
    look();
  });
  await page.goto("/?auto=0&pace=0");
  await expect(talk.mine).toHaveCount(1);
  await talk.settled();
  expect(await page.evaluate(() => (window as { cornerOpened?: boolean }).cornerOpened), "the thread in the corner stayed shut").toBe(false);
});
