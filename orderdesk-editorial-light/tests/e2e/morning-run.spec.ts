import { expect, startsWith, test, type Desk, type Page } from "./support/app";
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

/** A run with these requests, at its first question. Enter counts once everything has been read. */
async function runOf(desk: Desk, ids: string) {
  await desk.go(`/inbox/run?ids=${ids}`);
  await expect(desk.main.getByRole("heading", { level: 2, name: / read in / })).toBeVisible();
  await desk.press("enter");
}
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

  const onwards = desk.main.getByRole("button", { name: /^Approve the \d+/ });
  const canGo = (await onwards.innerText()).match(/\d+/)![0];
  await onwards.click();
  const ready = page.getByRole("table", { name: "Orders ready to approve" }).getByRole("row");
  expect((await ready.count()) - 1).toBeGreaterThan(requests / 2);
  // One from somebody without an account waits for a tick by hand.
  // So does one that may still lack most of what they want.
  const orders = await ready.getByRole("checkbox", { name: startsWith("Approve "), checked: true }).count();
  expect(orders).toBe((await ready.count()) - 3);
  await expect(ready.filter({ hasText: "No account on file" }).getByRole("checkbox")).not.toBeChecked();
  await expect(ready.filter({ hasText: "may be most of the order" }).getByRole("checkbox")).not.toBeChecked();
  // One number: what the step before said, the heading, the button and the ticks.
  expect(canGo).toBe(String(orders));
  await expect(heading(desk, `${orders} orders ready to go out`)).toBeVisible();
  await expect(desk.main).toContainText("2 more are not ticked, for the reason below each.");
  await expect(page.getByRole("button", { name: startsWith(`Approve ${orders} orders`) })).toBeEnabled();
  await desk.press("mod+enter");
  await expect(heading(desk, `${orders} quotes filed in`)).toBeVisible();
  await expect(desk.main).toContainText("2 orders not ticked at approval");
  await expect(desk.main).not.toContainText("nothing we carry");
});

test("an opened order adds up to its total, freight and tax included", async ({ desk, page }) => {
  await startRun(desk);
  await desk.press("enter");
  await desk.main.getByRole("button", { name: startsWith("Approve the 1 that is ready") }).click();
  const table = page.getByRole("table", { name: "Orders ready to approve" });
  await table.getByRole("button", { expanded: false }).click();
  const amounts = (words: string) => [...words.matchAll(/\$([\d,]+\.\d\d)/g)].map(([, figure]) => Number(figure.replace(/,/g, "")));
  const inside = table.getByRole("list").filter({ visible: true });
  await expect(inside).toContainText("Our truck");
  const parts = amounts(await inside.innerText());
  const total = amounts(await table.getByRole("row").nth(1).innerText()).at(-1)!;
  expect(parts.length).toBeGreaterThan(2);
  expect(parts.reduce((sum, amount) => sum + amount, 0)).toBeCloseTo(total, 2);
});

test("a message that never had a line has no parts in it, wherever the run speaks of it", async ({ desk, page }) => {
  await desk.go("/inbox/run?ids=RFQ-2030,RFQ-2042");
  const list = page.getByRole("list", { name: "Requests in this run" });
  await expect(list.getByRole("listitem").filter({ hasText: "LED program" })).toContainText("No parts in it");
  // Every line of it is settled, and it does not go out by itself all the same.
  await expect(list.getByRole("listitem").filter({ hasNotText: "LED program" })).toContainText("On credit hold");
  await desk.press("enter");
  await expect(desk.main).toContainText(/We read \d+ lines, and none of them asks us for a part\./);
  await desk.press("mod+enter");
  await expect(desk.main.getByRole("listitem").filter({ hasText: "LED program" })).toContainText("No parts in it");
  await expect(desk.main).not.toContainText("Every line is left off");
});

test("the same as last time, but double the wire: the changed count is looked at before it goes along", async ({ desk, page }) => {
  await runOf(desk, "RFQ-2034");
  await expect(answers(desk).first()).toContainText("What they ordered on");
  await desk.press("enter");
  await expect(desk.main).toContainText("They also wrote: but double the wire");
  const wire = page.getByRole("spinbutton", { name: "How many TSTAT-18-5-250" });
  await expect(wire).toHaveValue("4");
  await expect(wire).toHaveAccessibleDescription(/Changed from 2/);

  await desk.press("enter");
  await expect(wire).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(wire).toBeHidden();
  await desk.go("/rfq/RFQ-2034");
  await expect(desk.main.locator("[data-line-row]").filter({ hasText: "TSTAT-18-5-250" })).toContainText("4 ");
});

test("the same form over the order stops at the changed count too", async ({ desk, page }) => {
  await desk.go("/rfq/RFQ-2034");
  await desk.main.getByRole("button", { name: startsWith("Same as Q-10424") }).first().click();
  const wire = page.getByRole("spinbutton", { name: "How many TSTAT-18-5-250" });
  await expect(wire).toHaveValue("4");
  await page.keyboard.press("Enter");
  await expect(wire).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(wire).toBeHidden();
  await expect(desk.main.locator("[data-line-row]").filter({ hasText: "TSTAT-18-5-250" })).toContainText("4 ");
});

