import { expect, startsWith, test, type Desk } from "./support/app";
import { csvRows, unzip } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY, priceUnderFloor, SHORT } from "./support/world";

/** Many requests in one sitting: read, decide, approve, done. */

const [EASY, CHEAP] = PLENTY;
const LOW = priceUnderFloor(CHEAP, 20);
const JOB = "Harborline tower";

/** Three requests that were not there before: one plain, one short, one at a price we cannot take. */
const THREE = [`12 ${EASY.mpn}`, `2 ${SHORT.mpn}`, `20 ${CHEAP.mpn} @ ${LOW}`];

async function startRun(desk: Desk, requests = THREE) {
  for (const lines of requests) await desk.paste(emailFrom(ACCOUNT, `For ${JOB}\n${lines}`));
  await desk.go("/inbox");
  await desk.main.getByRole("searchbox").fill(JOB);
  await expect(desk.main.getByRole("checkbox", { name: startsWith("Select ") })).toHaveCount(4);
  await desk.main.getByRole("checkbox", { name: "Select all shown" }).check();
  await desk.page.getByRole("group", { name: "Selected requests" }).getByRole("button", { name: startsWith("Run") }).click();
  await expect(heading(desk, "3 requests read in")).toBeVisible();
}

const heading = (desk: Desk, words: string) => desk.main.getByRole("heading", { level: 2, name: startsWith(words) });
const ANSWERS = { name: "Answers" };
/** Their message stands beside the question, and has a heading of its own. */
const question = (desk: Desk) =>
  desk.main
    .getByRole("article")
    .filter({ has: desk.page.getByRole("group", ANSWERS) })
    .getByRole("heading", { level: 2 });
const answers = (desk: Desk) => desk.main.getByRole("group", ANSWERS).getByRole("button");

test("requests picked in the inbox go from read to filed without leaving the keyboard", async ({ desk, page }) => {
  await startRun(desk);
  await expect(page.getByRole("list", { name: "Requests in this run" }).getByRole("listitem")).toHaveCount(3);
  await expect(desk.main.getByRole("button", { name: "Answer 2 questions" })).toBeVisible();

  await desk.press("enter");
  await expect(question(desk)).toContainText(SHORT.mpn);
  await desk.press("enter");
  await expect(question(desk)).toContainText(CHEAP.mpn);
  await expect(answers(desk).first()).toContainText("Hold at");
  await desk.press("enter");
  await expect(desk.main).toContainText("Held at");

  await desk.press("enter");
  await expect(heading(desk, "3 orders ready to go out")).toBeVisible();
  await desk.press("mod+enter");
  await expect(heading(desk, "3 quotes filed in")).toBeVisible();
  await expect(desk.main).toContainText("Nothing is left from this run.");

  const quotes = page.getByRole("table", { name: "Quotes filed in this run" }).getByRole("link");
  const ids = (await quotes.allInnerTexts()).sort();
  expect(ids).toHaveLength(3);
  const zip = await desk.save(() => page.getByRole("button", { name: "All quotes as PDFs" }).click());
  expect(unzip(zip.bytes).map(({ name }) => name.split(" ")[0]).sort()).toEqual(ids);
  const erp = await desk.save(() => page.getByRole("button", { name: "Download the ERP file" }).click());
  expect([...new Set(csvRows(erp.text).map((row) => row.Quote))].sort()).toEqual(ids);
});

test("an answer can be taken back, and leaving halfway keeps the others", async ({ desk, page }) => {
  await startRun(desk);
  await desk.press("enter");
  const first = await question(desk).innerText();
  await desk.press("enter");
  await expect(question(desk)).not.toHaveText(first);
  await desk.press("u");
  await expect(question(desk)).toHaveText(first);
  await desk.press("enter");
  const second = await question(desk).innerText();

  await page.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page).toHaveURL(/\/inbox$/);
  await desk.toast("You left the run").getByRole("button", { name: "Carry on" }).click();
  await expect(question(desk)).toHaveText(second);
});

test("a whole group of questions is settled at once, after a look at what that means", async ({ desk, page }) => {
  const [plain, short, cheap] = THREE;
  await startRun(desk, [plain, short, `3 ${SHORT.mpn}\n${cheap}`]);
  await desk.press("enter");
  await desk.press("shift+a");
  const dialog = desk.dialog("Short or late");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Accept 2" }).click();
  await expect(question(desk)).toContainText(CHEAP.mpn);

  await page.getByRole("button", { name: startsWith("Approve the 2 that are ready") }).click();
  await expect(heading(desk, "2 orders ready to go out")).toBeVisible();
  await expect(desk.main).toContainText("Still open");
});

test("an order that is left out stays in the inbox", async ({ desk, page }) => {
  await startRun(desk);
  await desk.press("enter");
  await desk.main.getByRole("button", { name: startsWith("Approve the 1 that is ready") }).click();
  await page.getByRole("button", { name: "Answer", exact: true }).first().click();
  await expect(question(desk)).toContainText(SHORT.mpn);
  await desk.press("x");
  await desk.press("mod+enter");
  await expect(page.getByRole("table", { name: "Orders ready to approve" })).toBeVisible();
});

test("everything that is new this morning goes through in one run", async ({ desk, page }) => {
  await desk.go("/inbox");
  await page.getByRole("link", { name: "Run everything that is new" }).click();
  await expect(desk.main.getByRole("heading", { level: 2, name: /^\d+ requests? read in/ })).toBeVisible();
  const requests = await page.getByRole("list", { name: "Requests in this run" }).getByRole("listitem").count();
  await desk.press("enter");

  // Take the suggestion for every group of questions, the ones to look at included.
  const next = desk.main.getByRole("button", { name: startsWith("Accept all in") });
  while ((await next.count()) > 0) {
    await next.first().click();
    const dialog = page.getByRole("dialog");
    for (const box of await dialog.getByRole("checkbox").all()) await box.check();
    await dialog.getByRole("button", { name: startsWith("Accept ") }).click();
    await expect(dialog).toBeHidden();
  }

  await desk.main.getByRole("button", { name: /^(Go to approval|Approve the \d+)/ }).click();
  const ready = page.getByRole("table", { name: "Orders ready to approve" }).getByRole("row");
  const orders = (await ready.count()) - 1;
  expect(orders).toBeGreaterThan(requests / 2);
  await desk.press("mod+enter");
  await expect(heading(desk, `${orders} quotes filed in`)).toBeVisible();
});
