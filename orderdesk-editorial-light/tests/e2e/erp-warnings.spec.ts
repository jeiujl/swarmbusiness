import { expect, startsWith, test, type Desk, type Page } from "./support/app";
import { letItSend } from "./support/server";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** The ERP may have an order that should not be there. Whoever is at the desk hears it, and it stays until they put it away. */

const TAKEN = "The ERP has revision 1 as SO-31. Revision 2 replaced it. Take it back or change it there.";

/** The answers of the server as they are, with something to look up in the ERP. */
async function warnOnFiling(page: Page) {
  const told: { events: { kind: string }[] }[] = [];
  await page.route("**/api/v1/quotes", async (route) => {
    told.push(route.request().postDataJSON());
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), warnings: [TAKEN] } });
  });
  return told;
}

async function fileQuote(desk: Desk, page: Page): Promise<string> {
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
  return /Q-\d+/.exec(page.url())![0];
}

async function sendToErp(page: Page) {
  await page.getByRole("button", { name: startsWith("ERP file") }).click();
  await page.getByRole("menuitem", { name: startsWith("Send to the ERP") }).click();
}

async function lose(desk: Desk, page: Page) {
  await page.getByRole("button", { name: "More to do with this quote" }).click();
  await page.getByRole("menuitem", { name: "Mark as lost" }).click();
  const dialog = desk.dialog(startsWith("Why did we lose"));
  await dialog.getByRole("radio", { name: startsWith("Price") }).check();
  await dialog.getByRole("button", { name: "Mark as lost" }).click();
}

test("sending a quote to the ERP says what else to look up there, until it is put away", async ({ desk, page, problems }) => {
  problems.allow(/502/);
  await letItSend(page);
  await warnOnFiling(page);
  // This time the ERP takes nothing. The order of before is there all the same.
  await page.route("**/release", (route) =>
    route.fulfill({ status: 502, json: { code: "service-refused", detail: "The ERP answered 422." } }),
  );
  await desk.goWithKey("/");
  const id = await fileQuote(desk, page);
  await sendToErp(page);
  const notice = desk.toast("Look in the ERP");
  await expect(notice).toContainText(`Quote ${id}: ${TAKEN}`);
  await expect(desk.toast("Nothing was sent to the ERP")).toBeVisible();

  await page.clock.runFor(60_000);
  await expect(desk.toast("Nothing was sent to the ERP")).toBeHidden();
  await expect(notice).toBeVisible();

  await notice.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice).toBeHidden();
});

test("a lost quote is lost on the server too, and what the ERP may have is said", async ({ desk, page, problems }) => {
  problems.allow(/409/);
  await letItSend(page);
  await desk.goWithKey("/");
  await fileQuote(desk, page);
  await sendToErp(page);
  // Another test may have used the number up.
  const renumber = page.getByRole("button", { name: "Renumber and send" });
  const sent = desk.toast("1 order sent to the ERP");
  await expect(renumber.or(sent)).toBeVisible();
  if (await renumber.isVisible()) await renumber.click();
  await expect(sent).toBeVisible();
  const [id] = /Q-\d+/.exec(page.url())!;

  const told = await warnOnFiling(page);
  await lose(desk, page);
  await expect(desk.toast("Look in the ERP")).toContainText(TAKEN);
  // The server has it now, so there is nothing here to take back.
  const done = desk.toast(`Quote ${id} marked as lost`);
  await expect(done).toBeVisible();
  await expect(done.getByRole("button", { name: "Undo" })).toHaveCount(0);
  expect(told).toHaveLength(1);
  expect(told[0].events.map(({ kind }) => kind)).toContain("lost");
});

test("a lost quote that the server does not have stays here, and can be taken back", async ({ desk, page, problems }) => {
  // It has no quote with that number, or somebody else's.
  problems.allow(/404|409/);
  await letItSend(page);
  await desk.goWithKey("/");
  const id = await fileQuote(desk, page);
  await lose(desk, page);
  await desk.toast(`Quote ${id} marked as lost`).getByRole("button", { name: "Undo" }).click();
  await expect(desk.main).toContainText("The customer has not seen it yet");
});

test("a server that cannot be told about a lost quote is no secret", async ({ desk, page, problems }) => {
  problems.allow(/503/);
  await letItSend(page);
  await desk.goWithKey("/");
  const id = await fileQuote(desk, page);
  await page.route(`**/api/v1/quotes/${id}`, (route) =>
    route.fulfill({ status: 503, json: { code: "database-unavailable", detail: "The database did not answer." } }),
  );
  await lose(desk, page);
  await expect(desk.toast(`Quote ${id} marked as lost`)).toContainText("The server does not know it yet, and may still send it to the ERP.");
});
