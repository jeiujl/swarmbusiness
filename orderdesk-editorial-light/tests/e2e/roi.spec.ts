import { expect, test, type Desk } from "./support/app";
import { csvRows, pdfText } from "./support/files";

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

test("the business case can be taken away as a PDF, and the model as a CSV", async ({ desk, page }) => {
  await desk.go("/roi");
  await field(desk, "Requests a day").fill("90");
  const pdf = await desk.save(() => page.getByRole("button", { name: /PDF/ }).first().click());
  const { text, pages } = await pdfText(pdf.bytes);
  expect(pages).toBeLessThanOrEqual(2);
  expect(text).toMatch(/Requests a day/i);
  expect(text).toContain("90");
  const csv = await desk.save(() => page.getByRole("button", { name: /CSV/ }).first().click());
  expect(csvRows(csv.text).length).toBeGreaterThan(8);
});
