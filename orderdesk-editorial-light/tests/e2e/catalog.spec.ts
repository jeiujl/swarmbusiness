import { CATALOG } from "@/data/catalog";
import { money } from "@/lib/format";
import { roundCents } from "@/lib/pricing";
import { networkStock } from "@/lib/stock";
import type { Sku } from "@/lib/types";
import { expect, startsWith, test, type Desk } from "./support/app";
import { csvRows } from "./support/files";
import { ACCOUNT, emailFrom, item, PLENTY, priceFor, REEL, SHORT, SUBSTITUTE } from "./support/world";

/** 750 items that anyone at the counter has to be able to find, however they were asked for. */

const table = (desk: Desk) => desk.main.getByRole("table", { name: "Items" });
const names = (desk: Desk) => table(desk).getByRole("link");
const named = (desk: Desk, sku: Sku) => table(desk).getByRole("link", { name: sku.mpn, exact: true });
const shown = (desk: Desk, words: string) => expect(desk.main.getByRole("status")).toHaveText(words);

async function search(desk: Desk, words: string) {
  await desk.go("/catalog");
  await desk.press("/");
  await expect(desk.main.getByRole("searchbox")).toBeFocused();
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
    await expect(names(desk).first()).toHaveText(item(id).mpn);
    await expect(table(desk)).toContainText(item(id).description);
  });
}

test("a search that finds nothing says so and offers a way out", async ({ desk, page }) => {
  await search(desk, "flux capacitor 88mph");
  await expect(desk.main).toContainText("We do not carry “flux capacitor 88mph”");
  await page.getByRole("button", { name: "Show the whole catalog" }).click();
  await shown(desk, `${CATALOG.length} items`);
});

test("filters live in the address: they narrow, survive a reload, and Back returns to them", async ({ desk, page }) => {
  const maker = PLENTY[0].brand;
  const theirs = CATALOG.filter(({ brand }) => brand === maker);
  const out = theirs.filter((sku) => networkStock(sku) === 0);

  await desk.go("/catalog");
  await desk.main.getByRole("button", { name: startsWith("Maker") }).click();
  await desk.dialog("Maker").getByRole("checkbox", { name: startsWith(maker) }).check();
  await desk.press("esc");
  await shown(desk, `${theirs.length} of ${CATALOG.length} items`);
  await desk.filter("Stock", "Out at every branch");
  await shown(desk, `${out.length} of ${CATALOG.length} items`);
  await expect(page).toHaveURL(/maker=/);

  await page.reload();
  await desk.ready();
  await shown(desk, `${out.length} of ${CATALOG.length} items`);
  await desk.press("g i");
  await expect(page).toHaveURL(/\/inbox$/);
  await page.goBack();
  await shown(desk, `${out.length} of ${CATALOG.length} items`);

  const { name, text } = await desk.save(() => page.getByRole("button", { name: "Download CSV" }).click());
  expect(name).toBe("catalog-contract-2027-01-12.csv");
  expect(csvRows(text)).toHaveLength(out.length);

  await page.getByRole("button", { name: "Clear filters" }).click();
  await shown(desk, `${CATALOG.length} items`);
});

test("prices follow the kind of account, and stock follows the branch", async ({ desk }) => {
  const [sku] = PLENTY;
  await desk.go(`/catalog?q=${sku.mpn}`);
  await expect(table(desk)).toContainText(money(priceFor(sku, 1).tierPrice));
  await desk.filter("Prices for", "Counter");
  await expect(table(desk)).toContainText(money(priceFor(sku, 1, { ...ACCOUNT, tier: "counter" }).tierPrice));
  await desk.filter("Stock from", "Madison");
  await expect(table(desk).getByRole("columnheader", { name: "In Madison" })).toBeVisible();
  await expect(table(desk).getByRole("row").nth(1)).toContainText(String(sku.stock.MSN));
});

test("an item opens in a drawer with an address of its own", async ({ desk, page }) => {
  await desk.go(`/catalog?item=${SHORT.id}`);
  const drawer = desk.dialog(SHORT.mpn);
  await expect(drawer).toContainText(SHORT.description);
  await drawer.getByRole("link", { name: startsWith(SUBSTITUTE.mpn) }).first().click();
  await expect(desk.dialog(SUBSTITUTE.mpn)).toContainText(SUBSTITUTE.description);
  await expect(page).toHaveURL(new RegExp(`item=${SUBSTITUTE.id}`));

  await desk.press("esc");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).not.toHaveURL(/item=/);
});

