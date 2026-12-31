import { INTERNAL, csvRows, pdfPages, pdfText, withoutStyles } from "./support/files";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** Six reports for an owner's Monday. What is on paper has to match what is on screen. */

const REPORTS = [
  "Desk summary",
  "Margin protection",
  "Asked for, not carried",
  "Short and substituted",
  "Account review",
  "Audit trail",
];

const list = (desk: Desk) => desk.main.getByRole("navigation", { name: "Reports" });
const sheet = (desk: Desk, title: string) => desk.main.getByRole("article").filter({ hasText: title });
const plain = (text: string) => text.replace(/\s+/g, " ").trim();

async function open(desk: Desk, title: string, query = "") {
  await desk.go(`/reports${query}`);
  await list(desk).getByRole("link", { name: startsWith(title) }).click();
  await expect(sheet(desk, title).getByRole("heading", { level: 2 }).first()).toContainText(title);
}

for (const title of REPORTS) {
  test(`${title} says the same on screen, in the PDF and in the HTML`, async ({ desk, page }) => {
    await open(desk, title);
    const table = sheet(desk, title).getByRole("table").first();
    const lead = plain(await sheet(desk, title).locator("p.lead").innerText());
    const [first] = await table.getByRole("rowheader").allInnerTexts();
    const cells = await table.getByRole("row").nth(1).getByRole("cell").allInnerTexts();
    const figures = cells.map(plain).filter((cell) => /^[$\d][\d,.%$]*$/.test(cell));

    const pdf = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
    const { text } = await pdfText(pdf.bytes);
    for (const words of [title, lead, ...figures]) expect(text).toContain(words);

    const html = await desk.save(() => page.getByRole("button", { name: "Download HTML" }).click());
    await page.setContent(html.text);
    const printed = plain(await page.locator("body").innerText());
    for (const words of [title, lead, plain(first), ...figures]) expect(printed).toContain(words);
    expect(html.text, "Nothing in it leads into the app").not.toContain('href="/');
  });
}

test("printed, a heading keeps its table and a table its first and last rows, wherever the page ends", async ({ desk, page }) => {
  await open(desk, "Desk summary");
  const html = await desk.save(() => page.getByRole("button", { name: "Download HTML" }).click());
  await page.setContent(html.text);
  // A page that ends with one of these has cut a table off from its name or its columns.
  const alone = await page.evaluate(() =>
    [...document.querySelectorAll("section")].flatMap((section) =>
      [".heading", ".about", "thead th:last-child"].map((part) => section.querySelector(part)?.textContent?.replace(/\s+/g, " ").trim() ?? ""),
    ),
  );
  expect(alone).toContain("Which ones");
  const heads = await page.locator("thead").allInnerTexts();
  for (let room = 0; room < 900; room += 20) {
    await page.locator("p.lead").evaluate((lead, px) => lead.style.setProperty("margin-top", `${px}px`), room);
    const pages = await pdfPages(await page.pdf({ preferCSSPageSize: true }));
    pages.forEach((text, i) => {
      const foot = `Desk summary, page ${i + 1} of ${pages.length}`;
      expect(text, `${room}px lower`).toContain(foot);
      const words = text.replace(foot, "").replace("Pecatonica Supply Co., internal", "").replace(/\s+/g, " ").trim();
      if (i < pages.length - 1) expect(alone.filter((part) => part && words.endsWith(part)), `${room}px lower, page ${i + 1}`).toEqual([]);
      const total = heads.filter((head) => words.startsWith(`${plain(head)} All `));
      expect(total, `${room}px lower, a total alone on page ${i + 1}`).toEqual([]);
    });
  }
});

