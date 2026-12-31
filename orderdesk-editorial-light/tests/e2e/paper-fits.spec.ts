import type { Page } from "@playwright/test";
import { expect, test } from "./support/app";

/**
 * The customer's own paper is what every line is checked against. All of it is on
 * the screen at any width, down to the last column: a scan, a rival's quote and a
 * plant's requisition, on the workbench and in the run.
 */

const SCAN = "RFQ-2043";
const RIVAL = "RFQ-2047";
const REQUISITION = "RFQ-2035";

/** What of the paper lies past its own right edge, and the smallest type on it. */
const paperOn = (page: Page) =>
  page.locator("[data-source-text]").first().evaluate((paper) => {
    const all = [paper, ...paper.querySelectorAll<HTMLElement>("*")];
    const right = paper.closest("article")!.getBoundingClientRect().right;
    const words = all.filter((el) => el.childElementCount === 0 && el.textContent!.trim() && parseFloat(getComputedStyle(el).fontSize) > 0);
    return {
      cut: all.filter((el) => getComputedStyle(el).overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1).length,
      past: words.filter((el) => el.getBoundingClientRect().right > right + 1).map((el) => el.textContent),
      size: Math.min(...words.map((el) => parseFloat(getComputedStyle(el).fontSize))),
    };
  });

for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 1024, height: 768 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width} wide`, () => {
    test.use({ viewport, reducedMotion: "reduce" });

    for (const id of [SCAN, RIVAL, REQUISITION]) {
      test(`all of ${id} is on the paper`, async ({ desk, page }) => {
        await desk.go(`/rfq/${id}`);
        await desk.reviewed();
        if (viewport.width < 1024) await page.getByText("Document", { exact: true }).click();
        await expect(page.locator("[data-source-text]").first()).toBeVisible();
        const paper = await paperOn(page);
        expect(paper).toMatchObject({ cut: 0, past: [] });
        expect(paper.size, "and can still be read").toBeGreaterThanOrEqual(viewport.width < 1280 ? 8.5 : 11);
      });
    }
  });
}

test("it follows the divider, and is as large as it was once there is room again", async ({ desk, page }) => {
  await desk.go(`/rfq/${RIVAL}`);
  await desk.reviewed();
  const before = await paperOn(page);
  const divider = page.getByRole("separator");
  await divider.focus();
  await page.keyboard.press("Home");
  await expect.poll(async () => (await paperOn(page)).size).toBeLessThan(before.size);
  expect(await paperOn(page)).toMatchObject({ cut: 0, past: [] });
  await page.keyboard.press("End");
  await expect.poll(() => paperOn(page)).toMatchObject({ ...before, cut: 0, past: [] });
});

test("in the run as well, where a manager decides about the rival's price", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.switchTo("Dale Brandt");
  await desk.go(`/inbox/run?ids=${RIVAL}`);
  await page.getByRole("button", { name: "Answer 1 question" }).click();
  await expect(page.locator("[data-source-text]").first()).toBeVisible();
  expect(await paperOn(page)).toMatchObject({ cut: 0, past: [] });
});

test("a total that stands at the right edge of the paper stays there, in one piece", async ({ desk, page }) => {
  await desk.go(`/rfq/${RIVAL}`);
  await desk.reviewed();
  const paper = page.locator("[data-source-text]").first();
  const total = paper.getByText(/^\s*Merchandise total\s+536\.42\s*$/).last();
  const [box, sheet] = [(await total.boundingBox())!, (await paper.boundingBox())!];
  expect(box.height, "on one line").toBeLessThan(32);
  expect(sheet.x + sheet.width - (box.x + box.width), "at the right").toBeLessThan(36);
});
