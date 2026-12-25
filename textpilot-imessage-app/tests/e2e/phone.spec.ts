import type { Page } from "@playwright/test";
import { audit, readable, still } from "../support/audit";
import type { Companion } from "../support/companion";
import { PRESETS } from "../support/talk";
import { expect, test } from "../support/test";
import { middleOf, swipe, touch } from "../support/touch";

/*
 * On a phone the thread fills the screen, the way Messages does, and closing it
 * gives the page back exactly as it was.
 */

/** Where something is on the screen, whichever way the page behind is held still. */
const topOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => Math.round(el.getBoundingClientRect().top));
const screen = (page: Page) => page.viewportSize()!;

test.describe("Messages, full screen", { tag: "@phone" }, () => {
  test("a text tapped on the page is answered there", async ({ page, talk }) => {
    await talk.open();
    await talk.preset("dinner").tap();
    await expect(talk.fullScreen).toBeVisible();
    await talk.settled();
    await expect.poll(() => talk.fullScreen.boundingBox(), "corner to corner").toEqual({ x: 0, y: 0, ...screen(page) });

    await expect(talk.mine).toHaveCount(1);
    await expect(talk.lastReply).toContainText("Want it?");
    await expect(talk.offer("Book it")).toBeInViewport({ ratio: 1 });
    await expect(talk.composer).toBeInViewport({ ratio: 1 });
    const field = (await talk.composer.boundingBox())!;
    expect(field.y + field.height, "the field is at the bottom of the screen").toBeGreaterThan(screen(page).height - 80);

    await talk.tap("Book it");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
  });

  test("the page behind doesn’t move, and is where it was afterwards", async ({ page, talk }) => {
    await talk.open();
    const place = '[data-preset="package"]';
    await talk.preset("package").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const before = await topOf(page, place);
    expect(await page.evaluate(() => scrollY), "some way down the page").toBeGreaterThan(0);

    await talk.preset("package").tap();
    await expect(talk.fullScreen).toBeVisible();
    await talk.settled();
    // Past both ends of the thread, which is when a page behind tends to start moving.
    const { x, y } = await middleOf(talk.fullScreen);
    for (const by of [-300, -300, 300, 300, 300]) await swipe(page, { x, y: y - by / 2 }, { x, y: y + by / 2 });
    expect(await topOf(page, place), "while Messages is open").toBe(before);

    await talk.back();
    await expect.poll(() => topOf(page, place), "after closing it").toBe(before);

    await swipe(page, { x, y: y + 150 }, { x, y: y - 150 });
    await expect.poll(() => topOf(page, place), "and the page scrolls again").toBeLessThan(before - 50);
  });

  test("the keyboard and a screen reader can’t wander off into the page behind", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const el = document.activeElement;
        return !el || el === document.body || el.closest('[data-testid="immersive"]') ? "inside" : el.outerHTML.slice(0, 120);
      });
      expect(where, `after ${i + 1} tabs`).toBe("inside");
    }
    const reachable = await page.locator("main").evaluate((el) => {
      const full = document.querySelector('[data-testid="immersive"]');
      const modal = full?.closest('[aria-modal="true"], dialog') ?? full?.querySelector('[aria-modal="true"]');
      return !modal && !el.closest("[inert], [aria-hidden=true]");
    });
    expect(reachable, "the page behind can be read out").toBe(false);
  });

  for (const [how, close] of [
    ["Back", (page: Page) => page.getByTestId("immersive").getByRole("button", { name: /^(?:Back|Close|Done)/ }).first().tap()],
    ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`${how} closes it, and the page has the focus where it was`, async ({ page, talk }) => {
      await talk.open();
      await talk.preset("dinner").focus();
      await page.keyboard.press("Enter");
      await expect(talk.fullScreen).toBeVisible();
      await talk.settled();
      expect(await talk.fullScreen.evaluate((el) => el.contains(document.activeElement)), "the focus is in Messages").toBe(true);
      await close(page);
      await expect(talk.fullScreen).toBeHidden();
      await expect(talk.preset("dinner")).toBeFocused();
    });
  }

  for (const [what, where] of [
    ["a message", "[data-message-id]"],
    ["the field", "textarea"],
  ] as const) {
    test(`tapping ${what} in the small phone opens it ready to type`, async ({ page, talk }) => {
      await talk.open();
      const it = page.getByTestId("phone").locator(where).first();
      await it.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const { x, y } = await middleOf(it);
      await page.touchscreen.tap(x, y);
      await expect(talk.fullScreen).toBeVisible();
      await expect(talk.composer, "an iPhone only shows its keyboard for a focus made during the tap").toBeFocused();
      await page.keyboard.type("remind me to call mom at 6");
      await page.keyboard.press("Enter");
      await expect(talk.card("reminder")).toHaveAttribute("data-state", "set");
    });
  }

  test("there’s a field at the bottom of the page as well, wherever you are on it", async ({ page, talk }) => {
    await talk.open();
    const field = page.getByTestId("dock");
    for (const place of ["#top", "#how", "#faq"]) {
      await page.locator(place).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
      await expect(field, `at ${place}`).toBeInViewport({ ratio: 1 });
      const box = (await field.boundingBox())!;
      expect(box.y + box.height, `at the bottom of the screen at ${place}`).toBeGreaterThan(screen(page).height - 60);
    }
    await field.getByRole("textbox").or(field.getByRole("button")).first().tap();
    await expect(talk.fullScreen).toBeVisible();
    await expect(talk.composer).toBeFocused();
    await talk.back();
    await expect(field).toBeVisible();
  });

  test("no field is small enough to make an iPhone zoom in", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    const small = await page.locator("input:not([type=radio], [type=checkbox], [type=hidden], [type=range]), textarea, select").evaluateAll((all) =>
      all
        .filter((el) => !el.closest('[data-testid="phone"], [aria-hidden=true]'))
        .map((el) => `${el.getAttribute("aria-label") ?? (el as HTMLInputElement).name}: ${getComputedStyle(el).fontSize}`)
        .filter((line) => parseFloat(line.split(": ")[1]) < 16),
    );
    expect(small).toEqual([]);
  });

  test("held sideways there’s still room to read and answer", async ({ page, talk }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await talk.open();
    await talk.play("dinner");
    await expect(talk.composer).toBeInViewport({ ratio: 1 });
    await expect(talk.offer("Book it")).toBeInViewport({ ratio: 1 });
    await expect(talk.lastReply).toBeInViewport({ ratio: 0.9 });
    expect(readable(await audit(page))).toEqual([]);
  });
});

