import { CATALOG } from "@/data/catalog";
import { money } from "@/lib/format";
import { expect, test, type Desk } from "./support/app";
import { item, SHORT, SUBSTITUTE } from "./support/world";

/** 750 items that anyone at the counter has to be able to find, however they were asked for. */

async function search(desk: Desk, words: string) {
  await desk.go("/catalog");
  await desk.press("/");
  await desk.page.keyboard.type(words);
}

for (const [how, words, id] of [
  ["a part number with a dash too many", "qo-120", "SQD-QO120"],
  ["another maker's number", "FLNR030", "BUS-FRN-R-30"],
  ["counter slang", "1900 box", "RAC-192"],
  ["a description", "20a gfci white", "LEV-GFNT2-W"],
]) {
  test(`${how} finds the item: ${words}`, async ({ desk }) => {
    await search(desk, words);
    await expect(desk.main).toContainText(item(id).mpn);
    await expect(desk.main).toContainText(item(id).description);
  });
}

test("a search that finds nothing says so and offers a way out", async ({ desk, page }) => {
  await search(desk, "flux capacitor 88mph");
  await expect(desk.main).toContainText(/no items|nothing/i);
  await page.getByRole("button", { name: /clear/i }).first().click();
  await expect(desk.main).toContainText(new RegExp(`\\b${CATALOG.length}\\b`));
});

test("an item opens in a drawer with an address of its own", async ({ desk, page }) => {
  await desk.go(`/catalog?item=${SHORT.id}`);
  const drawer = desk.dialog(new RegExp(SHORT.mpn));
  await expect(drawer).toContainText(SHORT.description);
  await expect(drawer).toContainText(SUBSTITUTE.mpn);
  await desk.press("esc");
  await expect(drawer).toBeHidden();
  await expect(page).not.toHaveURL(/item=/);
});

test("a price file is mapped, checked and applied, and the desk uses the new cost", async ({ desk, page }) => {
  const sku = item("SQD-QO120");
  const cost = Math.round(sku.cost * 1.4 * 100) / 100;
  await desk.go("/catalog");
  await page.getByRole("button", { name: "Import a price file" }).or(page.getByRole("link", { name: "Import a price file" })).click();
  await expect(page).toHaveURL("/catalog/import");

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /choose a file/i }).click();
  await (await chooser).setFiles({
    name: "update.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`Item number;New cost\n${sku.id};${cost.toFixed(2)}\nNOT-A-PART;12,00\n`),
  });

  await page.getByRole("button", { name: /check|continue|next/i }).last().click();
  await expect(desk.main).toContainText(sku.mpn);
  await expect(desk.main).toContainText("NOT-A-PART");
  await page.getByRole("button", { name: /^(Apply|Use|Update)/ }).last().click();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^Catalog/ }).click();
  await desk.press("/");
  await page.keyboard.type(sku.mpn);
  await page.keyboard.press("Escape");
  await expect(desk.main).toContainText(money(cost));
});
