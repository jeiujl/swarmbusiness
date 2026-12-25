import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor, SHORT, SUBSTITUTE } from "./support/world";

/** Every answer a person can give on a line, and what it does to the order and to the quote. */

const [ITEM, OTHER] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 10);
const HELD = priceFor(ITEM, 10, ACCOUNT, ASKED).recommended;

const pushyBuyer = emailFrom(ACCOUNT, `10 ${ITEM.mpn} @ ${ASKED.toFixed(2)}\n5 ${OTHER.mpn}`);

/** A button inside one order line, or in the open question under it. */
const onLine = (desk: Desk, position: number, name: string) =>
  desk.row(position).getByRole("button", { name: startsWith(name) }).first();

test("a short item is swapped for its substitute, and the quote says what it replaces", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${SHORT.mpn}`));
  await onLine(desk, 1, "Use the substitute").click();
  await expect(desk.row(1)).toContainText(SUBSTITUTE.mpn);
  await expect(desk.nextStep).toHaveText("Approve order");
  await desk.approve();
  await expect(desk.main).toContainText(SUBSTITUTE.mpn);
  await expect(desk.main).toContainText(SHORT.mpn);
});

test("a price under the floor is held at the floor", async ({ desk }) => {
  await desk.paste(pushyBuyer);
  await onLine(desk, 1, `Hold at ${money(HELD)}`).click();
  await expect(desk.row(1)).toContainText(money(HELD * 10));
  await expect(desk.nextStep).toHaveText("Approve order");
  await desk.approve();
  await expect(desk.main).toContainText(money(HELD * 10));
});

test("a rep asks for a price under the floor, a manager allows it, and the quote carries it", async ({ desk, page }) => {
  await desk.paste(pushyBuyer);

  await test.step("Renee asks", async () => {
    await onLine(desk, 1, "Ask for approval").click();
    const dialog = desk.dialog(/approval/i);
    await dialog.getByRole("textbox", { name: /reason|why/i }).fill("Matching the bid they showed us");
    await dialog.getByRole("button", { name: startsWith("Ask") }).click();
    await expect(dialog).toBeHidden();
    await expect(desk.nextStep).toHaveText(startsWith("Waiting on a manager"));
  });

  await test.step("Dale says yes", async () => {
    await desk.switchTo("Dale Brandt");
    await desk.press("g a");
    await expect(page).toHaveURL("/approvals");
    await expect(desk.main).toContainText("Matching the bid they showed us");
    await page.getByRole("button", { name: `Approve ${money(ASKED)}` }).first().click();
  });

  await test.step("Renee sends it out at that price", async () => {
    await desk.switchTo("Renee Kowalczyk");
    await desk.press("g w");
    await expect(desk.row(1)).toContainText(money(ASKED * 10));
    await desk.approve();
    await expect(desk.main).toContainText(money(ASKED * 10));
  });
});

test("a manager who asks for a price has already allowed it", async ({ desk }) => {
  await desk.paste(pushyBuyer);
  await desk.switchTo("Dale Brandt");
  await onLine(desk, 1, "Approve this price").click();
  const dialog = desk.dialog(/price|approv/i);
  await dialog.getByRole("textbox", { name: /reason|why/i }).fill("Good customer, one time");
  await dialog.getByRole("button", { name: startsWith("Approve") }).click();
  await expect(desk.row(1)).toContainText(money(ASKED * 10));
  await expect(desk.nextStep).toHaveText("Approve order");
});

test("an unclear line offers candidates, and a number key picks one", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, "need 6 of the 20 amp single pole breakers"));
  await desk.press("j");
  const candidates = desk.row(1).getByRole("button", { name: /\b(QO120|HOM120|BR120|CH120|Q120|THQL1120)\b/ });
  await expect(candidates.nth(1)).toBeVisible();
  await desk.press("2");
  await expect(desk.nextStep).toHaveText("Approve order");
});

test("a part we do not carry is priced from a vendor's answer and quoted as a special order", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `3 ${ITEM.mpn}\n2 Zorbex ZX-9917 flow sensor`));
  await onLine(desk, 2, "Find a source").click();
  const dialog = desk.dialog(/source/i);
  await dialog.getByRole("button", { name: /answer|next|continue/i }).first().click();
  await dialog.getByRole("textbox", { name: /part number/i }).fill("ZX-9917");
  await dialog.getByRole("textbox", { name: /maker|brand/i }).fill("Zorbex");
  await dialog.getByRole("textbox", { name: /description/i }).fill("FLOW SENSOR 1IN 24VDC");
  await dialog.getByRole("textbox", { name: /vendor/i }).fill("Quad Cities Controls");
  await dialog.getByRole("spinbutton", { name: /cost/i }).or(dialog.getByRole("textbox", { name: /cost/i })).fill("64.00");
  await dialog.getByRole("button", { name: startsWith("Add") }).click();
  await expect(desk.row(2)).toContainText("ZX-9917");
  await desk.approve();
  await expect(desk.main).toContainText("FLOW SENSOR 1IN 24VDC");
  await expect(desk.page.locator('[data-quote-sheet]')).not.toContainText("Quad Cities Controls");
});

test("a line left off is not charged, and the quote lists it honestly", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}\n5 ${OTHER.mpn}`));
  await desk.row(2).hover();
  await onLine(desk, 2, "Leave off line 2").click();
  await desk.approve();
  await expect(desk.main).toContainText(money(priceFor(ITEM, 10).offered * 10));
  await expect(desk.main).toContainText(/not quoted/i);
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
  await page.getByRole("button", { name: "Revise" }).click();
  await desk.reviewed();
  await desk.press("j");
  await desk.press("e");
  const quantity = page.getByRole("spinbutton", { name: /quantity/i });
  await quantity.fill("25");
  await desk.press("enter");
  await expect(desk.row(1)).toContainText("25");
  await desk.approve();
  expect(page.url()).toBe(quote);
  await expect(desk.main).toContainText(/revision 2/i);
});
