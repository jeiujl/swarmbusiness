import { expect, test } from "./support/app";
import { csvRows, pdfText } from "./support/files";

/** Six reports for an owner's Monday. What is on paper has to match what is on screen. */

const REPORTS = [
  "Desk summary",
  "Margin protection",
  "Asked for, not carried",
  "Short and substituted",
  "Account review",
  "Audit trail",
];

for (const report of REPORTS) {
  test(`${report} reads on screen and leaves as PDF, HTML and CSV`, async ({ desk, page }) => {
    await desk.go("/reports");
    const pick = page.getByRole("link", { name: new RegExp(`^${report}`) })
      .or(page.getByRole("tab", { name: new RegExp(`^${report}`) }))
      .or(page.getByRole("radio", { name: new RegExp(`^${report}`) }))
      .or(page.getByRole("button", { name: new RegExp(`^${report}`) }));
    await pick.first().click();
    await expect(desk.main.getByRole("heading", { name: new RegExp(report) }).first()).toBeVisible();

    const pdf = await desk.save(() => page.getByRole("button", { name: /PDF/ }).first().click());
    const { text } = await pdfText(pdf.bytes);
    expect(text).toContain(report);
    const html = await desk.save(() => page.getByRole("button", { name: /HTML/ }).first().click());
    expect(html.text).toContain(report);
    const csv = await desk.save(() => page.getByRole("button", { name: /CSV/ }).first().click());
    expect(csvRows(csv.text).length).toBeGreaterThan(0);
  });
}