test("every table of a report leaves as a CSV with all of its rows", async ({ desk, page }) => {
  await open(desk, "Margin protection");
  await page.getByRole("button", { name: "Save as CSV" }).click();
  const tables = await page.getByRole("menuitem").allInnerTexts();
  expect(tables.length).toBeGreaterThan(2);
  await desk.press("esc");

  for (const words of tables) {
    const [name, rows] = plain(words).match(/^(.*?) ?([\d,]+) rows?$/)?.slice(1) ?? [];
    await page.getByRole("button", { name: "Save as CSV" }).click();
    const file = await desk.save(() => page.getByRole("menuitem", { name: startsWith(name) }).click());
    expect(file.name).toBe(`${name} 2026-12-14 to 2027-01-12.csv`);
    expect(csvRows(file.text)).toHaveLength(Number(rows.replace(",", "")));
  }
});

test("a number leads to the quotes behind it, and they are as many", async ({ desk, page }) => {
  await open(desk, "Desk summary");
  const row = sheet(desk, "Desk summary").getByRole("row").filter({ hasText: "Renee Kowalczyk" }).first();
  const won = Number(await row.getByRole("cell").nth(3).innerText());
  expect(won).toBeGreaterThan(0);
  await row.getByRole("link", { name: String(won), exact: true }).click();
  await expect(page).toHaveURL(/\/quotes\?.*status=won/);
  await expect(desk.main.getByRole("checkbox", { name: /^Select quote / })).toHaveCount(won);
  await page.goBack();
  await expect(sheet(desk, "Desk summary")).toBeVisible();
});

test("filters live in the address and stay from one report to the next", async ({ desk, page }) => {
  await open(desk, "Desk summary");
  await desk.filter("Rep", "Tomas Reyes");
  await desk.filter("Period", "Last week");
  await expect(sheet(desk, "Desk summary")).toContainText("Tomas Reyes");
  await expect(page).toHaveURL(/rep=tomas/);

  await page.reload();
  await desk.ready();
  await expect(sheet(desk, "Desk summary")).toContainText("January 4 to 10, 2027");
  await desk.press("j");
  await expect(sheet(desk, "Margin protection")).toContainText("Tomas Reyes");
  await desk.main.getByRole("button", { name: "Clear filters" }).click();
  await expect(sheet(desk, "Margin protection")).toContainText("All branches and reps");
});

test("the copy of an account review for the customer has nothing internal in it", async ({ desk, page }) => {
  await open(desk, "Account review");
  await expect(sheet(desk, "Account review")).toContainText("Internal, not for customers");
  await desk.main.getByRole("button", { name: "Customer's copy" }).click();
  await expect(sheet(desk, "Account review")).not.toContainText("Internal");
  await expect(sheet(desk, "Account review")).not.toContainText(INTERNAL);

  const pdf = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
  expect(pdf.name).toContain("customer copy");
  expect((await pdfText(pdf.bytes)).text).not.toMatch(INTERNAL);
  const html = await desk.save(() => page.getByRole("button", { name: "Download HTML" }).click());
  expect(withoutStyles(html.text)).not.toMatch(INTERNAL);
});

test("what someone just did is in the audit trail, and in the numbers", async ({ desk }) => {
  await open(desk, "Desk summary");
  const all = sheet(desk, "Desk summary").getByRole("row", { name: /^All/ }).first().getByRole("cell").first();
  const before = Number(await all.innerText());

  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
  const id = desk.page.url().split("/").at(-1)!;

  await desk.press("g r");
  await expect(all).toHaveText(String(before + 1));
  await list(desk).getByRole("link", { name: "Audit trail" }).click();
  const entry = sheet(desk, "Audit trail").getByRole("row").nth(1);
  await expect(entry).toContainText("Approved the quote");
  await expect(entry).toContainText(id);
  await expect(entry).toContainText("Renee Kowalczyk");
});

test("days without anything in them say so", async ({ desk }) => {
  await desk.go("/reports?report=margin&period=today&branch=DBQ&rep=dale");
  await expect(sheet(desk, "Margin protection")).toContainText("The floor had nothing to stop");
  await expect(desk.main.getByRole("table")).toHaveCount(0);
});
