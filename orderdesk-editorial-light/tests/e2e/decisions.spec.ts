import { money } from "@/lib/format";
import { ASK_REASONS } from "@/lib/labels";
import { expect, startsWith, test, type Desk } from "./support/app";
import { letItSend } from "./support/server";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor, SHORT, SUBSTITUTE } from "./support/world";

/** Every answer a person can give on a line, and what it does to the order and to the quote. */

const [ITEM, OTHER] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 10);
const HELD = priceFor(ITEM, 10, ACCOUNT, ASKED).recommended;

const pushyBuyer = emailFrom(ACCOUNT, `10 ${ITEM.mpn} @ ${ASKED.toFixed(2)}\n5 ${OTHER.mpn}`);

/** A button inside one order line, or in the open question under it. */
const onLine = (desk: Desk, position: number, name: string) =>
  desk.row(position).getByRole("button", { name: startsWith(name) }).first();

/** Fills in the dialog that asks a manager, and sends it. */
async function askDale(desk: Desk) {
  const dialog = desk.dialog("Ask for a price on line 1");
  await dialog.getByRole("radio", { name: ASK_REASONS[1] }).check();
  await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
}

test("a short item is swapped for its substitute, and the quote says what it replaces", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${SHORT.mpn}`));
  await onLine(desk, 1, "Use the substitute").click();
  await expect(desk.row(1)).toContainText(SUBSTITUTE.mpn);
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await desk.approve();
  await expect(desk.sheet).toContainText(SUBSTITUTE.mpn);
  await expect(desk.sheet).toContainText(SHORT.mpn);
});

test("a short item can go out late instead, and the quote gives the wait", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${SHORT.mpn}`));
  await onLine(desk, 1, "Ship late").click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await desk.approve();
  await expect(desk.sheet).toContainText(SHORT.mpn);
  await expect(desk.sheet).not.toContainText(SUBSTITUTE.mpn);
  await expect(desk.sheet).toContainText(new RegExp(`${SHORT.leadDays} days?`));
});

test("a price under the floor is held at the floor", async ({ desk }) => {
  await desk.paste(pushyBuyer);
  await onLine(desk, 1, `Hold at ${money(HELD)}`).click();
  await expect(desk.row(1)).toContainText(money(HELD * 10));
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await desk.approve();
  await expect(desk.sheet).toContainText((HELD * 10).toFixed(2));
});

test("a rep asks for a price under the floor, a manager allows it, and the quote carries it", async ({ desk, page }) => {
  await desk.paste(pushyBuyer);

  await test.step("Renee asks", async () => {
    await onLine(desk, 1, "Ask for approval").click();
    const dialog = desk.dialog("Ask for a price on line 1");
    await expect(dialog.getByRole("spinbutton", { name: "Unit price" })).toHaveValue(ASKED.toFixed(2));
    await dialog.getByRole("radio", { name: ASK_REASONS[1] }).check();
    await dialog.getByRole("textbox", { name: "Anything to add" }).fill("Good through Friday");
    await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
    await expect(dialog).toBeHidden();
    await expect(desk.nextStep).toHaveText(startsWith("Waiting on a manager"));
    await expect(desk.nextStep).toBeDisabled();
  });

  await test.step("Dale says yes", async () => {
    await desk.switchTo("Dale Brandt");
    await desk.press("g a");
    await expect(page).toHaveURL("/approvals");
    await expect(desk.main).toContainText(`${ASK_REASONS[1]}. Good through Friday`);
    await page.getByRole("button", { name: `Approve ${money(ASKED)}` }).first().click();
  });

  await test.step("Renee sends it out at that price", async () => {
    await desk.switchTo("Renee Kowalczyk");
    await desk.press("g w");
    await expect(desk.row(1)).toContainText(money(ASKED * 10));
    await desk.approve();
    await expect(desk.sheet).toContainText((ASKED * 10).toFixed(2));
    await expect(desk.main).toContainText("Dale Brandt allowed it");
  });
});

