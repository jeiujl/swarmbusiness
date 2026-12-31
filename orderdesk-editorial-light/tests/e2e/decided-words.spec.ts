import { money } from "@/lib/format";
import { ASK_REASONS } from "@/lib/labels";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, PLENTY, emailFrom, priceUnderFloor } from "./support/world";

/**
 * A price file can bring an item that turns a row of an open request into a
 * line. Every line after it gets another number then, and what was decided has
 * to stay with the words it was decided on.
 */

const [FIRST, SECOND, THIRD] = PLENTY;
const NEW_ITEM = "ZORBLATT";
const REQUEST = emailFrom(ACCOUNT, `Need these for Friday:\n\n${NEW_ITEM}\n6 ${FIRST.mpn}\n4 ${SECOND.mpn}\n12 ${THIRD.mpn}`);
const FILE = `Maker,Part number,Description,Category,Unit,Cost\r\nZorb,${NEW_ITEM},ZORBLATT MOUNTING KIT,MRO & supplies,EA,210.00\r\n`;
/** Two clicks on one spot this close together count as one. */
const HUMAN_PACE = 450;

const on = (desk: Desk, mpn: string) => desk.rows.filter({ hasText: mpn });

async function setQuantity(desk: Desk, mpn: string, to: number) {
  await on(desk, mpn).getByRole("button", { name: startsWith("Quantity") }).click();
  const field = desk.page.getByRole("spinbutton", { name: "Quantity" });
  await field.fill(String(to));
  await field.press("Enter");
  await expect(on(desk, mpn).getByRole("button", { name: startsWith("Quantity") })).toContainText(String(to));
}

async function importNewItem(desk: Desk) {
  const { page } = desk;
  await desk.press("g c");
  await page.getByRole("link", { name: "Import a price file" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a file" }).click();
  await (await chooser).setFiles({ name: "new.csv", mimeType: "text/csv", buffer: Buffer.from(FILE) });
  await page.getByRole("button", { name: startsWith("Check 1 row") }).click();
  await page.waitForTimeout(HUMAN_PACE);
  await page.getByRole("button", { name: startsWith("Add 1 item") }).click();
  await expect(desk.main.getByRole("heading", { name: "1 item added" })).toBeVisible();
  await desk.press("g w");
}

test("what was decided stays on its words when the catalog gets an item that adds a line", async ({ desk, page }) => {
  await desk.paste(REQUEST);
  await expect(desk.rows).toHaveCount(3);
  await setQuantity(desk, THIRD.mpn, 24);
  await setQuantity(desk, FIRST.mpn, 9);

  await importNewItem(desk);
  await expect(desk.rows).toHaveCount(4);
  await expect(desk.row(1)).toContainText(NEW_ITEM);
  await expect(desk.row(2)).toContainText(FIRST.mpn);
  await expect(on(desk, FIRST.mpn)).toContainText("Quantity changed from 6 to 9.");
  await expect(on(desk, SECOND.mpn), "nobody touched this one").not.toContainText("Quantity changed");
  await expect(on(desk, THIRD.mpn)).toContainText("Quantity changed from 12 to 24.");

  await test.step("and after a reload", async () => {
    await page.reload();
    await desk.ready();
    await page.getByRole("region", { name: "Read earlier in this browser" }).getByRole("button").first().click();
    await expect(on(desk, THIRD.mpn)).toContainText("Quantity changed from 12 to 24.");
    await expect(on(desk, SECOND.mpn)).not.toContainText("Quantity changed");
  });
});

test("a price a manager was asked for stays with its line, on the order and on the manager's list", async ({ desk }) => {
  const under = priceUnderFloor(FIRST, 10);
  await desk.paste(emailFrom(ACCOUNT, `Need these for Friday:\n\n${NEW_ITEM}\n10 ${FIRST.mpn} @ ${under.toFixed(2)}\n4 ${SECOND.mpn}`));
  await desk.row(1).getByRole("button", { name: startsWith("Ask for approval") }).click();
  const dialog = desk.dialog("Ask for a price on line 1");
  await dialog.getByRole("radio", { name: ASK_REASONS[0] }).check();
  await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
  await expect(dialog).toBeHidden();

  await importNewItem(desk);
  await expect(desk.row(2)).toContainText(FIRST.mpn);
  await expect(desk.row(2)).toContainText(`You asked a manager to allow ${money(under)}`);
  await expect(desk.row(1)).not.toContainText("You asked a manager");
  await desk.press("g a");
  const ask = desk.main.getByRole("listitem").filter({ hasText: ASK_REASONS[0] });
  await expect(ask).toContainText(FIRST.mpn);
  await expect(ask).toContainText(money(under));
  await expect(ask).not.toContainText(NEW_ITEM);
});

test("a line that means another item now asks to be looked at, and one press will not approve it", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `6 ${FIRST.mpn}\n12 ${NEW_ITEM}`));
  await expect(desk.row(2)).toContainText("Nothing in the catalog fits this.");
  await desk.row(2).getByRole("button", { name: startsWith("We don't carry it") }).click();
  await expect(desk.row(2)).toContainText("We do not carry this. The quote says so.");
  await expect(desk.nextStep).toHaveText(startsWith("Approve without line 2"));

  await importNewItem(desk);
  await expect(desk.row(2)).toContainText("ZORBLATT MOUNTING KIT");
  await expect(desk.row(2), "we do by now").not.toContainText("We do not carry this");
  await expect(desk.main.getByRole("status")).toContainText(["The catalog changed since you decided on line 2. Look at it again."]);
  await expect(desk.nextStep).toHaveText(startsWith("Check line 2"));
  await page.screenshot({ path: test.info().outputPath("look-again.png") });
});