test("the list is worked from the keyboard, and what is copied has no cost in it", async ({ desk, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const [first, second, third] = CATALOG;
  await desk.go("/catalog");
  await desk.press("j");
  await expect(named(desk, first)).toBeFocused();
  await desk.press("j");
  await desk.press("enter");
  await expect(desk.dialog(second.mpn)).toBeVisible();
  await desk.press("j");
  await expect(desk.dialog(third.mpn)).toBeVisible();

  await page.getByRole("button", { name: "Copy price and stock" }).click();
  await desk.toast("Copied").waitFor();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(third.mpn);
  expect(copied).toContain(money(priceFor(third, 1).tierPrice));
  expect(copied).not.toContain(money(third.cost));

  await desk.press("esc");
  await expect(named(desk, third)).toBeFocused();
});

/* ------------------------------------------------------------------ */
/* Price files                                                         */
/* ------------------------------------------------------------------ */

/** A second click on the same spot sooner than this counts as half of a double click, and a new step ignores it. */
const HUMAN_PACE = 450;
const [DEARER, SLIPPED] = PLENTY;
const NEW_COST = roundCents(DEARER.cost * 1.1);

/** The way they come: a title on top, names of their own, wire per thousand feet, a slipped comma, a line nobody can use. */
const VENDOR_FILE = [
  "Winter price update;;",
  "Item number;U/M;New cost",
  `${DEARER.mpn};E;${NEW_COST.toFixed(2)}`,
  `${SLIPPED.mpn};E;${(SLIPPED.cost * 10).toFixed(2)}`,
  `${REEL.mpn};M;${(REEL.cost * 2 * 1.05).toFixed(2)}`,
  "NOT-A-PART;E;12.00",
].join("\r\n");

async function importFile(desk: Desk, name: string, mimeType: string, content: string) {
  const { page } = desk;
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a file" }).click();
  await (await chooser).setFiles({ name, mimeType, buffer: Buffer.from(content) });
}

test("a price file is mapped, checked and put to use, and an open order is priced from it", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `10 ${DEARER.mpn}`));
  const before = priceFor(DEARER, 10);
  await expect(desk.row(1)).toContainText(money(before.offered));

  await desk.press("g c");
  await page.getByRole("link", { name: "Import a price file" }).click();
  await expect(page).toHaveURL(/\/catalog\/import$/);
  await importFile(desk, "winter.csv", "text/csv", VENDOR_FILE);

  await expect(desk.main.getByRole("combobox", { name: startsWith("Part number") })).toHaveValue("0");
  await expect(desk.main.getByRole("combobox", { name: startsWith("Cost") })).toHaveValue("2");
  await page.getByRole("button", { name: startsWith("Check 4 rows") }).click();

  await expect(desk.main).toContainText("One is so far off that it is not ticked");
  await expect(desk.main.getByRole("tabpanel")).toContainText(SLIPPED.mpn);
  await page.getByRole("tab", { name: startsWith("Changed") }).click();
  await expect(desk.main.getByRole("tabpanel")).toContainText(money(roundCents(REEL.cost * 1.05)));
  await page.getByRole("tab", { name: startsWith("Left out") }).click();
  await expect(desk.main.getByRole("tabpanel")).toContainText("NOT-A-PART");
  await expect(desk.main, "a rep sees what it does, and a manager puts it to use").toContainText("Only a manager can change costs");
  await expect(page.getByRole("button", { name: startsWith("Update 2 items") })).toBeHidden();
  await page.getByRole("button", { name: "Switch to Dale Brandt" }).click();
  await expect(page.getByRole("button", { name: startsWith("Update 2 items") })).toBeFocused();
  await desk.press("enter");
  await expect(desk.main.getByRole("heading", { name: "2 items updated" })).toBeVisible();
  await page.waitForTimeout(HUMAN_PACE);

  await page.getByRole("link", { name: "See the catalog" }).or(page.getByRole("button", { name: startsWith("See the catalog") })).click();
  await expect(desk.main).toContainText("Prices from winter.csv");
  await desk.press("g w");
  const after = priceFor({ ...DEARER, cost: NEW_COST }, 10);
  expect(after.offered).toBeGreaterThan(before.offered);
  await expect(desk.row(1)).toContainText(money(after.offered));

  await desk.press("g c");
  const goBack = page.getByRole("button", { name: "Go back to the demo catalog" });
  await goBack.click();
  const question = desk.dialog("Go back to the demo catalog?");
  await question.getByRole("button", { name: "Keep these prices" }).click();
  await expect(desk.main, "it only asked").toContainText("Prices from winter.csv");
  await goBack.click();
  await page.waitForTimeout(HUMAN_PACE);
  await question.getByRole("button", { name: "Go back" }).click();
  await expect(goBack).toBeHidden();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(desk.main).toContainText("Prices from winter.csv");
  await goBack.click();
  await page.waitForTimeout(HUMAN_PACE);
  await question.getByRole("button", { name: "Go back" }).click();
  await desk.press("g w");
  await expect(desk.row(1)).toContainText(money(before.offered));
});

const TWO_PRICES = [
  "UPC,Mfr Cat #,Product,UOM,Current Into Stock,New Into Stock 02/01/47,% Chg",
  `785901001234,${DEARER.mpn},${DEARER.description},EA,${DEARER.cost},${NEW_COST},8.0%`,
  `785901001235,${REEL.mpn},${REEL.description},EA,${REEL.cost},${roundCents(REEL.cost * 1.08)},8.0%`,
].join("\r\n");

