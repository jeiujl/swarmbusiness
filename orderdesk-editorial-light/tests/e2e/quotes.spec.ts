import { expect, startsWith, test, type Desk } from "./support/app";
import { csvRows, pdfText, unzip } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** The ledger, and the life of a quote after it is filed. */

const rows = (desk: Desk) => desk.main.getByRole("checkbox", { name: /^Select quote / });

async function fileQuote(desk: Desk) {
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
}

test("search and filters live in the address, and the CSV matches the view", async ({ desk, page }) => {
  await desk.go("/quotes");
  await expect(rows(desk).first()).toBeVisible();
  const all = await rows(desk).count();

  await desk.tab("Status", "Won").click();
  await desk.filter("Rep", "Renee Kowalczyk");
  await expect.poll(() => rows(desk).count()).toBeLessThan(all);
  const shown = await rows(desk).count();
  expect(shown).toBeGreaterThan(0);
  await expect(page).toHaveURL(/status=won/);

  await page.reload();
  await desk.ready();
  await expect(rows(desk)).toHaveCount(shown);

  const { text } = await desk.save(() => page.getByRole("button", { name: "Save as CSV" }).click());
  expect(csvRows(text)).toHaveLength(shown);

  await desk.main.getByRole("button", { name: "Clear filters" }).click();
  await desk.tab("Status", "All").click();
  await expect(rows(desk)).toHaveCount(all);
});

