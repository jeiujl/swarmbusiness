import { RFQS } from "@/data/rfqs";
import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor } from "./support/world";

/** What the reading missed, what they ask for on the phone, and what only they can say. */

const [ITEM, OTHER] = PLENTY;
const FIRST_NAME = ACCOUNT.contacts[0].name.split(" ")[0];

const newLine = (desk: Desk) => desk.page.getByRole("listitem", { name: "New line" });
/** Lines put on by hand are numbered on their own. */
const added = (desk: Desk) => desk.page.locator('[data-line-row="A1"]');

/** Picks the item for a new line, which puts it on the order. */
async function pick(desk: Desk, mpn: string) {
  await newLine(desk).getByRole("combobox", { name: "Item" }).fill(mpn);
  await newLine(desk).getByRole("option", { name: startsWith(mpn) }).first().click();
  await expect(newLine(desk)).toBeHidden();
}

/** Drags over words in the message, the way a person selects them. */
async function select(desk: Desk, words: string) {
  const { from, to, y } = await desk.page.locator("[data-source-text]").evaluate((page, words) => {
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent!.indexOf(words);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + words.length);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      return { from: left + 1, to: right - 1, y: (top + bottom) / 2 };
    }
    throw new Error(`The message does not say "${words}"`);
  }, words);
  const { mouse } = desk.page;
  await mouse.move(from, y);
  await mouse.down();
  await mouse.move(to, y, { steps: 4 });
  await mouse.up();
}

test("something they add on the phone goes on the order and on the quote, and can be taken back", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}`));
  await desk.main.getByRole("button", { name: "Add a line" }).click();
  await expect(newLine(desk).getByRole("spinbutton", { name: "Quantity" })).toBeFocused();
  await newLine(desk).getByRole("spinbutton", { name: "Quantity" }).fill("7");
  await pick(desk, OTHER.mpn);
  await expect(added(desk)).toContainText(OTHER.mpn);
  await expect(added(desk)).toContainText(money(priceFor(OTHER, 7).recommended * 7));

  await added(desk).getByRole("button", { name: startsWith("Undo adding") }).click();
  await expect(added(desk)).toBeHidden();
  await expect(desk.rows).toHaveCount(1);

  await desk.command("Add a line");
  await pick(desk, OTHER.mpn);
  await expect(added(desk)).toContainText(OTHER.mpn);
  await desk.approve();
  await expect(desk.sheet).toContainText(ITEM.mpn);
  await expect(desk.sheet).toContainText(OTHER.mpn);
});

test("words the reading passed over become a line, marked in the message like any other", async ({ desk }) => {
  const words = "the thing on the left";
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n\nWe also like ${words}, you know which.`));
  await expect(desk.rows).toHaveCount(1);
  await select(desk, words);
  await desk.main.getByRole("button", { name: "Add as a line" }).click();
  await expect(newLine(desk)).toContainText(words);
  await pick(desk, OTHER.mpn);
  await expect(added(desk)).toContainText(OTHER.mpn);
  await expect(desk.page.locator('[data-line-mark="A1"]')).toHaveText(words);
});

test("a message without a part gets an answer that asks for one", async ({ desk, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await desk.paste(emailFrom(ACCOUNT, "Pic attached, call me about it."));
  await desk.main.getByRole("button", { name: "Ask what they need" }).click();
  const reply = desk.dialog(startsWith("Write"));
  await expect(reply.getByRole("textbox", { name: "Message" })).toHaveValue(/could not find a part number/);
  await reply.getByRole("button", { name: "Copy the message" }).click();
  await expect(reply).toBeHidden();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Can you send me the part number");
});

test("a line that names nothing is not guessed at, it is asked about in their own words", async ({ desk }) => {
  const pointsAtPicture = RFQS.find(({ body, attachment }) => !attachment && /\bpic\b/i.test(body))!;
  await desk.go(`/rfq/${pointsAtPicture.id}`);
  await desk.reviewed();
  await desk.row(1).getByRole("button", { name: startsWith("Ask ") }).click();
  const message = desk.dialog(startsWith("Write")).getByRole("textbox", { name: "Message" });
  await expect(message).toHaveValue(/You mention a picture, but none came/);
  await expect(message).toHaveValue(new RegExp(`"${await desk.words(1).innerText()}": which item is that`));
});

test("every open question on an order fits in one message back", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n2 Zorbex ZX-9917 flow sensor`));
  await desk.command("Write back with questions");
  const message = desk.dialog(`Write to ${ACCOUNT.contacts[0].name}`).getByRole("textbox", { name: "Message" });
  await expect(message).toHaveValue(startsWith(`Hi ${FIRST_NAME},`));
  await expect(message).toHaveValue(/ZX-9917.*can you send the part number/);
  await expect(message).toHaveValue(/The other line is clear/);
});
