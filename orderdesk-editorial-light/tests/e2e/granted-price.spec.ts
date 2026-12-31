import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, PLENTY, emailFrom, priceFor, priceUnderFloor } from "./support/world";
import { money, unitMoney } from "@/lib/format";

/**
 * What a manager granted is settled, and what a price does to the margin is
 * measured from where the order stood, because that is the figure on the screen.
 */

const [FIRST, SECOND] = PLENTY;
const under = (item: typeof FIRST) => priceUnderFloor(item, 10);

/** The margin beside the total of the order: "18.6% margin". */
const marginOf = async (desk: Desk) =>
  /[\d.]+%/.exec(await desk.main.getByRole("region", { name: "Total and approval" }).innerText())![0];

test("a price the manager granted is not asked for again with the next one", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${FIRST.mpn} @ ${money(under(FIRST))}\n10 ${SECOND.mpn} @ ${money(under(SECOND))}`));
  await desk.switchTo("Dale Brandt");
  await desk.row(1).getByRole("button", { name: "Approve this price on line 1" }).click();
  const first = desk.dialog("Approve a price on line 1");
  await expect(first.getByRole("checkbox"), "line 2 is open as well").toBeVisible();
  await first.getByRole("radio").first().check();
  await first.getByRole("button", { name: "Approve this price" }).click();
  await expect(desk.row(1)).toContainText(unitMoney(under(FIRST)));

  await page.waitForTimeout(450);
  await desk.row(2).getByRole("button", { name: "Approve this price on line 2" }).click();
  const second = desk.dialog("Approve a price on line 2");
  await expect(second.getByRole("checkbox"), "nothing else is open").toHaveCount(0);
  await second.getByRole("radio").first().check();
  await second.getByRole("button", { name: "Approve this price" }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("what the margin was is what the order showed before", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${FIRST.mpn}\n10 ${SECOND.mpn}`));
  const stood = await marginOf(desk);
  await desk.row(1).focus();
  await page.keyboard.press("e");
  const price = desk.row(1).getByRole("textbox", { name: /price/i }).or(desk.row(1).getByRole("spinbutton", { name: /price/i })).first();
  await price.fill(String(under(FIRST)));
  await page.keyboard.press("Enter");
  const dialog = desk.dialog("Ask for a price on line 1");
  await expect(dialog.locator("del").nth(1)).toHaveText(`Was ${stood}`);
  await dialog.getByRole("radio").first().check();
  await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
  await expect.poll(() => marginOf(desk)).not.toBe(stood);
  const now = await marginOf(desk);

  await desk.go("/approvals");
  const ask = page.locator("[data-ask]").filter({ hasText: FIRST.mpn }).first();
  await expect(ask.locator("del").nth(1)).toHaveText(`Was ${stood}`);
  await expect(ask.locator("ins").nth(1)).toHaveText(`, now ${now}`);
  expect(priceFor(FIRST, 10).status, "the line cleared its floor").not.toBe("below-floor");
});