test("Enter does not answer for a manager, and says so", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.switchTo("Dale Brandt");
  await runOf(desk, "RFQ-2050");
  while (!(await question(desk).innerText()).includes("asks to sell")) {
    await desk.press("j");
    await page.waitForTimeout(100);
  }
  const asked = await question(desk).innerText();
  await desk.press("enter");
  await expect(page.getByText("Press the number of your answer.")).toBeVisible();
  await expect(question(desk)).toHaveText(asked);
});

test("an account on credit hold is not ticked, and goes out once somebody ticks it", async ({ desk, page }) => {
  // A text somebody dictated, with nothing in it to ask about.
  await runOf(desk, "RFQ-2030");
  const held = page.getByRole("table", { name: "Orders ready to approve" }).getByRole("row").filter({ hasText: "On credit hold" });
  await expect(held.getByRole("checkbox")).not.toBeChecked();
  await expect(heading(desk, "No order is ticked")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeDisabled();
  await held.getByRole("checkbox").check();
  await expect(heading(desk, "1 order ready to go out")).toBeVisible();
  await page.getByRole("button", { name: startsWith("Approve 1 order") }).click();
  await expect(heading(desk, "1 quote filed in")).toBeVisible();
});

test("what an account writes without parts stays in the inbox, and is not swept up with the rest", async ({ desk, page }) => {
  await runOf(desk, "RFQ-2033,RFQ-2042");
  await expect(answers(desk).first()).toContainText("Write back");
  await expect(page.getByRole("button", { name: "Accept all in No parts in the message" })).toHaveCount(0);
  await desk.press("j");
  await expect(answers(desk).first()).toContainText("It is not a request");
});

/** Goes down the questions until the one on screen says this. */
async function goTo(desk: Desk, words: string) {
  const asked = desk.main.getByRole("article").filter({ has: desk.page.getByRole("group", ANSWERS) });
  await expect(async () => {
    if (!(await asked.innerText()).includes(words)) await desk.page.keyboard.press("j");
    await expect(asked).toContainText(words, { timeout: 300 });
  }).toPass();
}

const ownPrice = (desk: Desk) => desk.main.getByRole("group", ANSWERS).getByRole("spinbutton");

test("a price of their own under the floor goes to the manager, and nothing says that it did not", async ({ desk, page }) => {
  await runOf(desk, "RFQ-2049");
  await goTo(desk, "12/2 romex");
  const floor = (await desk.main.getByRole("article").last().innerText()).match(/Our floor is \$([\d.]+)/)![1];
  const low = (Number(floor) - 2).toFixed(2);
  await ownPrice(desk).fill(low);
  await page.keyboard.press("Enter");
  await expect(heading(desk, `Why sell at $${low}?`)).toBeFocused();
  await expect(page.getByText("is not saved")).toHaveCount(0);

  // It waits for a reason, so it does not go along by itself, and going back finds it again.
  await page.keyboard.press("j");
  await expect(page.getByText("Choose a reason first, or go back to the question.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ownPrice(desk)).toHaveValue(low);
  await ownPrice(desk).press("Enter");
  await page.keyboard.press("1");
  await expect(desk.main).toContainText(`Asked for $${low}`);
  await expect(page.getByText("is not saved")).toHaveCount(0);
});

test("a price that never got its reason is not saved, and that is said", async ({ desk, page }) => {
  await desk.go("/inbox");
  await page.getByRole("link", { name: "Run everything that is new" }).click();
  await expect(desk.main.getByRole("heading", { level: 2, name: / read in / })).toBeVisible();
  await desk.press("enter");
  await goTo(desk, "12/2 romex");
  await ownPrice(desk).fill("1");
  await page.keyboard.press("Enter");
  await expect(heading(desk, "Why sell at $1.00?")).toBeFocused();
  await page.goBack();
  await expect(desk.toast("$1.00 is not saved")).toBeVisible();
});

test("Enter takes the suggestion after a click on the question that is open already", async ({ desk }) => {
  await startRun(desk);
  await desk.press("enter");
  await expect(question(desk)).toContainText(SHORT.mpn);
  await desk.main.getByRole("navigation", { name: "Questions" }).locator("[aria-current]").click();
  await expect(question(desk)).toBeFocused();
  await desk.press("enter");
  await expect(question(desk)).toContainText(CHEAP.mpn);
});

test("the window of the run stands still while a question comes into view", async ({ desk, page }) => {
  await desk.go("/inbox/run");
  await page.getByRole("button", { name: /^Answer \d+ questions?/ }).click();
  await expect(page.getByRole("region", { name: "Their message" })).toBeVisible();
  expect(await desk.main.evaluate((main) => main.scrollHeight - main.clientHeight), "Only its columns scroll").toBe(0);
});

test("the bar offers Enter only where Enter answers", async ({ desk }) => {
  const offered = (words: string) => desk.main.getByText(words, { exact: true });
  await desk.go("/inbox");
  await desk.switchTo("Dale Brandt");
  await runOf(desk, "RFQ-2050");
  await expect(offered("our suggestion")).toBeVisible();
  await goTo(desk, "asks to sell");
  await expect(offered("our suggestion")).toHaveCount(0);
});

test("the search for another item starts with their words picked, so the first letter takes their place", async ({ desk, page }) => {
  await startRun(desk);
  await desk.press("enter");
  await expect(question(desk)).toContainText(SHORT.mpn);
  await desk.press("s");
  const field = page.getByRole("combobox", { name: "Item" });
  await expect(field).not.toHaveValue("");
  await page.keyboard.type("romex");
  await expect(field).toHaveValue("romex");
});

test("a whole group goes through by keys, and the keyboard lands on the next question", async ({ desk, page }) => {
  const [plain, , cheap] = THREE;
  await startRun(desk, [plain, `2 ${SHORT.mpn}`, `3 ${SHORT.mpn}\n${cheap}`]);
  await desk.press("enter");
  await expect(question(desk)).toContainText(SHORT.mpn);
  await desk.press("shift+a");
  await expect(desk.dialog("Short or late").getByRole("checkbox").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(question(desk)).toContainText(CHEAP.mpn);
  await expect(question(desk)).toBeFocused();
});

test("going back up the list with Tab never puts the focus under its head", async ({ desk, page }) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await desk.go("/inbox");
  await page.getByRole("link", { name: "Run everything that is new" }).click();
  await expect(desk.main.getByRole("heading", { level: 2, name: / read in / })).toBeVisible();
  await desk.press("enter");
  const list = desk.main.getByRole("navigation", { name: "Questions" });
  const entries = await list.getByRole("button").count();
  await list.getByRole("button").last().focus();
  for (let i = entries - 1; i > 0; i--) {
    await page.keyboard.press("Shift+Tab");
    const covered = await list.evaluate((nav) => {
      const head = nav.querySelector("[role=status]")!.parentElement!.getBoundingClientRect();
      const at = document.activeElement!;
      return nav.contains(at) && at.getBoundingClientRect().top < head.bottom - 1 ? at.textContent : null;
    });
    expect(covered).toBeNull();
  }
});

test("nothing on the way to an answer is cut off: a rival's table, and the button under a long list", async ({ desk, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await desk.go("/inbox");
  await desk.switchTo("Dale Brandt");
  await runOf(desk, "RFQ-2047");
  const message = desk.main.getByRole("region", { name: "Their message" });
  const table = message.locator(".table").first();
  await expect(table).toBeVisible();
  expect(await table.evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth)).toBe(0);

  await runOf(desk, "RFQ-2034");
  await desk.press("enter");
  const add = desk.main.getByRole("button", { name: startsWith("Add 6 lines") });
  const inView = () => add.evaluate((el) => {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return [top + 1, bottom - 1].every((y) => el.contains(document.elementFromPoint((left + right) / 2, y)));
  });
  expect(await inView()).toBe(true);
  // A count reached with Tab does not hide under the button that stays in view.
  const counts = desk.main.getByRole("spinbutton");
  await page.setViewportSize({ width: 1440, height: 640 });
  await counts.first().focus();
  for (let i = 1; i < (await counts.count()); i++) {
    await page.keyboard.press("Tab");
    expect(await counts.nth(i).evaluate((el) => {
      const { left, top, bottom } = el.getBoundingClientRect();
      return [top + 1, bottom - 1].every((y) => document.elementFromPoint(left + 20, y) === el);
    })).toBe(true);
    expect(await inView()).toBe(true);
  }
});

for (const [way, go] of [
  ["Leave", (page: Page) => page.getByRole("button", { name: "Leave", exact: true }).click()],
  ["the back button", (page: Page) => page.goBack()],
  ["a reload", (page: Page) => page.reload()],
] as const) {
  test(`a price typed in the run is kept by ${way}`, async ({ desk, page }) => {
    await desk.go("/inbox");
    await runOf(desk, "RFQ-2049");
    const field = page.getByRole("group", ANSWERS).getByRole("spinbutton");
    await expect(async () => {
      if (!(await field.isVisible())) await page.keyboard.press("j");
      await expect(field).toBeVisible({ timeout: 300 });
    }).toPass();
    await field.fill("900");
    await go(page);
    await page.waitForLoadState();
    await desk.go("/rfq/RFQ-2049");
    await expect(desk.main).toContainText("$900.00");
  });

  test(`counts changed on their last order are kept by ${way}`, async ({ desk, page }) => {
    await desk.go("/inbox");
    await runOf(desk, "RFQ-2034");
    await expect(answers(desk).first()).toContainText("What they ordered on");
    await desk.press("enter");
    await page.getByRole("spinbutton", { name: "How many TSTAT-18-5-250" }).fill("7");
    await go(page);
    await page.waitForLoadState();
    await desk.go("/rfq/RFQ-2034");
    await expect(desk.main.locator("[data-line-row]").filter({ hasText: "TSTAT-18-5-250" })).toContainText("7 ");
  });
}