test("the server takes a price a manager allowed when the rep emails the quote", async ({ desk, page }) => {
  const handed = await letItSend(page);
  await desk.goWithKey("/", { ofItsOwn: true });
  await desk.paste(pushyBuyer);
  await onLine(desk, 1, "Ask for approval").click();
  await askDale(desk);
  await desk.switchTo("Dale Brandt");
  await desk.press("g a");
  await page.getByRole("button", { name: `Approve ${money(ASKED)}` }).first().click();
  await desk.switchTo("Renee Kowalczyk");
  await desk.press("g w");
  await desk.approve();

  await page.getByRole("button", { name: "Email it" }).click();
  const dialog = desk.dialog(startsWith("Email quote"));
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(handed).toHaveLength(1);
});

test("an ask can be withdrawn, and the line is open again", async ({ desk }) => {
  await desk.paste(pushyBuyer);
  await onLine(desk, 1, "Ask for approval").click();
  await askDale(desk);
  await onLine(desk, 1, "Withdraw").click();
  await expect(onLine(desk, 1, `Hold at ${money(HELD)}`)).toBeVisible();
});

test("a manager who allows a price does not have to ask anyone", async ({ desk }) => {
  await desk.paste(pushyBuyer);
  await desk.switchTo("Dale Brandt");
  await onLine(desk, 1, "Approve this price").click();
  const dialog = desk.dialog("Approve a price on line 1");
  await dialog.getByRole("radio", { name: ASK_REASONS[1] }).check();
  await dialog.getByRole("button", { name: "Approve this price" }).click();
  await expect(desk.row(1)).toContainText(money(ASKED * 10));
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("a rep who types a price under the floor is led to the question, not to a dead end", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}`));
  await desk.row(1).getByRole("button", { name: startsWith("Unit price") }).click();
  await page.getByRole("spinbutton", { name: "Unit price" }).fill(ASKED.toFixed(2));
  await desk.row(1).getByRole("button", { name: "Ask for approval" }).click();
  const dialog = desk.dialog("Ask for a price on line 1");
  await expect(dialog.getByRole("spinbutton", { name: "Unit price" })).toHaveValue(ASKED.toFixed(2));
});

test("an unclear line offers candidates, and a number key picks one", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, "need 6 of the 20 amp single pole breakers"));
  await desk.press("j");
  const candidates = desk.row(1).getByRole("button", { name: /^Use .+% match$/ });
  await expect(candidates.nth(1)).toBeVisible();
  const [, second] = (await candidates.nth(1).getAttribute("aria-label"))!.match(/^Use (.+), \d+% match$/)!;
  await desk.press("2");
  await expect(desk.row(1)).toContainText(second);
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("another item is found by searching the catalog from the line", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `6 ${ITEM.mpn}`));
  await desk.row(1).getByRole("button", { name: startsWith("Quantity") }).click();
  await desk.row(1).getByRole("button", { name: "Change item" }).click();
  await page.keyboard.type(OTHER.mpn);
  await desk.row(1).getByRole("option", { name: new RegExp(OTHER.mpn) }).first().click();
  await expect(desk.row(1)).toContainText(OTHER.mpn);
  await expect(desk.row(1)).toContainText(money(priceFor(OTHER, 6).offered * 6));
});

test("a part we do not carry is priced from a vendor's answer and quoted as a special order", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `3 ${ITEM.mpn}\n2 Zorbex ZX-9917 flow sensor`));
  await onLine(desk, 2, "Find a source").click();
  const dialog = desk.dialog("Find a source for line 2");
  await expect(dialog.getByRole("textbox", { name: "Message to a vendor" })).toHaveValue(/Quantity: 2[\s\S]*ZX-9917/);
  await dialog.getByRole("button", { name: "Enter the answer" }).last().click();
  for (const [label, words] of [
    ["Part number", "ZX-9917"],
    ["Maker", "Zorbex"],
    ["Description", "flow sensor 1in 24vdc"],
    ["Vendor", "Quad Cities Controls"],
  ]) {
    await dialog.getByRole("textbox", { name: label }).fill(words);
  }
  await dialog.getByRole("combobox", { name: "Category" }).selectOption({ index: 1 });
  await dialog.getByRole("spinbutton", { name: "Our cost" }).fill("64.00");
  await dialog.getByRole("spinbutton", { name: "Lead time" }).fill("9");
  await dialog.getByRole("button", { name: "Add to the order" }).click();
  await expect(desk.row(2)).toContainText("ZX-9917");

  await desk.approve();
  await expect(desk.sheet).toContainText("FLOW SENSOR 1IN 24VDC");
  await expect(desk.sheet).toContainText(/9 days/);
  await expect(desk.sheet).not.toContainText("Quad Cities Controls");
  await expect(desk.main).toContainText("Quad Cities Controls");
});

test("a vendor's answer starts from the customer's own words, and nothing moves while it is typed", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `3 ${ITEM.mpn}\n10/3 SO cord, 100 feet`));
  const dialog = desk.dialog("Find a source for line 2");
  const toTheAnswer = async () => {
    await onLine(desk, 2, "Find a source").click();
    await dialog.getByRole("button", { name: "Enter the answer" }).last().click();
    await expect(dialog.getByRole("textbox", { name: "Part number" })).toBeFocused();
  };
  await toTheAnswer();
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("10/3 SO cord");
  await expect(dialog.getByRole("combobox", { name: "Per" })).toHaveValue("FT");
  // Nothing was typed yet, so there is nothing to ask about.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await toTheAnswer();
  await page.keyboard.type("SOOW-10-3");
  await dialog.getByRole("textbox", { name: "Maker" }).fill("Zorbex");
  await dialog.getByRole("textbox", { name: "Vendor" }).fill("Quad Cities Controls");
  await dialog.getByRole("combobox", { name: "Category" }).selectOption({ index: 1 });
  await dialog.getByRole("spinbutton", { name: "Our cost" }).fill("1.10");
  const days = dialog.getByRole("spinbutton", { name: "Lead time" });
  const before = await days.boundingBox();
  await days.fill("4");
  await expect(dialog).toContainText("Special order, 4 days");
  expect((await days.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  await dialog.getByRole("button", { name: "Back" }).click();
  await expect(dialog.getByRole("textbox", { name: "Message to a vendor" })).toBeFocused();
});

test("a part we have on file by another unit is for a manager to buy in, and the dialog says so", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `3 ${ITEM.mpn}\n2 Zorbex ZX-9917 flow sensor`));
  await onLine(desk, 2, "Find a source").click();
  const dialog = desk.dialog("Find a source for line 2");
  await dialog.getByRole("button", { name: "Enter the answer" }).last().click();
  for (const [label, words] of [["Part number", "R410A-25 E940E"], ["Maker", "Zorbex"], ["Description", "refrigerant 25lb"], ["Vendor", "Quad Cities Controls"]]) {
    await dialog.getByRole("textbox", { name: label }).fill(words);
  }
  await dialog.getByRole("combobox", { name: "Category" }).selectOption({ index: 1 });
  await dialog.getByRole("spinbutton", { name: "Our cost" }).fill("1.00");
  await dialog.getByRole("spinbutton", { name: "Lead time" }).fill("9");
  await expect(dialog).toContainText(/by the cylinder\. If this is another part, a manager can file it\./);
  await expect(dialog.getByRole("button", { name: "Add to the order" })).toBeDisabled();
  if (process.env.SHOTS) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(450);
      await page.screenshot({ path: `${process.env.SHOTS}/source-${width}.png` });
    }
  }
});

test("a line left off is not charged, and the quote lists it honestly", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n5 ${OTHER.mpn}`));
  await desk.row(2).hover();
  await onLine(desk, 2, "Leave off line 2").click();
  await expect(desk.row(2)).toContainText("Left off");
  await desk.approve();
  await expect(desk.sheet).toContainText(`Subtotal${money(priceFor(ITEM, 10).offered * 10)}`);
  await expect(desk.sheet).toContainText("Not on this quote");
  await expect(desk.sheet).toContainText(OTHER.mpn);
});