test.describe("the parts of Messages people know", { tag: "@phone" }, () => {
  test.beforeEach(async ({ talk }) => {
    await talk.open();
    await talk.play("package");
  });

  test("behind the plus are the same six things to try", async ({ page, talk }) => {
    await talk.thread.getByRole("button", { name: "Things to try" }).tap();
    const items = talk.thread.getByRole("menu", { name: "Things to try" }).getByRole("menuitem");
    await expect(items).toHaveCount(PRESETS.length);
    await talk.after(() => items.first().tap());
    await expect(items).toHaveCount(0);
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");

    await talk.thread.getByRole("button", { name: "Things to try" }).tap();
    await page.touchscreen.tap(screen(page).width / 2, 200);
    await expect(items, "a tap anywhere else puts it away").toHaveCount(0);
  });

  test("holding a message brings up the reactions", async ({ page, talk }) => {
    const reply = talk.lastReply;
    await still(page);
    const finger = await touch(page, await middleOf(reply.locator("[data-shape]")));
    const reactions = talk.thread.getByRole("dialog", { name: "React to this message" });
    await expect(reactions).toBeVisible();
    await finger.lift();
    await expect(reactions, "letting go doesn’t close it again").toBeVisible();
    await still(page);
    for (const button of await reactions.getByRole("button").all()) await expect(button).toBeInViewport({ ratio: 1 });

    await reactions.getByRole("toolbar").getByRole("button").first().tap();
    await expect(reactions).toHaveCount(0);
    await expect(reply.getByRole("img", { name: /^You .+ this$/ })).toBeVisible();
  });

  test("the name at the top opens its details", async ({ page, talk }) => {
    await talk.thread.getByRole("button", { name: /contact details/ }).tap();
    const details = talk.thread.getByRole("dialog", { name: "About TextPilot" });
    await expect(details).toContainText("Demo number");
    await expect(details).toContainText("(415) 555-0132");
    await expect(details.getByRole("link", { name: "Add to Contacts" })).toHaveAttribute("href", "/api/contact");

    await details.getByRole("button", { name: "Share this conversation" }).tap();
    await expect(talk.fullScreen).toBeHidden();
    await expect(page.locator("#share")).toBeInViewport();
    await expect(page.locator("#share").getByRole("heading").first()).toBeInViewport();
  });
});

