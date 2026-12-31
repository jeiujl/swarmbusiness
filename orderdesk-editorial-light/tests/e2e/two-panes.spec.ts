import { expect, test, type Desk } from "./support/app";
import { MANY } from "./support/world";

/**
 * The document and the order scroll, each for itself. The page around them never
 * does: whoever turns the wheel at the end of a list still has the bar with the
 * total, and the numbers of the lines, where they were.
 */

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];

/** Lines with answers, a table to compare items, and words only a screen reader gets. */
const LONG = "/rfq/RFQ-2046";

/** How far the page itself went, and how much further it could go. */
const pageOf = (desk: Desk) =>
  desk.main.evaluate((main) => ({ gone: main.scrollTop, room: main.scrollHeight - main.clientHeight }));

const STILL = { gone: 0, room: 0 };

for (const viewport of SIZES) {
  test.describe(`${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport });

    test("the page stays where it is, whatever is scrolled or focused", async ({ desk, page }) => {
      await desk.go(LONG);
      await desk.reviewed();
      const bar = desk.main.locator(".page-foot");
      const before = (await bar.boundingBox())!;
      expect(before.y + before.height, "the bar stands at the bottom of the window").toBeCloseTo(viewport.height, 0);
      expect(await pageOf(desk)).toEqual(STILL);

      await test.step("the wheel over the last line", async () => {
        const last = desk.rows.last();
        await last.scrollIntoViewIfNeeded();
        await last.hover({ position: { x: 40, y: 12 } });
        for (let turn = 0; turn < 12; turn++) await page.mouse.wheel(0, 400);
        await page.waitForTimeout(250);
        expect(await pageOf(desk)).toEqual(STILL);
        expect(await bar.boundingBox()).toEqual(before);
      });

      await test.step("End, with the keyboard on a line", async () => {
        await desk.rows.last().focus();
        await page.keyboard.press("End");
        await page.waitForTimeout(250);
        expect(await pageOf(desk)).toEqual(STILL);
        expect(await bar.boundingBox()).toEqual(before);
      });

      await test.step("a focus that jumps to the end and back", async () => {
        const controls = page.locator('[data-pane="order"]').getByRole("button");
        await controls.last().focus();
        await controls.first().focus();
        await controls.last().focus();
        expect(await pageOf(desk)).toEqual(STILL);
        expect(await bar.boundingBox()).toEqual(before);
      });
    });
  });
}

test("a long order scrolls to its last line and not beyond", async ({ desk, page }) => {
  await desk.paste(MANY.map((sku, i) => `${(i % 9) + 1} ea ${sku.mpn}`).join("\n"));
  const pane = page.locator('[data-pane="order"]');
  await pane.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(desk.rows.last()).toBeInViewport();
  await pane.hover();
  for (let turn = 0; turn < 10; turn++) await page.mouse.wheel(0, 600);
  await page.waitForTimeout(250);
  expect(await pageOf(desk)).toEqual(STILL);
});
