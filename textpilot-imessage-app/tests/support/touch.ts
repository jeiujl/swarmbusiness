import type { Locator, Page } from "@playwright/test";

export type Point = { x: number; y: number };

/**
 * One finger on the glass. Playwright can tap; holding and dragging have to go
 * through the browser's own protocol. Moves are paced by the screen's frames,
 * so a drag has the speed the page thinks it has.
 */
export async function touch(page: Page, start: Point) {
  const browser = await page.context().newCDPSession(page);
  let at = start;
  const frame = () => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
  const send = (type: "touchStart" | "touchMove" | "touchEnd") =>
    browser.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [at] });

  await send("touchStart");
  const finger = {
    async moveTo(to: Point, frames = 14) {
      const from = at;
      for (let i = 1; i <= frames; i++) {
        at = { x: from.x + ((to.x - from.x) * i) / frames, y: from.y + ((to.y - from.y) * i) / frames };
        await send("touchMove");
        await frame();
      }
      return finger;
    },
    /** Stays put for a moment, so letting go doesn't throw anything. */
    async rest(frames = 12) {
      for (let i = 0; i < frames; i++) {
        at = { x: at.x, y: at.y + (i % 2 ? 0.5 : -0.5) };
        await send("touchMove");
        await frame();
      }
      return finger;
    },
    async lift() {
      await send("touchEnd");
      await browser.detach();
    },
  };
  return finger;
}

/** A quick stroke from one place to another. */
export async function swipe(page: Page, from: Point, to: Point) {
  const finger = await touch(page, from);
  await finger.moveTo(to, 8);
  await finger.lift();
}

export async function middleOf(it: Locator): Promise<Point> {
  const box = await it.boundingBox();
  if (!box) throw new Error(`Not on the page: ${it}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