test("what runs out soon opens from its words, not from a digit too small for a finger", async ({ desk, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await desk.go("/quotes");
  await expect(rows(desk).first()).toBeVisible();
  await desk.main.getByRole("button", { name: /^(?:\d+|all) runs? out within a week$/ }).click();
  await expect(page).toHaveURL(/status=sent/);
});

test("several quotes go out at once: as PDFs in one file, and as one ERP file", async ({ desk, page }) => {
  await desk.go("/quotes");
  await expect(rows(desk).first()).toBeVisible();
  const ids = (await desk.main.getByRole("link", { name: /^Q-10\d{3}$/ }).allInnerTexts()).slice(0, 3).sort();
  for (const id of ids) await desk.main.getByRole("checkbox", { name: `Select quote ${id}` }).check();
  const bar = page.getByRole("group", { name: "Selected quotes" });
  await expect(bar).toContainText("3 selected");

  const zip = await desk.save(() => bar.getByRole("button", { name: "PDFs" }).click());
  const files = unzip(zip.bytes);
  expect(files.map((file) => file.name.split(" ")[0]).sort()).toEqual(ids);
  for (const { name, bytes } of files) expect((await pdfText(bytes)).text).toContain(name.split(" ")[0]);

  await bar.getByRole("button", { name: "ERP file" }).click();
  const erp = await desk.save(() => page.getByRole("menuitemradio", { name: "Generic CSV" }).click());
  expect([...new Set(csvRows(erp.text).map((row) => row.Quote))].sort()).toEqual(ids);
});

test("a quote opens from the ledger, and Back returns to the same view", async ({ desk, page }) => {
  await desk.go("/quotes");
  const first = desk.main.getByRole("link", { name: /Q-10\d{3}/ }).first();
  const [id] = (await first.innerText()).match(/Q-10\d{3}/) ?? [];
  await first.click();
  await expect(page).toHaveURL(new RegExp(`/quotes/${id}$`));
  await expect(page.getByRole("heading", { level: 1 }).first()).toContainText(id!);
  await page.goBack();
  await expect(rows(desk).first()).toBeVisible();
});

test("a quote goes from filed to sent to won, and its history survives a reload", async ({ desk, page }) => {
  await fileQuote(desk);
  await expect(desk.main).toContainText("The customer has not seen it yet");
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(desk.main).toContainText("by Renee Kowalczyk");

  await page.getByRole("button", { name: "Mark as won" }).click();
  const dialog = desk.dialog(`${ACCOUNT.name} said yes`);
  await dialog.getByRole("textbox", { name: "PO number" }).fill("PO-8841");
  await dialog.getByRole("button", { name: "Mark as won" }).click();
  await expect(desk.main).toContainText("on PO-8841");

  await page.reload();
  await desk.ready();
  await expect(desk.main).toContainText("on PO-8841");
  await expect(desk.main).toContainText("Sent to the customer");

  const { text } = await desk.save(async () => {
    await page.getByRole("button", { name: startsWith("ERP file") }).click();
    await page.getByRole("menuitemradio", { name: "Generic CSV" }).click();
  });
  expect(text, "The PO they gave afterwards goes to the ERP").toContain("PO-8841");
});

test("their yes to a quote is told apart from a new order, and brings its PO along", async ({ desk, page }) => {
  await fileQuote(desk);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  const id = page.url().split("/").pop()!;

  await desk.paste(emailFrom(ACCOUNT, `Looks good, please go ahead with ${id}. PO 5512`));
  const yes = desk.main.getByRole("heading", { name: `They said yes to ${id}, PO 5512` });
  await expect(yes).toBeVisible();
  await expect(desk.main).toContainText("sent on Jan 12.");
  await page.getByRole("button", { name: "Mark as won" }).click();
  const dialog = desk.dialog(`${ACCOUNT.name} said yes`);
  await expect(dialog.getByRole("textbox", { name: "PO number" })).toHaveValue("5512");
  await dialog.getByRole("button", { name: "Mark as won" }).click();
  await expect(desk.main.getByRole("heading", { name: `Order for ${id}` })).toBeVisible();
  await expect(desk.main).toContainText("marked as won. Their message is out of the queue.");

  await desk.toast("marked as won").getByRole("button", { name: "Undo" }).click();
  await expect(yes).toBeVisible();
  await page.getByRole("link", { name: "Open the quote" }).click();
  await expect(page).toHaveURL(new RegExp(`/quotes/${id}$`));
});

test("what was marked by mistake is undone from the notice", async ({ desk, page }) => {
  await fileQuote(desk);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await desk.toast("marked as sent").getByRole("button", { name: "Undo" }).click();
  await expect(desk.main).toContainText("The customer has not seen it yet");
});

test("a lost quote asks why, and the reason stays with it", async ({ desk, page }) => {
  await fileQuote(desk);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await page.getByRole("button", { name: "Mark as lost" }).click();
  const dialog = desk.dialog("Why did we lose Q-10432?");
  // Nothing is chosen for them, or every quote would be lost on price.
  await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Mark as lost" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Choose what comes closest");
  await expect(dialog.getByRole("radio").first()).toBeFocused();
  await dialog.getByRole("radio", { name: startsWith("Too slow") }).check();
  await expect(dialog.getByRole("alert")).toBeHidden();
  await dialog.getByRole("textbox", { name: "In their words" }).fill("Bought it off a truck");
  await dialog.getByRole("button", { name: "Mark as lost" }).click();
  await expect(desk.main).toContainText("Too slow: Bought it off a truck");
});

test("new branding shows on the quote at once, and can be undone", async ({ desk, page }) => {
  await fileQuote(desk);
  await page.getByRole("button", { name: "Change the branding" }).click();
  const dialog = desk.dialog("Branding");
  await dialog.getByRole("textbox", { name: "Company name" }).fill("Baumgartner & Sons <Supply>");
  await dialog.getByRole("button", { name: "Save branding" }).click();
  await expect(desk.sheet).toContainText("Baumgartner & Sons <Supply>");
  await desk.toast("Branding saved").getByRole("button", { name: "Undo" }).click();
  await expect(desk.sheet).not.toContainText("Baumgartner");
});

test("a quote number that does not exist gets a helpful page", async ({ desk, page }) => {
  await desk.go("/quotes/Q-99999");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("There is no quote Q-99999 here");
  await desk.main.getByRole("link", { name: "See all quotes" }).click();
  await expect(page).toHaveURL("/quotes");
});