test("what slides under a pointer at rest keeps quiet until it is pointed at", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, Array.from({ length: 14 }, (_, i) => `${i + 2} ${[ITEM, OTHER][i % 2].mpn}`).join("\n")));
  const tip = page.getByRole("tooltip").filter({ visible: true });
  await onLine(desk, 3, "Accept line 3").hover();
  await expect(tip).toContainText("Accept line 3");
  const [third, fourth] = await Promise.all([3, 4].map(async (n) => (await onLine(desk, n, `Accept line ${n}`).boundingBox())!.y));
  await page.mouse.wheel(0, fourth - third);
  await expect.poll(async () => (await onLine(desk, 4, "Accept line 4").boundingBox())!.y).toBeCloseTo(third, 0);
  await page.waitForTimeout(700);
  await expect(tip).toBeHidden();
  const { x, y } = (await onLine(desk, 4, "Accept line 4").boundingBox())!;
  await page.mouse.move(x + 6, y + 6);
  await expect(tip).toContainText("Accept line 4");
});

test("goods they wrote twice are one line when somebody says so, and the customer reads of nothing missing", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n5 ${OTHER.mpn}\n10 ${ITEM.mpn}`));
  await expect(desk.row(3)).toContainText("Also on line 1, for 10. Is this one on top of that?");
  await desk.row(3).getByRole("button", { name: "No, leave line 3 off the quote" }).click();
  await expect(desk.row(3)).toContainText("Left off");
  await desk.approve();
  await expect(desk.sheet).toContainText(`Subtotal${money(priceFor(ITEM, 10).offered * 10 + priceFor(OTHER, 5).offered * 5)}`);
  await expect(desk.sheet).not.toContainText("Not on this quote");
});

test("the pointer resting on a button that was pressed does not cover what came of it", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n5 ${OTHER.mpn}`));
  await onLine(desk, 2, "Leave off line 2").click();
  await expect(desk.row(2)).toContainText("Left off");
  // Longer than a tooltip waits.
  await page.waitForTimeout(700);
  const tip = page.getByRole("tooltip").filter({ visible: true });
  await expect(tip).toBeHidden();
  await desk.row(1).hover();
  await onLine(desk, 2, "Put back line 2").hover();
  await expect(tip, "whoever comes back to it is told what it does").toHaveText("Put back line 2");
});