test("of an old and a new cost the new one counts, and the page asks and says from which day", async ({ desk, page }) => {
  await desk.go("/catalog/import");
  await importFile(desk, "increase.csv", "text/csv", TWO_PRICES);
  const cost = desk.main.getByRole("combobox", { name: startsWith("Cost") });
  await expect(cost).toHaveValue("5");
  const choice = desk.main.getByRole("radiogroup", { name: "Two columns could be the cost" });
  await expect(choice.getByRole("radio", { name: startsWith("New Into Stock") })).toBeChecked();
  await expect(choice, "three samples of each, and how they stand to today").toContainText(`${DEARER.cost}, ${REEL.cost}. The same as we pay now`);
  await expect(desk.main).toContainText("The file says it holds from February 1, 2047.");

  await page.getByRole("button", { name: startsWith("Check 2 rows") }).click();
  await expect(desk.main).toContainText("2 costs change, up");
  await expect(desk.main).toContainText("The file says its costs hold from February 1, 2047");
  await expect(desk.main).toContainText("Here they count as soon as you put them to use.");
  await page.waitForTimeout(HUMAN_PACE);

  await page.getByRole("button", { name: "Back" }).click();
  await choice.getByRole("radio", { name: startsWith("Current Into Stock") }).check();
  await expect(cost).toHaveValue("4");
  await page.getByRole("button", { name: startsWith("Check 2 rows") }).click();
  await expect(desk.main.getByRole("heading", { name: "This file changes nothing" })).toBeVisible();
  await expect(desk.main).toContainText("The catalog already has these 2 items the way the file gives them.");
  await expect(page.getByRole("tab", { name: startsWith("Unchanged") }), "it opens on the rows there are").toHaveAttribute("aria-selected", "true");
  await expect(desk.main.getByRole("tabpanel")).toContainText(DEARER.mpn);
  await page.waitForTimeout(HUMAN_PACE);
  await page.getByRole("button", { name: startsWith("Another file") }).click();
  await expect(page.getByRole("button", { name: "Choose a file" })).toBeVisible();
});

test("the sample price file shows which open orders it puts under the floor", async ({ desk, page }) => {
  await desk.go("/catalog/import");
  await page.getByRole("button", { name: "Use the sample" }).click();
  await page.getByRole("button", { name: /^Check \d+ rows/ }).click();
  await page.getByRole("button", { name: "Switch to Dale Brandt" }).click();
  await page.waitForTimeout(HUMAN_PACE);
  await expect(desk.main).toContainText("2 new items wait for you to say the category");
  await desk.main.getByRole("checkbox", { name: /QO3100$/ }).check();
  await expect(desk.main).toContainText("1 new item waits for you to say the category");
  await page.getByRole("button", { name: /^Update \d+ and add \d+/ }).click();
  await expect(desk.main.getByRole("heading", { name: /^\d+ items updated, \d+ added$/ })).toBeVisible();
  await page.waitForTimeout(HUMAN_PACE);
  await expect(desk.main.getByRole("list", { name: "Prices under the floor" }).getByRole("listitem").first()).toBeVisible();
  await page.getByRole("button", { name: /^Go through (that order|those \d+ orders)/ }).click();
  await expect(page).toHaveURL(/\/inbox\/run\?ids=/);
});

test("a new item whose category had to be guessed waits for a person, and a rep can add it", async ({ desk, page }) => {
  await desk.go("/catalog/import");
  const file = ["Maker,Part number,Description,Cost", "Square D,EE45T3H,TRANSFORMER 45KVA 3P 480V BREAKER QO,1240.50"].join("\r\n");
  await importFile(desk, "new-items.csv", "text/csv", file);
  await page.getByRole("button", { name: startsWith("Check 1 row") }).click();
  await page.waitForTimeout(HUMAN_PACE);
  await expect(desk.main).toContainText("1 new item waits for you to say the category, which sets the floor.");
  await expect(page.getByRole("button", { name: startsWith("Update") })).toBeDisabled();
  const category = desk.main.getByRole("combobox", { name: "Category of EE45T3H" });
  await category.focus();
  await category.selectOption("Motor control");
  await expect(category).toBeFocused();
  await expect(category).toHaveValue("motor-control");
  await page.getByRole("button", { name: startsWith("Add 1 item") }).click();
  await expect(desk.main.getByRole("heading", { name: "1 item added" })).toBeVisible();
  await page.waitForTimeout(HUMAN_PACE);
  await page.getByRole("button", { name: startsWith("See the catalog") }).click();
  await expect(page.getByRole("button", { name: "Go back to the demo catalog" })).toBeVisible();
});

test("a file without columns is refused with a way forward", async ({ desk }) => {
  await desk.go("/catalog/import");
  await importFile(desk, "prices.pdf", "application/pdf", "%PDF-1.7");
  await expect(desk.main.getByRole("alert").or(desk.main.getByRole("status")).filter({ hasText: "prices.pdf is a PDF" })).toContainText("CSV");
});
