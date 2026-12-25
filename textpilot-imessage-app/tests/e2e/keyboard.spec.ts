import type { Locator } from "@playwright/test";
import { audit, readable, still } from "../support/audit";
import type { Talk } from "../support/talk";
import { expect, test } from "../support/test";

/*
 * With a mouse, the phone on the page has its own keyboard. It's a drawing:
 * screen readers never hear of it, so these tests have to go by its markup.
 */

const keyboard = (talk: Talk) => talk.thread.locator(".phone-keyboard");
const key = (board: Locator, name: string) => board.locator(`[data-key="${name}"]`).filter({ visible: true });
const suggestions = (board: Locator) => board.locator(".phone-suggestions > *");

test.describe("with a mouse", { tag: ["@desktop", "@laptop"] }, () => {
  test("it comes up to write with, and leaves the question in view", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    const board = keyboard(talk);
    await expect(board).toBeHidden();

    await talk.composer.click();
    await expect(board).toBeVisible();
    await still(page);
    await expect(board).toBeInViewport({ ratio: 0.99 });
    const field = (await talk.composer.boundingBox())!;
    for (const it of [talk.lastReply.locator("[data-shape]"), ...(await talk.offers.all())]) {
      const { y, height } = (await it.boundingBox())!;
      expect(y + height, `${await it.innerText()} stays above the field`).toBeLessThanOrEqual(field.y);
    }
    expect(readable(await audit(page))).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(board).toBeHidden();
  });

  test("a click on a key types it", async ({ page, talk }) => {
    await talk.open();
    await talk.composer.click();
    const board = keyboard(talk);
    await still(page);

    for (const letter of "gett") await key(board, letter).click();
    await expect(talk.composer, "with a capital to start").toHaveValue("Gett");
    await key(board, "backspace").click();
    await key(board, " ").click();
    for (const letter of "milk") await key(board, letter).click();
    await expect(talk.composer).toHaveValue("Get milk");

    await key(board, "plate").click();
    await key(board, "2").click();
    await expect(talk.composer).toHaveValue("Get milk2");
    await key(board, "backspace").click();
    await talk.after(() => talk.send.click());
    await expect(talk.mine.last()).toContainText("Get milk");
    await expect(board, "out of the way of the answer").toBeHidden();
  });

  test("the words above the keys are enough to write a whole text", async ({ page, talk }) => {
    await talk.open();
    await talk.composer.click();
    const board = keyboard(talk);
    await still(page);
    for (let words = 1; words <= 12 && (await suggestions(board).count()); words++) {
      await suggestions(board).first().click();
      await expect.poll(() => talk.composer.inputValue().then((v) => v.trim().split(" ").length), { message: "one more word" }).toBe(words);
    }
    const text = (await talk.composer.inputValue()).trim();
    expect(text.split(" ").length, text).toBeGreaterThan(2);
    await talk.after(() => talk.send.click());
    await expect(talk.mine.last()).toContainText(text);
  });

  test("keys light up under a real keyboard too", async ({ page, talk }) => {
    await talk.open();
    await talk.composer.click();
    const lit = keyboard(talk).locator("[data-key][data-lit]");
    await expect(lit).toHaveCount(0);
    await page.keyboard.down("b");
    await expect(lit).toHaveAttribute("data-key", "b");
    await page.keyboard.up("b");
    await expect(lit).toHaveCount(0);
  });
});

test("nobody gets a second keyboard on a touch screen", { tag: ["@tablet", "@phone"] }, async ({ talk }) => {
  await talk.open();
  await talk.say("Get milk");
  await talk.composer.tap();
  await expect(talk.composer).toBeFocused();
  await expect(keyboard(talk)).toHaveCount(0);
});
