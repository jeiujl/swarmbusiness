import { ERP_LAYOUTS } from "@/lib/export/erp";
import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { csvRows, INTERNAL, pdfText } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor, SHORT, SUBSTITUTE } from "./support/world";

/**
 * What leaves the building. Every file is opened again and read, the way the
 * customer or the ERP would.
 */

const [ITEM, OTHER] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 40);
const HELD = priceFor(ITEM, 40, ACCOUNT, ASKED).recommended;
const PRINTED = [ITEM.mpn, OTHER.mpn, SUBSTITUTE.mpn, SHORT.mpn, "PO-7731", "Q-10432", ACCOUNT.name];

/** A held price, a substitute and a plain line: everything that must be explained, and everything that must not leak. */
async function fileQuote(desk: Desk) {
  await desk.paste(
    emailFrom(ACCOUNT, `40 ${ITEM.mpn} @ ${ASKED.toFixed(2)}\n3 ${SHORT.mpn}\n6 ${OTHER.mpn}\n\nPO-7731`),
  );
  await desk.approve();
}

/** The total as the page shows it, to compare every file with. */
async function totalOnPage(desk: Desk): Promise<string> {
  const text = (await desk.main.innerText()).replace(/\s+/g, " ");
  return text.match(/\bTotal (\$[\d,]+\.\d\d)/)![1];
}

test("the PDF is a real quote: every line, the same total, and nothing internal", async ({ desk, page }) => {
  await fileQuote(desk);
  const total = await totalOnPage(desk);
  const { name, bytes } = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
  expect(name).toMatch(/^Q-10432 .*\.pdf$/);
  const { text, pages } = await pdfText(bytes);
  expect(pages).toBe(1);
  for (const words of [...PRINTED, total.slice(1)]) expect(text).toContain(words);
  expect(text).toContain((HELD * 40).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","));
  expect(text).not.toMatch(INTERNAL);
  expect(bytes.toString("latin1")).not.toMatch(/margin|exception|recovered/i);
});

test("the HTML file stands on its own and says the same", async ({ desk, page, context }) => {
  await fileQuote(desk);
  const total = await totalOnPage(desk);
  const { name, text } = await desk.save(() => page.getByRole("button", { name: "Download HTML" }).click());
  expect(name).toMatch(/^Q-10432 .*\.html$/);
  expect(text).not.toMatch(INTERNAL);
  expect(text, "It must not fetch anything").not.toMatch(/(?:src|href)=["']https?:|@import|url\(["']?https?:/i);

  const reader = await context.newPage();
  await reader.setContent(text);
  for (const words of [...PRINTED, total]) await expect(reader.locator("body")).toContainText(words);
});

test("Copy for email puts a table and plain text on the clipboard", async ({ desk, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await fileQuote(desk);
  const total = await totalOnPage(desk);
  await page.getByRole("button", { name: "Copy for email" }).click();
  await expect(desk.toast(/cop/i)).toBeVisible();
  const copied = await page.evaluate(async () => {
    const [entry] = await navigator.clipboard.read();
    const read = async (type: string) => (await entry.getType(type)).text();
    return { html: await read("text/html"), text: await read("text/plain") };
  });
  expect(copied.html).toMatch(/<table/i);
  for (const version of [copied.html, copied.text]) {
    for (const words of [ITEM.mpn, SUBSTITUTE.mpn, total]) expect(version).toContain(words);
    expect(version).not.toMatch(INTERNAL);
  }
});

for (const layout of ERP_LAYOUTS) {
  test(`the ERP file for ${layout.label} has a row per line and adds up`, async ({ desk, page }) => {
    await fileQuote(desk);
    await page.getByRole("button", { name: startsWith("ERP file") }).click();
    const { name, text } = await desk.save(() =>
      page.getByRole("menuitem", { name: startsWith(layout.label) }).click(),
    );
    expect(name).toContain("Q-10432");
    const rows = csvRows(text);
    const column = (field: string) => layout.columns.find((c) => c.field === field)!.header;
    const lines = rows.filter((row) => row[column("itemId")] !== "FREIGHT");
    expect(lines.map((row) => row[column("itemId")])).toEqual([ITEM.id, SUBSTITUTE.id, OTHER.id]);
    expect(lines.map((row) => Number(row[column("quantity")]))).toEqual([40, 3, 6]);
    expect(rows.every((row) => row[column("customerPo")] === "PO-7731")).toBe(true);
    expect(Number(lines[0][column("unitPrice")])).toBeCloseTo(HELD, 2);
    if (layout.columns.some((c) => c.field === "extended")) {
      const sum = lines.reduce((total, row) => total + Number(row[column("extended")]), 0);
      await expect(desk.main).toContainText(money(sum));
    }
  });
}

test("Email saves an unsent draft with the quote in it and attached to it", async ({ desk, page }) => {
  await fileQuote(desk);
  const { name, text } = await desk.save(() => page.getByRole("button", { name: startsWith("Email") }).first().click());
  expect(name).toMatch(/\.eml$/);
  const [head] = text.split(/\r?\n\r?\n/);
  expect(head).toMatch(/^X-Unsent: 1$/im);
  expect(head).toMatch(new RegExp(`^To: .*${ACCOUNT.contacts[0].email}`, "im"));
  expect(head).toMatch(/^Subject: .*Q-10432/im);
  expect(text).toMatch(/Content-Type: application\/pdf/i);
  expect(text).toMatch(/Content-Type: text\/html/i);
});

test("a 38-line quote runs over pages with its totals and page numbers intact", async ({ desk, page }) => {
  const lines = PLENTY.slice(0, 38);
  await desk.paste(emailFrom(ACCOUNT, lines.map((sku, i) => `${i + 2} ${sku.mpn}`).join("\n")));
  await expect(desk.rows).toHaveCount(lines.length);
  await desk.approve();
  const total = await totalOnPage(desk);
  const { bytes } = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
  const { text, pages } = await pdfText(bytes);
  expect(pages).toBeGreaterThan(1);
  for (let number = 1; number <= pages; number++) expect(text).toContain(`page ${number} of ${pages}`);
  for (const sku of lines) expect(text).toContain(sku.mpn);
  expect(text).toContain(total.slice(1));
});