test.describe("the companion as a bottom sheet", { tag: "@phone" }, () => {
  const topOfSheet = async (companion: Companion) => Math.round((await companion.panel.boundingBox())?.y ?? Infinity);

  test("a long pull puts it away, a short one lets it spring back", async ({ page, talk, companion }) => {
    await talk.open();
    await companion.open();
    await still(page);
    const box = (await companion.panel.boundingBox())!;
    expect(box.y + box.height, "it stands on the bottom of the screen").toBeGreaterThanOrEqual(screen(page).height - 1);
    expect(box.y, "with some of the page still showing above it").toBeGreaterThan(100);

    const grip = { x: box.x + box.width / 2, y: box.y + 12 };
    const short = await touch(page, grip);
    await short.moveTo({ x: grip.x, y: grip.y + 60 });
    expect(await topOfSheet(companion), "it follows the finger").toBeGreaterThan(box.y + 40);
    await (await short.rest()).lift();
    await expect.poll(() => topOfSheet(companion)).toBe(Math.round(box.y));

    const long = await touch(page, grip);
    await long.moveTo({ x: grip.x, y: screen(page).height - 20 });
    await long.lift();
    await expect(companion.panel).toBeHidden();
  });

  test("a finger on the list first brings the sheet up, then scrolls the list", async ({ page, talk, companion }) => {
    await talk.open();
    await companion.open();
    await still(page);
    const low = await topOfSheet(companion);
    const { width, height } = screen(page);
    const [x, upper, lower] = [width / 2, height * 0.55, height * 0.85];
    const row = companion.row("trash");
    const fromSheet = async () => (await row.boundingBox())!.y - (await topOfSheet(companion));

    await swipe(page, { x, y: lower }, { x, y: upper });
    await expect.poll(() => topOfSheet(companion), "it’s taller").toBeLessThan(low - 200);
    await still(page);
    const high = await topOfSheet(companion);
    const from = await fromSheet();

    await swipe(page, { x, y: lower }, { x, y: upper });
    await expect.poll(fromSheet, "now the list moves").toBeLessThan(from - 60);
    expect(await topOfSheet(companion), "and the sheet doesn’t").toBe(high);

    await swipe(page, { x, y: upper }, { x, y: upper + 50 });
    await still(page);
    expect(await topOfSheet(companion), "pulling the list down a little isn’t closing it").toBe(high);
  });

  test("the grip works with a tap as well", async ({ page, talk, companion }) => {
    await talk.open();
    await companion.open();
    await still(page);
    const low = await topOfSheet(companion);
    await companion.panel.getByRole("button", { name: "Make it taller" }).tap();
    await expect.poll(() => topOfSheet(companion)).toBeLessThan(low - 200);
    await companion.panel.getByRole("button", { name: "Make it shorter" }).tap();
    await expect.poll(() => topOfSheet(companion)).toBe(low);
  });

  test("it opens at what’s new, with nothing in front of it", async ({ page, talk, companion }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    await companion.open();
    await still(page);
    const row = companion.row("table-");
    await expect(row).toContainText("Dinner at Osteria Lena");
    const inTheWay = await row.getByRole("button").first().evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      const seen = [0.15, 0.5, 0.85].map((share) => document.elementFromPoint(left + (right - left) * 0.3, top + (bottom - top) * share));
      return seen.filter((hit) => !hit || !el.contains(hit)).map((hit) => (hit?.closest("div") ?? hit)?.textContent?.trim() ?? "off the screen");
    });
    expect(inTheWay).toEqual([]);
  });
});
