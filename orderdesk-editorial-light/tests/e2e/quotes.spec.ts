import { expect, startsWith, test, type Desk } from "./support/app";
import { csvRows } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** The ledger, and the life of a quote after it is filed. */

const rows = (desk: Desk) => desk.main.getByRole("checkbox", { name: /^Select Q-/ });

test("search and filters live in the address, and the CSV matches the view", async ({ desk, page }) => {
  await desk.go("/quotes");
  await expect(rows(desk).first()).toBeVisible();
  const all = await rows(desk).count();

  await desk.main.getByRole("button", { name: startsWith("Won") }).or(desk.main.getByRole("radio", { name: startsWith("Won") })).first().click();
  await expect.poll(() => rows(desk).count()).toBeLessThan(all);
  const won = await rows(desk).count();
  expect(won).toBeGreaterThan(0);

  await page.reload();
  await desk.ready();
  await expect(rows(desk)).toHaveCount(won);

  const { text } = await desk.save(() => page.getByRole("button", { name: /CSV/ }).first().click());
  expect(csvRows(text)).toHaveLength(won);
});

test("a quote opens from the ledger, and Back returns to the same view", async ({ desk, page }) => {
  await desk.go("/quotes");
  const first = desk.main.getByRole("link", { name: /Q-10\d{3}/ }).first();
  const [id] = (await first.innerText()).match(/Q-10\d{3}/) ?? [];
  await first.click();
  await expect(page).toHaveURL(new RegExp(`/quotes/${id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(id!);
  await page.goBack();
  await expect(rows(desk).first()).toBeVisible();
});

test("a filed quote is marked as sent, then won, and keeps its history after a reload", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
  await page.getByRole("button", { name: startsWith("Mark as sent") }).click();
  await expect(desk.main).toContainText("Sent");
  await page.getByRole("button", { name: /won/i }).first().click();
  await expect(desk.main).toContainText("Won");
  await page.reload();
  await desk.ready();
  await expect(desk.main).toContainText("Won");
  await expect(desk.main).toContainText("Renee Kowalczyk");
});

test("a lost quote asks why, and the reason stays with it", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `12 ${PLENTY[0].mpn}`));
  await desk.approve();
  await page.getByRole("button", { name: startsWith("Mark as sent") }).click();
  await page.getByRole("button", { name: /lost/i }).first().click();
  const reason = page.getByRole("textbox", { name: /reason|why/i });
  await reason.fill("Bought it off the truck of a competitor");
  await page.getByRole("button", { name: /lost/i }).last().click();
  await expect(desk.main).toContainText("Bought it off the truck of a competitor");
});

test("a quote number that does not exist gets a helpful page", async ({ desk, page }) => {
  await desk.go("/quotes/Q-99999");
  await expect(desk.main).toContainText("Q-99999");
  await expect(desk.main.getByRole("link", { name: /quotes/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PDF" })).toHaveCount(0);
});
