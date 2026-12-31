import { expect, startsWith, test, type Desk } from "./support/app";
import { pdfText } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** A quote that was revised: what the customer has in hand is still there to look at, to print and to send again. */

const [ONE, TWO] = PLENTY;

/** What the sheet comes to. */
const sum = (desk: Desk) => desk.sheet.locator(".total dd").innerText();

/** Files a quote of two lines, sends it, and files a second revision without the second line. */
async function revised(desk: Desk): Promise<{ id: string; one: string; two: string }> {
  const { page } = desk;
  await desk.paste(emailFrom(ACCOUNT, `10 ${ONE.mpn}\n4 ${TWO.mpn}`));
  await desk.approve();
  const id = page.url().split("/").pop()!;
  const one = await sum(desk);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(desk.main).toContainText("Sent Jan 12 by Renee Kowalczyk");
  await page.getByRole("button", { name: "More to do with this quote" }).click();
  await page.getByRole("menuitem", { name: startsWith("Revise") }).click();
  await desk.reviewed();
  await desk.row(2).click();
  await desk.press("x");
  await expect(desk.row(2)).toContainText("Left off");
  await desk.approve();
  return { id, one, two: await sum(desk) };
}

test("the version they have in hand opens, prints and downloads as it was", async ({ desk, page }) => {
  const { id, one, two } = await revised(desk);
  expect(two).not.toBe(one);
  await expect(desk.main).toContainText(`They have revision 1, ${one}, sent Jan 12. Revision 2 has not gone out.`);
  await expect(desk.main).not.toContainText("The customer has not seen it yet");

  const history = desk.main.locator("section").filter({ has: page.getByRole("heading", { name: "History" }) }).last();
  await expect(history).toContainText(one);
  await expect(history).toContainText(two);
  await history.getByRole("link", { name: "Revision 1" }).click();
  await expect(page).toHaveURL(new RegExp(`/quotes/${id}\\?revision=1$`));
  await expect(desk.sheet).toContainText(TWO.mpn);
  expect(await sum(desk)).toBe(one);
  await expect(desk.main).toContainText("Revision 2 took its place on Jan 12.");
  await expect(desk.main).toContainText("This is the one they have, sent Jan 12.");
  for (const name of ["Mark as won", "Mark as sent", "Email it", "ERP file"]) await expect(page.getByRole("button", { name })).toHaveCount(0);

  const file = await desk.save(() => page.getByRole("button", { name: "Download PDF" }).click());
  expect(file.name, "The file is called as the one they were sent").toBe(`${id} ${ACCOUNT.name}.pdf`);
  const { text } = await pdfText(file.bytes);
  expect(text).toContain(one);
  expect(text).toContain(TWO.mpn);

  await page.reload();
  await desk.ready();
  expect(await sum(desk)).toBe(one);
  await page.getByRole("link", { name: "Open revision 2" }).click();
  await expect(page).toHaveURL(new RegExp(`/quotes/${id}$`));
  await expect(desk.sheet).toContainText("Not on this quote");
  expect(await sum(desk)).toBe(two);
  await expect(page.getByRole("heading", { level: 1 }).first(), "The keyboard does not fall out of the page").toBeFocused();

  await desk.go("/quotes");
  await expect(desk.main.getByRole("row").filter({ hasText: id })).toContainText("They have revision 1");
});

test("whoever marks a revision as won that they never got is told what they have", async ({ desk, page }) => {
  const { one, two } = await revised(desk);
  await page.getByRole("button", { name: "More to do with this quote" }).click();
  await page.getByRole("menuitem", { name: startsWith("Mark as won") }).click();
  const dialog = desk.dialog(`${ACCOUNT.name} said yes`);
  await expect(dialog).toContainText(`They have revision 1, ${one}, sent Jan 12. Revision 2 has not gone out.`);
  await expect(dialog).toContainText(`This files the order for revision 2, ${two}.`);
});

test("a yes to the version before the one on file is looked at before it is an order", async ({ desk, page }) => {
  const { id, one, two } = await revised(desk);
  await page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(desk.main).not.toContainText("Revision 2 has not gone out");
  await desk.paste(emailFrom(ACCOUNT, `Go ahead with ${id} rev 1, PO 5512`));
  await desk.main.getByRole("button", { name: "Mark as won" }).click();
  await expect(desk.dialog(`${ACCOUNT.name} said yes`)).toContainText(`They speak of revision 1, ${one}. This files the order for revision 2, ${two}.`);
});

test("a revision that was never filed gets a page that says which there are", async ({ desk, page }) => {
  const { id } = await revised(desk);
  await desk.go(`/quotes/${id}?revision=7`);
  await expect(desk.main).toContainText(`There is no revision 7 of ${id}`);
  await expect(desk.main).toContainText("There are revisions 1 and 2.");
  await page.getByRole("link", { name: "Open the quote" }).click();
  await expect(desk.sheet).toContainText(ONE.mpn);
});
