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
  expect(html.text).not.toMatch(/<script|https?:\/\/localhost(?!:\d+\/roi)/);

  const csv = await desk.save(() => page.getByRole("button", { name: "Spreadsheet" }).click());
  const rows = parseCsv(csv.text);
  expect(rows.find(([label]) => label === "Requests a day")).toContain("90");
  expect(rows.flat().filter((cell) => cell.startsWith("=")).length).toBeGreaterThan(3);
});
