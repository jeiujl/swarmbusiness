import type { Page } from "@playwright/test";
import { audit, readable, type Allowed } from "../support/audit";
import { expect, test } from "../support/test";

/*
 * On a big screen the conversation comes along: once the phone has scrolled away
 * it waits in the corner as one line, and opens there when it's needed. What a
 * phone does instead is in phone.spec.ts.
 */

const EVERY_BIG_SCREEN = { tag: ["@desktop", "@laptop"] };

/** The line in the corner. While it isn't wanted it's still on the page, but out of reach. */
const line = (page: Page) => page.getByTestId("dock").getByRole("button", { name: /^Open the thread/ }).and(page.locator(":not([inert])"));

/** The audit looks at the whole page without letting it react. For a visitor the thread is gone by the time the phone is back, which the test below checks. */
const FOLDS_AWAY: Allowed = { rule: "covered", within: "#top", why: "the open thread folds away when the phone it belongs to scrolls back into view" };

const goTo = (page: Page, section: string) => page.locator(section).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));

test("it only turns up when there’s a conversation to come back to", EVERY_BIG_SCREEN, async ({ page, talk }) => {
  await talk.open();
  await goTo(page, "#how");
  await expect(page.getByTestId("phone")).not.toBeInViewport({ ratio: 0.1 });
  await expect(line(page)).toHaveCount(0);

  await goTo(page, "#top");
  await talk.play("dinner");
  await expect(line(page), "the phone itself is right there").toHaveCount(0);

  await goTo(page, "#how");
  await expect(line(page)).toBeInViewport({ ratio: 1 });
  await expect(line(page), "the last thing that was said").toContainText("Want it?");

  await goTo(page, "footer");
  await expect(line(page), "it doesn’t stand on the small print").toHaveCount(0);
  await goTo(page, "#top");
  await expect(line(page)).toHaveCount(0);
});

test("it opens ready to type, and folds away again", EVERY_BIG_SCREEN, async ({ page, talk }) => {
  await talk.open();
  await talk.play("dinner");
  await goTo(page, "#how");
  await line(page).click();
  await expect(talk.log).toBeInViewport();
  await expect(talk.composer).toBeFocused();
  await expect(talk.lastReply, "it’s the same conversation").toContainText("Want it?");
  expect(readable(await audit(page, [FOLDS_AWAY])), "over the page").toEqual([]);

  await page.keyboard.type("Book it");
  await page.keyboard.press("Enter");
  await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
  await talk.settled();

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("dock").getByRole("log")).toBeHidden();
  await expect(line(page)).toBeFocused();
  await expect(line(page)).toContainText("7:05");

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("dock").getByRole("log")).toBeVisible();
  await goTo(page, "#top");
  await expect(page.getByTestId("dock").getByRole("log"), "there’s no need for two of them").toBeHidden();
  await expect(page.getByTestId("phone").locator('[data-card="reservation"]'), "and the phone knows too").toHaveAttribute("data-state", "booked");
});

test("a text tapped further down the page is answered right there", EVERY_BIG_SCREEN, async ({ page, talk }) => {
  await talk.open();
  const text = page.locator("#how").getByRole("button", { name: /wheres my package/ });
  await text.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await page.evaluate(() => scrollY);

  await text.click();
  await expect(page.getByTestId("dock").getByRole("log")).toBeInViewport();
  await expect(talk.mine).toContainText("wheres my package");
  await talk.settled();
  await expect(talk.card("tracking")).toBeInViewport();
  expect(await page.evaluate(() => scrollY), "nobody was dragged anywhere").toBe(before);

  await page.getByTestId("dock").getByRole("button", { name: /^(?:Close|Back)/ }).first().click();
  await expect(page.getByTestId("dock").getByRole("log")).toBeHidden();
});

test("what it remembers can be opened from there, and leads back", async ({ page, talk, companion }) => {
  await talk.open();
  await talk.say("I’m vegetarian");
  for (const preset of ["briefing", "call"] as const) await talk.play(preset);
  await goTo(page, "#how");
  await line(page).click();
  await talk.thread.getByRole("button", { name: /contact details/ }).click();
  await talk.thread.getByRole("dialog", { name: "About TextPilot" }).getByRole("button", { name: /^What it remembers/ }).click();
  await expect(companion.panel, "the phone it could stand beside is out of sight").toBeVisible();
  expect(await companion.covers()).toBe(true);

  await (await companion.openRow("diet")).getByRole("button", { name: "Show in thread" }).click();
  await expect(page.getByRole("dialog", { name: /^What it remembers/ })).toBeHidden();
  await expect(talk.mine.filter({ hasText: "I’m vegetarian" })).toBeInViewport({ ratio: 0.9 });
});
