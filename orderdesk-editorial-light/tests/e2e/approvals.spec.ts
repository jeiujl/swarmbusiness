import { RFQS } from "@/data/rfqs";
import { money } from "@/lib/format";
import { ASK_REASONS } from "@/lib/labels";
import { roundCents } from "@/lib/pricing";
import { expect, startsWith, test, type Desk, type Locator } from "./support/app";
import { ACCOUNT, emailFrom, item, PLENTY, priceFor, priceUnderFloor } from "./support/world";

/** Prices under the floor: what a manager sees, and what each answer does. */

/** The ones that wait when the demo opens. */
const WAITING = RFQS.flatMap((rfq) =>
  (rfq.asks ?? [])
    .filter((ask) => !ask.answer)
    .map((ask) => ({ ask, line: rfq.expected.lines.find((line) => line.text === ask.text)! })),
);

const [ITEM] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 10);
const { floorPrice: FLOOR } = priceFor(ITEM, 10);
const REASON = ASK_REASONS[1];

const waiting = (desk: Desk) => desk.main.getByRole("list", { name: "Waiting for an answer" }).locator(":scope > li");
/** The one Renee just asked for. */
const ours = (desk: Desk) => waiting(desk).filter({ hasText: `to sell ${ITEM.mpn} at ${money(ASKED)}` });

