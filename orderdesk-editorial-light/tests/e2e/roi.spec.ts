import { parseCsv } from "@/lib/csv";
import { expect, test, type Desk } from "./support/app";
import { pdfText } from "./support/files";

/** The argument for buying has to move when an assumption does, and survive being sent to someone. */

const field = (desk: Desk, name: string) => desk.page.getByRole("spinbutton", { name });
const answer = (desk: Desk) => desk.page.locator('[data-tour="roi-result"]');

test("changing an assumption changes the answer, the slider and the address", async ({ desk, page }) => {
  await desk.go("/roi");
  const before = await answer(desk).innerText();
  await field(desk, "Requests a day").fill("90");
  await expect(page.getByRole("slider", { name: "Requests a day" })).toHaveValue("90");
  await expect(answer(desk)).not.toHaveText(before);
  await expect(page).toHaveURL(/90/);

  const after = await answer(desk).innerText();
  const address = page.url();
  await page.evaluate(() => localStorage.clear());
  await page.goto(address);
  await desk.ready();
  await expect(field(desk, "Requests a day")).toHaveValue("90");
  await expect(answer(desk)).toHaveText(after, { useInnerText: true });
});

test("the slider works from the keyboard", async ({ desk, page }) => {
  await desk.go("/roi");
  const slider = page.getByRole("slider", { name: "Requests a day" });
  const before = Number(await slider.inputValue());
  await slider.focus();
  await desk.press("right");
  expect(Number(await field(desk, "Requests a day").inputValue())).toBeGreaterThan(before);
});

test("the business case can be taken away as a PDF, a page and a spreadsheet", async ({ desk, page }) => {
  await desk.go("/roi");
  await field(desk, "Requests a day").fill("90");
  await page.getByRole("textbox", { name: "Prepared for" }).fill("Baumgartner & Sons <Supply>");
  const worth = (await answer(desk).innerText()).match(/\$[\d,]+/)![0];

  const pdf = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
  expect(pdf.name).toMatch(/Baumgartner.*\.pdf$/);
  const { text, pages } = await pdfText(pdf.bytes);
  expect(pages).toBeLessThanOrEqual(2);
  for (const words of ["Baumgartner & Sons <Supply>", worth, "Requests a day", "90"]) expect(text).toContain(words);

  const html = await desk.save(() => page.getByRole("button", { name: "Download HTML" }).click());
  expect(html.text).toContain("Baumgartner &amp; Sons &lt;Supply&gt;");
  expect(html.text).toContain(worth);
  expect(html.text).not.toContain("<script");
  // Nobody they send it to could open an address of this computer.
  for (const file of [pdf.text, html.text]) expect(file).not.toMatch(/localhost|127\.0\.0\.1/);

  const csv = await desk.save(() => page.getByRole("button", { name: "Spreadsheet" }).click());
  const rows = parseCsv(csv.text);
  expect(rows.find(([label]) => label === "Requests a day")).toContain("90");
  expect(rows.flat().filter((cell) => cell.startsWith("=")).length).toBeGreaterThan(3);
});

test("a link copied at an address of this computer says that it opens nowhere else", async ({ desk, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await desk.go("/roi");
  await page.getByRole("button", { name: "Copy link" }).first().click();
  await expect(desk.toast("Link copied, for this computer only")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("/roi?requests=40");
});

test("numbers of the sample company are called that, and counted", async ({ desk, page }) => {
  await desk.go("/roi");
  await expect(desk.main).toContainText("Seven of these start from the made-up quotes of the sample company.");
  await expect(desk.main).not.toContainText("Measured on this desk");
  await expect(desk.main.getByRole("heading", { name: "Sample desk" })).toBeVisible();
  await field(desk, "Average order").fill("400");
  await expect(desk.main).toContainText("Six of these start");
  const line = field(desk, "Minutes a line by hand");
  await line.fill("4");
  await expect(line).toHaveAccessibleDescription(/^That is 2\d minutes for a request of 6\.\d lines\./);
  await field(desk, "Lines per request").fill("10");
  await expect(line).toHaveAccessibleDescription(/^That is 40 minutes for a request of 10 lines\./);
});
