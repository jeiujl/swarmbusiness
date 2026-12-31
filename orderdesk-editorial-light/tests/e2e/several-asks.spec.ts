import { money } from "@/lib/format";
import { ASK_REASONS } from "@/lib/labels";
import { expect, startsWith, test } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor } from "./support/world";

/** Several prices under the floor on one order go to the manager together. */

const LINES = PLENTY.slice(0, 3).map((sku) => ({ sku, price: priceUnderFloor(sku, 10) }));
const HARD_BUYER = emailFrom(ACCOUNT, LINES.map(({ sku, price }) => `10 ${sku.mpn} @ ${price.toFixed(2)}`).join("\n"));

test("one reason and one note go with all of them", async ({ desk, page }) => {
  await desk.paste(HARD_BUYER);
  await desk.row(2).getByRole("button", { name: startsWith("Ask for approval") }).click();
  const dialog = desk.dialog("Ask for a price on line 2");
  const rest = dialog.getByRole("checkbox", { name: "Ask for the 2 other prices as well" });
  await expect(rest).not.toBeChecked();
  const table = dialog.getByRole("table");
  for (const n of [1, 3]) {
    const { sku, price } = LINES[n - 1];
    const row = table.getByRole("row").filter({ hasText: `Line ${n}` });
    await expect(row).toContainText(money(price));
    await expect(row).toContainText(`floor ${money(priceFor(sku, 10).floorPrice)}`);
  }
  await expect(dialog.getByRole("button", { name: "Ask Dale Brandt" })).toBeVisible();
  await rest.check();

  const send = dialog.getByRole("button", { name: "Send 3 asks" });
  await send.click();
  await expect(dialog.getByRole("alert")).toHaveText("Choose a reason, so Dale can decide.");
  await expect(dialog.getByRole("radio").first()).toBeFocused();
  await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("three-asks.png") });

  await dialog.getByRole("radio", { name: ASK_REASONS[1] }).check();
  await dialog.getByRole("textbox", { name: "Anything to add" }).fill("All or nothing");
  await send.click();
  await expect(dialog).toBeHidden();
  await expect(desk.nextStep).toHaveText(startsWith("Waiting on a manager"));
  await expect(desk.main).toContainText("Dale Brandt has the prices on lines 1, 2 and 3");

  await desk.press("g a");
  await expect(desk.main.getByText(`${ASK_REASONS[1]}. All or nothing`)).toHaveCount(3);
});

test("beside fixes that are still open, the bar says who has which line", async ({ desk }) => {
  await desk.paste(HARD_BUYER);
  await desk.row(3).getByRole("button", { name: startsWith("Ask for approval") }).click();
  const dialog = desk.dialog("Ask for a price on line 3");
  await dialog.getByRole("radio", { name: ASK_REASONS[0] }).check();
  await dialog.getByRole("button", { name: "Ask Dale Brandt" }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Accept 2 fixes"));
  await expect(desk.main).toContainText("Dale Brandt has the price on line 3");
});