test("every answer on a line can be taken back", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${SHORT.mpn}`));
  await onLine(desk, 1, "Use the substitute").click();
  await expect(desk.row(1)).toContainText(SUBSTITUTE.mpn);
  await onLine(desk, 1, "Undo").click();
  await expect(onLine(desk, 1, "Use the substitute")).toBeVisible();
});

test("a filed quote is revised: same number, second revision, new price", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}`));
  await desk.approve();
  const quote = page.url();
  await page.goBack();
  await page.getByRole("button", { name: "Revise" }).click();
  await desk.press("j");
  await desk.press("e");
  await page.getByRole("spinbutton", { name: "Quantity" }).fill("25");
  await desk.press("enter");
  await expect(desk.row(1)).toContainText(money(priceFor(ITEM, 25).offered * 25));
  await desk.approve();
  expect(page.url()).toBe(quote);
  await expect(desk.sheet).toContainText("Revision 2");
});

test("starting over keeps the quote that is out there, and can be undone", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}`));
  await desk.approve();
  const quote = page.url();
  const number = /Q-\d+/.exec(quote)![0];
  await page.goBack();
  await page.getByRole("button", { name: "Revise" }).click();
  await desk.press("j");
  await desk.press("e");
  await page.getByRole("spinbutton", { name: "Quantity" }).fill("25");
  await desk.press("enter");
  await expect(desk.row(1)).toContainText("25");

  await page.getByRole("button", { name: "More for this order" }).click();
  await page.getByRole("menuitem", { name: startsWith("Start over") }).click();
  await desk.toast("Started over").getByRole("button", { name: "Undo" }).click();
  await desk.reviewed();
  await expect(desk.row(1)).toContainText("25");

  await desk.command("Start over");
  await expect(desk.toast(`Quote ${number} stays on file`)).toBeVisible();
  await desk.reviewed();
  await expect(desk.row(1)).toContainText(money(priceFor(ITEM, 10).offered * 10));
  await desk.go("/quotes");
  await expect(desk.main).toContainText(number);

  await desk.paste(emailFrom(ACCOUNT, `3 ${ITEM.mpn}`));
  await desk.approve();
  expect(page.url()).not.toBe(quote);
});
