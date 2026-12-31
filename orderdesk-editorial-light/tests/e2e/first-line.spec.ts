import { expect, test, type Desk } from "./support/app";

/**
 * An order opens on the first line that wants an answer, and the thread leads
 * there from their words. So the line and its question are on the screen, also in
 * a window that is lower than the order is long.
 */

/** Which line it is, and how far it reaches past the edges of the part that shows. */
const chosen = (desk: Desk) =>
  desk.main.evaluate((main) => {
    const row = main.querySelector("[data-line-row][data-active]")!;
    const pane = row.closest("section[aria-label='Order']")!.getBoundingClientRect();
    const foot = main.querySelector(".page-foot")!.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    return { line: row.getAttribute("data-line-row"), over: Math.max(0, pane.top - box.top), under: Math.max(0, box.bottom - Math.min(pane.bottom, foot.top)) };
  });

for (const [id, line] of [["RFQ-2039", "L5"], ["RFQ-2035", "L3"]]) {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 789 }]) {
    test.describe(`${id} at ${viewport.width} x ${viewport.height}`, () => {
      test.use({ viewport });
      test("opens with its first question on the screen", async ({ desk, page }) => {
        await desk.go(`/rfq/${id}`);
        await desk.reviewed();
        await expect.poll(() => chosen(desk)).toEqual({ line, over: 0, under: 0 });
        const pane = page.locator("[data-pane=order]");

        await test.step("somebody who scrolls up again is left alone", async () => {
          await pane.hover();
          await page.mouse.wheel(0, -2000);
          await page.waitForTimeout(600);
          expect(await pane.evaluate((el) => el.scrollTop)).toBe(0);
        });

        await test.step("and it stands there when they come back to it", async () => {
          await page.getByRole("link", { name: /^Inbox/ }).first().click();
          await expect(page).toHaveURL(/\/inbox$/);
          await page.goBack();
          await desk.reviewed();
          await expect.poll(() => chosen(desk)).toMatchObject({ over: 0, under: 0 });
        });
      });
    });
  }
}

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("an order is read from its top, because nothing points at a line there", async ({ desk, page }) => {
    await desk.go("/rfq/RFQ-2039");
    await desk.reviewed();
    await page.waitForTimeout(600);
    expect(await page.locator("[data-pane=order]").evaluate((pane) => pane.scrollTop)).toBe(0);
  });
});