/** Renee types the price a customer named on the phone, and asks for it. */
async function ask(desk: Desk) {
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn}`));
  await desk.row(1).getByRole("button", { name: startsWith("Unit price") }).click();
  await desk.page.getByRole("spinbutton", { name: "Unit price" }).fill(ASKED.toFixed(2));
  await desk.row(1).getByRole("button", { name: "Ask for approval" }).click();
  const dialog = desk.dialog("Ask for a price on line 1");
  await dialog.getByRole("radio", { name: REASON }).check();
  await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
  await desk.press("g a");
  await expect(ours(desk)).toContainText(REASON);
}

/** A pasted request has no address of its own, so the way there can be a link or a button. */
const clickable = (within: Locator, name: string | RegExp) =>
  within.getByRole("link", { name, exact: true }).or(within.getByRole("button", { name, exact: true }));

const backToTheOrder = (desk: Desk) => desk.press("g w");

test("a rep sees what waits but cannot answer it, and may take the manager's chair in this demo", async ({ desk, page }) => {
  await ask(desk);
  for (const { ask, line } of WAITING) {
    await expect(desk.main).toContainText(ask.reason);
    await expect(desk.main).toContainText(item(line.skuId!).mpn);
  }
  await expect(waiting(desk)).toHaveCount(WAITING.length + 1);
  await expect(desk.main.getByRole("button", { name: startsWith("Approve") })).toHaveCount(0);
  await desk.press("y");
  await expect(waiting(desk)).toHaveCount(WAITING.length + 1);

  await page.getByRole("button", { name: "Switch to Dale Brandt" }).click();
  await expect(desk.main.getByRole("button", { name: startsWith("Approve $") })).toHaveCount(WAITING.length + 1);
});

test("an approval lets the order go out at that price, and can be undone", async ({ desk }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await ours(desk).getByRole("button", { name: startsWith(`Approve ${money(ASKED)}`) }).click();
  await expect(ours(desk)).toHaveCount(0);
  await desk.toast(`Approved ${money(ASKED)}`).getByRole("button", { name: "Undo" }).click();
  await expect(ours(desk)).toHaveCount(1);
  await ours(desk).getByRole("button", { name: startsWith("Approve $") }).click();

  await desk.switchTo("Renee Kowalczyk");
  await backToTheOrder(desk);
  await desk.approve();
  await expect(desk.sheet).toContainText((ASKED * 10).toFixed(2));
});

test("the way from an ask to its order works for a request somebody pasted, waiting or answered", async ({ desk, page }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await clickable(ours(desk), "Open the order").click();
  await expect(desk.row(1)).toContainText(ITEM.mpn);

  await desk.press("g a");
  await ours(desk).getByRole("button", { name: startsWith("Approve $") }).click();
  await desk.tab("State", "Answered").click();
  const mine = page.getByRole("table", { name: "Answered asks" }).getByRole("row").filter({ hasText: ITEM.mpn }).first();
  await clickable(mine, ACCOUNT.name).click();
  await expect(desk.row(1)).toContainText(ITEM.mpn);
});

test("a manager can meet them halfway, and sees what each price gives up", async ({ desk }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await ours(desk).getByRole("button", { name: startsWith("Another price") }).click();
  const panel = desk.dialog("Approve another price");
  const price = roundCents((ASKED + FLOOR) / 2);
  await expect(panel.getByRole("spinbutton", { name: "Approve at" })).toHaveValue(price.toFixed(2));
  await expect(panel).toContainText(money((FLOOR - price) * 10));
  await panel.getByRole("button", { name: `Approve ${money(price)}` }).click();

  await desk.switchTo("Renee Kowalczyk");
  await backToTheOrder(desk);
  await expect(desk.row(1)).toContainText(money(price * 10));
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("a no comes with a note and a price to sell at, and the rep reads both on the line", async ({ desk }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await ours(desk).getByRole("button", { name: startsWith("Decline") }).click();
  const dialog = desk.dialog(`Decline ${money(ASKED)} for ${ITEM.mpn}`);
  await dialog.getByRole("textbox", { name: "Note to Renee" }).fill("They got this in March, not again");
  await dialog.getByRole("radio", { name: startsWith("Leave it to Renee") }).check();
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(ours(desk)).toHaveCount(0);

  await desk.switchTo("Renee Kowalczyk");
  await backToTheOrder(desk);
  await expect(desk.row(1)).toContainText("They got this in March, not again");
  await desk.row(1).getByRole("button", { name: startsWith("Hold at") }).first().click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("a no with a price to sell at reaches the rep as well: who said it, why, and what it is held at", async ({ desk, page }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await ours(desk).getByRole("button", { name: startsWith("Decline") }).click();
  const dialog = desk.dialog(`Decline ${money(ASKED)} for ${ITEM.mpn}`);
  await dialog.getByRole("textbox", { name: "Note to Renee" }).fill("Not this quarter, stay at the floor");
  await dialog.getByRole("button", { name: "Decline" }).click();

  await desk.switchTo("Renee Kowalczyk");
  await backToTheOrder(desk);
  await expect(desk.row(1)).toContainText(`Dale Brandt declined ${money(ASKED)}: Not this quarter, stay at the floor. Held at ${money(FLOOR)}.`);
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await desk.press("g a");
  await desk.tab("State", "Answered").click();
  await expect(page.getByRole("table", { name: "Answered asks" }).getByRole("row").filter({ hasText: ITEM.mpn }).filter({ hasText: "Declined" })).not.toHaveCount(0);
});

test("the queue is worked from the keyboard", async ({ desk }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await clickable(ours(desk), startsWith("Renee Kowalczyk asks")).focus();
  await desk.press("d");
  await expect(desk.dialog(startsWith("Decline"))).toBeVisible();
  await desk.press("esc");
  await desk.press("p");
  await expect(desk.dialog("Approve another price")).toBeVisible();
  await desk.press("esc");
  await desk.press("y");
  await expect(ours(desk)).toHaveCount(0);
  await expect(waiting(desk)).toHaveCount(WAITING.length);
});

test("answers stay on file, are filtered, and a wrong one is asked again", async ({ desk, page }) => {
  await ask(desk);
  await desk.switchTo("Dale Brandt");
  await ours(desk).getByRole("button", { name: startsWith("Approve $") }).click();
  await desk.tab("State", "Answered").click();
  await expect(page).toHaveURL(/state=answered/);

  const answered = page.getByRole("table", { name: "Answered asks" }).getByRole("row");
  const mine = answered.filter({ hasText: REASON }).filter({ hasText: ITEM.mpn });
  await expect(mine).toContainText("Dale Brandt");
  await desk.filter("Answer", "Approved as asked");
  await expect(mine).toHaveCount(1);
  await page.reload();
  await desk.ready();
  await expect(mine, "The filter is in the address").toHaveCount(1);

  await mine.getByRole("button", { name: startsWith("More about") }).click();
  await page.getByRole("menuitem", { name: "Answer it again" }).click();
  await expect(mine).toHaveCount(0);
  await desk.tab("State", "Waiting").click();
  await expect(ours(desk)).toHaveCount(1);
});

test("the ask sent last stands first, and a price typed for it is still there when the field is opened again", async ({ desk, page }) => {
  await ask(desk);
  await expect(waiting(desk).first()).toContainText(`You ask to sell ${ITEM.mpn}`);
  await desk.switchTo("Dale Brandt");

  const other = waiting(desk).first().getByRole("button", { name: startsWith("Another price") });
  const field = page.getByRole("spinbutton", { name: "Approve at" });
  const typed = (Math.round((ASKED + FLOOR) * 50) + 1) / 100;
  await other.click();
  await field.fill(String(typed));
  await page.keyboard.press("Escape");
  await expect(other).toContainText(`Another price, ${money(typed)}`);
  await expect(waiting(desk)).toHaveCount(WAITING.length + 1);

  await page.waitForTimeout(450);
  await other.click();
  await expect(field).toHaveValue(typed.toFixed(2));
  await field.fill("about 8");
  await page.keyboard.press("Escape");
  await expect(desk.toast("“about 8” is not a price")).toBeVisible();
  await expect(waiting(desk)).toHaveCount(WAITING.length + 1);
});
