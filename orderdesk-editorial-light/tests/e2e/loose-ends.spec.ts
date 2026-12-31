import { money } from "@/lib/format";
import { byUnit } from "@/lib/units-sold";
import { expect, startsWith, test, type Desk, type Page } from "./support/app";
import { ACCOUNT, emailFrom, item, PLENTY, priceFor, priceUnderFloor } from "./support/world";

/** Work that is put down in the middle and picked up again, and what is said about it. */

const [ITEM] = PLENTY;
const ONE_LINE = emailFrom(ACCOUNT, `10 ${ITEM.mpn}`);
const UNDER = priceUnderFloor(ITEM, 10);

const price = (desk: Desk) => desk.page.getByRole("group", { name: "Edit line 1" }).getByRole("spinbutton", { name: "Unit price" });

/** Opens line 1 and types a price over the one it has. */
async function typePrice(desk: Desk, text: string) {
  await desk.row(1).getByRole("button", { name: startsWith("Unit price") }).click();
  await price(desk).fill(text);
}

/** Goes to another program for a while and comes back. */
async function away(page: Page, ms: number) {
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(ms);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

test.describe("a price that cannot be saved when the order is left", () => {
  for (const [how, text] of [["under the floor", UNDER.toFixed(2)], ["not a number", "abc"]] as const) {
    test(`is said once, with the way back: ${how}`, async ({ desk, page }) => {
      await desk.paste(ONE_LINE);
      await typePrice(desk, text);
      await desk.page.getByRole("link", { name: startsWith("Inbox") }).first().click();
      await expect(page).toHaveURL(/inbox/);
      const note = desk.toast("The price on line 1 was not saved");
      await expect(note).toHaveCount(1);
      await expect(note).toContainText(`The line still has ${money(priceFor(ITEM, 10).recommended)}.`);
      await note.getByRole("button", { name: "Back to line 1" }).click();
      await expect(price(desk)).toBeFocused();
      await expect(note).toBeHidden();
    });
  }

  test("nothing is said about one that was taken back or never typed", async ({ desk, page }) => {
    await desk.paste(ONE_LINE);
    await typePrice(desk, UNDER.toFixed(2));
    await page.keyboard.press("Escape");
    await desk.row(1).getByRole("button", { name: startsWith("Unit price") }).click();
    await desk.page.getByRole("link", { name: startsWith("Inbox") }).first().click();
    await expect(page).toHaveURL(/inbox/);
    await expect(desk.toast("was not saved")).toHaveCount(0);
  });
});

test("a second figure counts after the browser kept the page and brought it back", async ({ desk, page }) => {
  await desk.paste(ONE_LINE);
  await typePrice(desk, "40");
  await page.evaluate(() => {
    for (const type of ["pagehide", "pageshow"]) window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
  });
  await price(desk).fill("60");
  await desk.nextStep.click();
  await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeVisible();
  await expect(desk.row(1)).toContainText("$600.00");
});

test("the second click of a double click does not take the keyboard away either", async ({ desk, page }) => {
  await desk.paste(ONE_LINE);
  const { x, y, width, height } = (await desk.nextStep.boundingBox())!;
  for (let click = 0; click < 2; click++) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(120);
  }
  await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeFocused();
});

