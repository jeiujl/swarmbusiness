import { RFQS } from "@/data/rfqs";
import { expect, startsWith, test, type Desk } from "./support/app";
import { item, PLENTY } from "./support/world";

/** The day's requests: finding them, handing them on, setting them aside. */

const TODAY = RFQS.filter((rfq) => rfq.daysAgo === 0 && !rfq.quoted);
const MINE = TODAY.filter((rfq) => rfq.owner === "renee");

/** Every row has a checkbox named after its subject. */
const rows = (desk: Desk) => desk.main.getByRole("checkbox", { name: /^Select (?!all)/ });
const rowOf = (desk: Desk, subject: string) => desk.main.getByRole("checkbox", { name: `Select ${subject}`, exact: true });

async function showEverything(desk: Desk) {
  await desk.go("/inbox");
  await desk.tab("State", "All").click();
  await desk.filter("Owner", "Everyone");
  await expect(rows(desk)).toHaveCount(RFQS.length);
}

test("the inbox opens on what I have to do now, and says so in words", async ({ desk, page }) => {
  await desk.go("/inbox");
  await expect(page.locator('[data-tour="triage"]')).toContainText(/\d/);
  await expect(rowOf(desk, MINE[0].subject)).toBeVisible();
  for (const other of TODAY.filter((rfq) => rfq.owner !== "renee")) {
    await expect(rowOf(desk, other.subject)).toHaveCount(0);
  }
});

test("search and filters live in the address: reload keeps them, Back returns to them", async ({ desk, page }) => {
  const [target] = MINE;
  await showEverything(desk);

  await desk.press("/");
  await page.keyboard.type(target.from.name);
  await expect(rowOf(desk, target.subject)).toBeVisible();
  await expect.poll(() => rows(desk).count()).toBeLessThan(RFQS.length);
  const found = await rows(desk).count();
  await expect(page).toHaveURL(/\?.*=/);

  await page.reload();
  await desk.ready();
  await expect(rows(desk)).toHaveCount(found);

  await desk.main.getByRole("link", { name: new RegExp(target.subject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).first().click();
  await expect(page).toHaveURL(`/rfq/${target.id}`);
  await page.goBack();
  await expect(rows(desk)).toHaveCount(found);
});

test("a part number finds requests that asked for it in other words", async ({ desk, page }) => {
  const [rfq, line] = RFQS.flatMap((rfq) => rfq.expected.lines.map((line) => [rfq, line] as const)).find(
    ([rfq, line]) =>
      !rfq.quoted &&
      line.skuId &&
      !line.traits?.length &&
      !rfq.body.toLowerCase().includes(item(line.skuId).mpn.toLowerCase()),
  )!;
  await showEverything(desk);
  await desk.press("/");
  await page.keyboard.type(item(line.skuId!).mpn);
  await expect(rowOf(desk, rfq.subject)).toBeVisible();
});

test("filters narrow the list one after another, and clear in one go", async ({ desk }) => {
  await showEverything(desk);
  await desk.filter("Came as", "PDF");
  const pdfs = await rows(desk).count();
  expect(pdfs).toBeGreaterThan(0);
  expect(pdfs).toBeLessThan(RFQS.length);
  await desk.filter("Value", "Over $1,000");
  await expect.poll(() => rows(desk).count()).toBeLessThan(pdfs);
  await desk.main.getByRole("button", { name: "Clear filters" }).click();
  await expect.poll(() => rows(desk).count()).toBeGreaterThan(pdfs);
});

test("a set of filters is saved under a name and comes back with one click", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.filter("Came as", "Email");
  const shown = await rows(desk).count();
  const views = desk.main.getByRole("button", { name: startsWith("Views") });
  await views.click();
  await desk.dialog("Views").getByRole("textbox", { name: "Save these filters as" }).fill("Only mail");
  await desk.press("enter");
  await expect(desk.dialog("Views")).toBeHidden();

  await desk.go("/inbox");
  await desk.main.getByRole("button", { name: startsWith("Views") }).click();
  await desk.dialog("Views").getByRole("button", { name: startsWith("Only mail") }).click();
  await expect(page).toHaveURL(/channel=email/);
  await expect(rows(desk)).toHaveCount(shown);
});

test("the list is worked from the keyboard", async ({ desk, page }) => {
  await desk.go("/inbox");
  await expect(rows(desk).first()).toBeVisible();
  const count = await rows(desk).count();
  const checked = desk.main.getByRole("checkbox", { name: /^Select (?!all)/, checked: true });

  await desk.press("j");
  await desk.press("x");
  await expect(checked).toHaveCount(1);
  await desk.press("shift+a");
  await expect(checked).toHaveCount(count);
  await desk.press("esc");
  await expect(checked).toHaveCount(0);
  await desk.press("enter");
  await expect(page).toHaveURL(/\/rfq\/RFQ-\d+/);
});

test("a request is handed to someone else, and taken back", async ({ desk, page }) => {
  const { subject } = MINE[0];
  await desk.go("/inbox");
  await rowOf(desk, subject).check();
  await page.getByRole("button", { name: startsWith("Assign to") }).click();
  await page.getByRole("menuitemradio", { name: startsWith("Tomas Reyes") }).click();
  await expect(rowOf(desk, subject)).toHaveCount(0);
  await desk.toast(/Tomas/).getByRole("button", { name: "Undo" }).click();
  await expect(rowOf(desk, subject)).toBeVisible();
});

test("something that is not a request is set aside, and brought back", async ({ desk, page }) => {
  const { subject } = MINE[0];
  await desk.go("/inbox");
  await rowOf(desk, subject).check();
  await page.getByRole("button", { name: "Not a request" }).click();
  await expect(rowOf(desk, subject)).toHaveCount(0);
  await desk.toast(/./).getByRole("button", { name: "Undo" }).first().click();
  await expect(rowOf(desk, subject)).toBeVisible();
});

test("a subject too long for its column ends in dots, on a request somebody pasted as well", async ({ desk }) => {
  const subject = "Panel schedule and everything else for the second floor of the annex";
  await desk.go("/");
  await desk.paste(`From: Sam <sam@example.com>\nSubject: ${subject}\n\n4 ${PLENTY[0].mpn}`);
  await desk.go("/inbox");
  const title = desk.main.getByRole("button", { name: subject });
  await expect(title).toBeVisible();
  const cut = await title.evaluate((el) => ({ tooLong: el.scrollWidth > el.clientWidth, dots: getComputedStyle(el).textOverflow }));
  expect(cut).toEqual({ tooLong: true, dots: "ellipsis" });
});

test("what somebody without an account pays has one name in the inbox, the run and on the order", async ({ desk, page }) => {
  const words = /counter pricing, due on receipt/i;
  await desk.go("/");
  await desk.paste(`4 ${PLENTY[0].mpn}\n6 ${PLENTY[1].mpn}`);
  await expect(desk.main).toContainText(words);
  await desk.go("/inbox");
  const row = desk.main.getByRole("row").filter({ hasText: "Unknown sender" });
  await expect(row).toContainText(words);
  await row.getByRole("checkbox").check();
  await page.getByRole("group", { name: "Selected requests" }).getByRole("button", { name: startsWith("Run") }).click();
  await expect(desk.main.getByRole("heading", { level: 2, name: startsWith("1 request read in") })).toBeVisible();
  await desk.press("enter");
  await expect(desk.main.getByRole("heading", { level: 2, name: "No order is ticked" })).toBeVisible();
  await expect(desk.main).toContainText(words);
});
