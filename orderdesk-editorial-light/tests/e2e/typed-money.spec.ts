import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceUnderFloor } from "./support/world";

/** Prices and counts as people type them, followed all the way to the paper and the file. */

const [ITEM] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 10);

async function edit(desk: Desk, position: number, field: string, typed: string) {
  await desk.row(position).click();
  await desk.press("e");
  const editor = desk.page.getByRole("group", { name: startsWith("Edit line") });
  const box = editor.getByRole("spinbutton", { name: field });
  await box.fill(typed);
  await box.press("Tab");
  return { box, save: () => editor.getByRole("button", { name: startsWith("Save") }).click() };
}

test("a price per foot keeps its three decimals on the order, the quote and the ERP file", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, "2000 ft #2 THHN black at $2,345/M\n4 " + PLENTY[0].mpn));
  await expect(desk.row(1)).toContainText("$2.345");
  await expect(desk.row(1)).toContainText("$4,690.00");
  await desk.approve();
  await expect(desk.sheet).toContainText("2.345");
  await expect(desk.sheet).toContainText("4,690.00");

  const file = async () => {
    await page.getByRole("button", { name: startsWith("ERP file") }).first().click();
    return desk.save(() => page.getByRole("menuitemradio", { name: startsWith("Generic") }).click());
  };
  const first = await file();
  expect(first.text).toContain(",2000,FT,2.345,4690.00");
  await expect(desk.toast("Already written")).toHaveCount(0);
  await file();
  await expect(desk.toast(/Already written on Jan 12, 10:3\d AM\. This one replaces it\./)).toBeVisible();
});

test("what is typed too finely is rounded where everybody sees it", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${PLENTY[0].mpn}\n4 ${PLENTY[1].mpn}`));
  const count = await edit(desk, 1, "Quantity", "2.5");
  await expect(count.box).toHaveValue("3");
  await count.save();
  await expect(desk.row(1).getByRole("button", { name: /^Quantity 3 on line 1/ })).toBeVisible();

  const price = await edit(desk, 2, "Unit price", "916.44494");
  await expect(price.box).toHaveValue("916.4449");
  await price.save();
  await expect(desk.row(2)).toContainText("$916.4449");
  await expect(desk.row(2)).toContainText("$3,665.78");
});

test("a yes for 10 does not carry 1,000", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.switchTo("Dale Brandt");
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn} @ ${ASKED.toFixed(2)}`));
  await desk.row(1).getByRole("button", { name: "Approve this price on line 1" }).click();
  await desk.dialog(/line 1/).getByRole("radio").first().check();
  await desk.dialog(/line 1/).getByRole("button", { name: startsWith("Approve") }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));

  const more = await edit(desk, 1, "Quantity", "1000");
  await more.save();
  await expect(desk.row(1)).toContainText(`Dale Brandt allowed ${money(ASKED)} for 10. This is 1,000.`);
  await expect(desk.nextStep).not.toHaveText(startsWith("Approve order"));
  await page.screenshot({ path: test.info().outputPath("outgrown.png") });
});