test("corrections to a text survive a reload and the way back, until they are read or thrown away", async ({ desk, page }) => {
  await desk.go("/rfq/RFQ-2041");
  await desk.reviewed();
  const edit = page.getByRole("button", { name: "Edit text" });
  const dialog = desk.dialog("Edit the text");
  const field = dialog.getByRole("textbox", { name: "Text of the request" });
  await edit.click();
  await field.press("Control+End");
  await field.pressSequentially("\n3 ea QO230");

  await test.step("a reload", async () => {
    await page.reload();
    await desk.reviewed();
    await edit.click();
    await expect(field).toHaveValue(/3 ea QO230$/);
    await expect(dialog).toContainText("Your changes from before are still here.");
  });

  await test.step("back and forward in the browser", async () => {
    await page.goto("/inbox");
    await page.goBack();
    await desk.reviewed();
    await edit.click();
    await expect(field).toHaveValue(/3 ea QO230$/);
  });

  await test.step("thrown away", async () => {
    await page.keyboard.press("Escape");
    await dialog.getByRole("button", { name: "Throw them away" }).click();
    await edit.click();
    await expect(field).not.toHaveValue(/QO230$/);
    await expect(dialog).not.toContainText("Your changes from before");
  });

  const lines = await desk.rows.count();
  await test.step("read again, as the same order", async () => {
    await field.press("Control+End");
    await field.pressSequentially("\n3 ea QO230");
    await dialog.getByRole("button", { name: "Read it again" }).click();
    await expect(desk.rows).toHaveCount(lines + 1);
    await expect(desk.rows.last()).toContainText("QO230");
    await expect(page).toHaveURL(/RFQ-2041$/);
    await page.reload();
    await desk.reviewed();
    await expect(desk.rows).toHaveCount(lines + 1);
    await expect(desk.main).toContainText("RFQ-2041, edited");
  });

  await test.step("and back to what came in", async () => {
    await edit.click();
    await expect(field).toHaveValue(/3 ea QO230$/);
    await dialog.getByRole("button", { name: "Back to what came in" }).click();
    await expect(field).not.toHaveValue(/QO230$/);
    await dialog.getByRole("button", { name: "Read it again" }).click();
    await expect(desk.rows).toHaveCount(lines);
    await expect(desk.main).not.toContainText("RFQ-2041, edited");
  });
});

