import { Desk, expect, MORNING, startsWith, test, type Page } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** One rep, two tabs of the same browser. Both are the same desk, so neither may undo what the other did. */

interface Kept {
  quotes: { id: string; customer: { name: string } }[];
}

const kept = (page: Page): Promise<Kept> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("orderdesk-pro") ?? "{}").state);

async function secondTab(page: Page): Promise<Desk> {
  const other = await page.context().newPage();
  await other.clock.install({ time: MORNING });
  return new Desk(other);
}

const quoteOnScreen = async (desk: Desk): Promise<string> => {
  const link = desk.page.getByRole("link", { name: "Open quote" });
  return /Q-\d+/.exec((await link.getAttribute("href")) ?? "")![0];
};

test("two orders approved in two tabs get two numbers, and both quotes stay", async ({ desk, page }) => {
  const other = await secondTab(page);
  // Both are open before either is approved, as they are on a morning with two requests.
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await other.paste(emailFrom(ACCOUNT, `5 ${PLENTY[1].mpn}`));
  await desk.nextStep.click();
  const first = await quoteOnScreen(desk);
  await other.nextStep.click();
  const second = await quoteOnScreen(other);

  expect(second).not.toBe(first);
  const ids = (await kept(page)).quotes.map(({ id }) => id);
  expect(ids).toEqual(expect.arrayContaining([first, second]));
  expect(new Set(ids).size).toBe(ids.length);

  await test.step("each tab lists both without a reload", async () => {
    await desk.page.getByRole("link", { name: "Quotes", exact: true }).first().click();
    await expect(desk.main).toContainText(first);
    await expect(desk.main).toContainText(second);
  });
  await test.step("and so does a tab opened afterwards", async () => {
    await other.go("/quotes");
    await expect(other.main).toContainText(first);
    await expect(other.main).toContainText(second);
  });
});

test("what the other tab does leaves a half-typed field, its dialog and the document alone", async ({ desk, page }) => {
  const other = await secondTab(page);
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}\n3 ${PLENTY[1].mpn}`));
  await desk.row(1).click();
  await desk.press("e");
  const editor = page.getByRole("group", { name: startsWith("Edit line") });
  const quantity = editor.getByRole("spinbutton", { name: "Quantity" });
  await quantity.fill("17");
  const address = page.url();
  const where = await editor.boundingBox();

  await other.paste(emailFrom(ACCOUNT, `5 ${PLENTY[2].mpn}`));
  await other.nextStep.click();
  const id = await quoteOnScreen(other);
  await page.waitForFunction((id) => localStorage.getItem("orderdesk-pro")!.includes(id), id);

  await expect(quantity).toBeFocused();
  await expect(quantity).toHaveValue("17");
  expect(page.url()).toBe(address);
  expect(await editor.boundingBox()).toEqual(where);
  await editor.getByRole("button", { name: startsWith("Save") }).click();
  await expect(desk.row(1)).toContainText("17");
  expect((await kept(page)).quotes.map((quote) => quote.id)).toContain(id);
});

test("a seeded order approved in one tab is a quote in the other", async ({ desk, page }) => {
  await desk.go("/inbox");
  const other = await secondTab(page);
  await other.go("/rfq/RFQ-2041");
  await other.reviewed();
  await other.nextStep.click();
  await expect(other.page.getByRole("link", { name: "Open quote" })).toBeVisible();
  const id = await quoteOnScreen(other);
  await desk.page.getByRole("link", { name: "Quotes", exact: true }).first().click();
  await expect(desk.main).toContainText(id);
});
