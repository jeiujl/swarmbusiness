import { expect, startsWith, test, type Desk, type Page } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** Two reps number their quotes in two browsers. When both reach the same number, both still get their quote out. */

interface Sent {
  id: string;
  createdAt: string;
  events: { at: string }[];
}

/**
 * The server as it is, except that email and the ERP count as set up and answer
 * yes. Just before our quote arrives, the rep at the next desk takes its number.
 */
async function withSomebodyFaster(page: Page): Promise<{ sent: { path: string; body: string }[] }> {
  const sent: { path: string; body: string }[] = [];
  await page.route("**/api/v1/status", async (route) => {
    const answer = await route.fetch();
    const status = await answer.json();
    for (const connection of status.connections ?? []) connection.ready = true;
    await route.fulfill({ response: answer, json: status });
  });
  let first = true;
  await page.route("**/api/v1/quotes", async (route) => {
    if (first) {
      first = false;
      const quote: Sent = route.request().postDataJSON();
      const at = new Date(Date.parse(quote.createdAt) - 60_000).toISOString();
      const theirs = { ...quote, createdAt: at, events: [{ ...quote.events[0], at }] };
      const headers = { Authorization: (await route.request().allHeaders()).authorization };
      await page.request.post("/api/v1/quotes", { data: theirs, headers });
    }
    await route.continue();
  });
  await page.route(/\/api\/v1\/quotes\/Q-\d+\/(send|release)$/, async (route) => {
    const { pathname } = new URL(route.request().url());
    sent.push({ path: pathname, body: route.request().postData() ?? "" });
    await route.fulfill({ json: { erp: { status: "delivered" } } });
  });
  return { sent };
}

async function openFiledQuote(desk: Desk, page: Page): Promise<string> {
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
  return /Q-\d+/.exec(page.url())![0];
}

test.beforeEach(({ problems }) => problems.allow(/409/));

test("sending goes on under the next free number, which is then the number everywhere", async ({ desk, page }) => {
  const { sent } = await withSomebodyFaster(page);
  await desk.goWithKey("/");
  const old = await openFiledQuote(desk, page);
  await page.getByRole("button", { name: "Email it" }).click();
  const dialog = desk.dialog(startsWith("Email quote"));
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Somebody else has this number");
  await dialog.getByRole("button", { name: "Renumber and send" }).click();
  await expect(dialog).toBeHidden();

  await expect(page).not.toHaveURL(new RegExp(old));
  const [now] = /Q-\d+/.exec(page.url())!;
  await expect(page).toHaveTitle(new RegExp(now));
  await expect(desk.main.getByRole("heading", { level: 1 }).first()).toHaveText(`Quote ${now}`);
  await expect(desk.sheet).toContainText(now);
  await expect(desk.sheet).not.toContainText(old);
  expect(sent).toHaveLength(1);
  expect(sent[0].path).toContain(now);
  expect(sent[0].body).toContain(now);
  expect(sent[0].body).not.toContain(old);

  await page.reload();
  await desk.ready();
  await expect(desk.main).toContainText("Sent to the customer");
  // An address someone kept still leads to it.
  await desk.go(`/quotes/${old}`);
  await expect(desk.main.getByRole("heading", { level: 1 }).first()).toHaveText(`Quote ${now}`);
});

test("releasing goes on under the next free number as well", async ({ desk, page }) => {
  const { sent } = await withSomebodyFaster(page);
  await desk.goWithKey("/");
  const old = await openFiledQuote(desk, page);
  await page.getByRole("button", { name: startsWith("ERP file") }).click();
  await page.getByRole("menuitem", { name: startsWith("Send to the ERP") }).click();
  await desk.toast("Nothing was sent to the ERP").getByRole("button", { name: "Renumber and send" }).click();
  await expect(desk.toast("1 order sent to the ERP")).toBeVisible();
  const [now] = /Q-\d+/.exec(page.url())!;
  expect(now).not.toBe(old);
  expect(sent.map(({ path }) => path)).toEqual([`/api/v1/quotes/${now}/release`]);
  await expect(desk.main.getByRole("heading", { level: 1 }).first()).toHaveText(`Quote ${now}`);
});