test.describe("a part bought in", () => {
  const UNKNOWN = emailFrom(ACCOUNT, "2 frobnicator valve ZZ-9000");

  async function answer(desk: Desk, part: string, maker: string, cost: string) {
    await desk.row(1).getByRole("button", { name: startsWith("Find a source") }).click();
    const dialog = desk.dialog("Find a source for line 1");
    await dialog.getByRole("button", { name: "Enter the answer" }).click();
    await dialog.getByRole("textbox", { name: "Part number" }).fill(part);
    await dialog.getByRole("textbox", { name: "Maker" }).fill(maker);
    await dialog.getByRole("textbox", { name: "Description" }).fill("Breaker");
    await dialog.getByRole("textbox", { name: "Vendor" }).fill("Midwest Supply");
    await dialog.getByRole("combobox", { name: "Category" }).selectOption({ index: 1 });
    await dialog.getByRole("spinbutton", { name: "Our cost" }).fill(cost);
    await dialog.getByRole("spinbutton", { name: "Lead time" }).fill("4");
    return dialog;
  }

  test("a slip on Escape does not drop the vendor's answer", async ({ desk, page }) => {
    await desk.paste(UNKNOWN);
    const dialog = await answer(desk, "ZZ-9000", "Frobco", "12");
    await page.keyboard.press("Escape");
    await expect(dialog.getByRole("alert")).toHaveText("Throw away what you wrote?");
    await expect(dialog.getByRole("button", { name: "Keep editing" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("textbox", { name: "Part number" })).toBeFocused();
    await expect(dialog.getByRole("textbox", { name: "Maker" })).toHaveValue("Frobco");
    await page.keyboard.press("Escape");
    await dialog.getByRole("button", { name: "Throw it away" }).click();
    await expect(dialog).toBeHidden();

    // Nothing written, nothing to ask.
    await desk.row(1).getByRole("button", { name: startsWith("Find a source") }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("a part we carry is priced on what our own file says, and the dialog tells", async ({ desk }) => {
    await desk.paste(UNKNOWN);
    const { brand, mpn } = item(ITEM.id);
    const dialog = await answer(desk, mpn, brand, "0.50");
    await expect(dialog).toContainText(`Our file has ${brand} ${mpn} at`);
    await expect(dialog).toContainText("The price rests on that.");
    await expect(dialog.getByRole("button", { name: "Add to the order" })).toBeEnabled();
  });

  test("by a unit our file cannot price, it is left to a manager", async ({ desk }) => {
    await desk.paste(UNKNOWN);
    const { brand, mpn, uom } = item(ITEM.id);
    const dialog = await answer(desk, mpn, brand, "0.50");
    await dialog.getByRole("combobox", { name: "Per" }).selectOption("LB");
    const why = `Our file has ${brand} ${mpn} ${byUnit(uom)}. Give what it costs ${byUnit(uom)}`;
    await expect(dialog).toContainText(`${why}. If this is another part, a manager can file it.`);
    await expect(dialog.getByRole("button", { name: "Add to the order" })).toBeDisabled();
    await dialog.getByRole("button", { name: "Close" }).click();
    await dialog.getByRole("button", { name: "Throw it away" }).click();

    await desk.switchTo("Dale Brandt");
    const his = await answer(desk, mpn, brand, "0.50");
    await his.getByRole("combobox", { name: "Per" }).selectOption("LB");
    await expect(his).toContainText(`${why}.`);
    await expect(his.getByRole("button", { name: "Add to the order" })).toBeEnabled();
  });
});

test.describe("the email after an approval", () => {
  test("is on the bar, and the desk asks once whether it went out", async ({ desk, page }) => {
    await desk.paste(ONE_LINE);
    await desk.nextStep.click();
    await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeVisible();
    await page.waitForTimeout(450);
    await page.getByRole("button", { name: "Email it" }).click();
    const dialog = desk.dialog(startsWith("Email quote"));
    await desk.save(() => dialog.getByRole("button", { name: "Save the draft" }).click());

    const question = desk.toast("Did it go out?");
    await away(page, 300);
    await expect(question).toHaveCount(0);

    await away(page, 2200);
    await expect(question).toBeVisible();
    await expect(desk.toast("Draft saved")).toHaveCount(0);
    await question.getByRole("button", { name: "Not yet" }).click();
    await expect(question).toHaveCount(0);
    await away(page, 2200);
    await expect(question).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Email it" })).toBeVisible();
  });

  test("a yes marks it as sent", async ({ desk, page }) => {
    await desk.paste(ONE_LINE);
    await desk.approve();
    await page.getByRole("button", { name: "Email it" }).click();
    await desk.save(() => page.getByRole("dialog").getByRole("button", { name: "Save the draft" }).click());
    await away(page, 2200);
    await desk.toast("Did it go out?").getByRole("button", { name: "Mark as sent" }).click();
    await expect(desk.main).toContainText("by Renee Kowalczyk");
  });

  test("answered with the keyboard, which then stays on the order", async ({ desk, page }) => {
    await desk.paste(ONE_LINE);
    await desk.nextStep.click();
    const heading = desk.main.getByRole("heading", { name: /is ready/ });
    await expect(heading).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Email it" })).toBeFocused();
    await page.keyboard.press("Enter");
    await desk.save(() => page.getByRole("dialog").getByRole("button", { name: "Save the draft" }).press("Enter"));
    await away(page, 2200);
    await desk.toast("Did it go out?").getByRole("button", { name: "Mark as sent" }).press("Enter");
    await expect(desk.main.getByRole("heading", { name: /was sent/ })).toBeFocused();
  });
});

test("the history of a quote tells a saved file from an order the ERP has, and a revision names the file before it", async ({ desk, page }) => {
  await desk.paste(ONE_LINE);
  await desk.approve();
  await page.getByRole("button", { name: startsWith("ERP file") }).first().click();
  await desk.save(() => page.getByRole("menuitemradio").first().click());
  await expect(desk.main).toContainText("ERP file saved");
  await expect(desk.main).not.toContainText("Written to the ERP");

  await page.getByRole("button", { name: "More to do with this quote" }).click();
  await page.getByRole("menuitem", { name: startsWith("Revise") }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve"));
  await page.waitForTimeout(450);
  await desk.approve();
  await expect(desk.main).toContainText("An ERP file of an earlier revision was saved on");
});

test("a shortage names the branches that have some", async ({ desk }) => {
  await desk.go("/rfq/RFQ-2037");
  await desk.reviewed();
  await expect(desk.row(2)).toContainText("8 in Rockford, 5 in Madison. Ready in Dubuque in 1 day, after the date they need it.");
});
