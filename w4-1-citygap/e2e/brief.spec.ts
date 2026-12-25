import type { Page } from "@playwright/test";
import * as format from "../src/lib/format";
import { buildBrief } from "../src/lib/report/brief-model";
import { NOTICE } from "./support/app";
import { city, DEMO_NEIGHBORHOOD, DEMO_STOREFRONT, simulatedUse } from "./support/city";
import { expect, test } from "./support/test";

const OTHER_STOREFRONT = city.dataset.vacancies.filter(({ id }) => id !== DEMO_STOREFRONT.id)[0];

async function openBrief(page: Page, id: string) {
  await page.goto(`/brief/${id}`);
  const sheet = page.getByRole("article");
  await expect(sheet.getByRole("heading", { level: 1 })).toContainText(
    city.vacancyById.get(id)?.address ?? "",
  );
  return sheet;
}

async function printedPages(page: Page, paper: "Letter" | "A4"): Promise<number> {
  const pdf = await page.pdf({ format: paper });
  return pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

test("the brief states the best use with the model's figures", async ({ page }) => {
  const sheet = await openBrief(page, DEMO_STOREFRONT.id);
  const grocery = simulatedUse(DEMO_STOREFRONT.id, "grocery");
  await expect(sheet).toContainText("Neighborhood Opportunity Brief");
  await expect(sheet).toContainText(DEMO_NEIGHBORHOOD.name);
  await expect(sheet).toContainText(/small-format grocery is the best/i);
  await expect(sheet).toContainText(format.moneyRange(grocery.revenue.low, grocery.revenue.high));
  await expect(sheet).toContainText(format.money(grocery.capture.unmetCaptured));
  await expect(sheet).toContainText(NOTICE);
});

test("a recipient and a note go on the sheet and are still there after a reload", async ({
  page,
}) => {
  const sheet = await openBrief(page, DEMO_STOREFRONT.id);
  /* On a phone the fields are folded away, so that the sheet itself starts on the first screen. */
  const unfold = page.getByRole("button", { name: "Names and note" });
  if (await unfold.isVisible()) await unfold.click();
  await page.getByLabel("Prepared for").fill("Junction Food Partners");
  await page.getByRole("textbox", { name: /^Note/ }).fill("The rear lane fits a five-ton truck.");
  await expect(sheet).toContainText("Junction Food Partners");
  await page.reload();
  await expect(sheet).toContainText("Junction Food Partners");
  await expect(sheet).toContainText("The rear lane fits a five-ton truck.");

  /* A recipient belongs to one storefront. The next brief must not carry the name along. */
  const other = await openBrief(page, OTHER_STOREFRONT.id);
  await expect(other).not.toContainText("Junction Food Partners");
});

test("the brief prints on one page without the app around it, in day colors at night", async ({
  page,
}) => {
  const sheet = await openBrief(page, DEMO_STOREFRONT.id);
  await page.getByRole("button", { name: "Switch to night map" }).click();
  expect(await printedPages(page, "Letter")).toBe(1);
  expect(await printedPages(page, "A4")).toBe(1);

  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("complementary")).toBeHidden();
  await expect(sheet.getByText(NOTICE)).toBeVisible();
  await expect(sheet).toHaveCSS("color", "rgb(20, 33, 61)");
});

test("the wordiest briefs still print on one page", async ({ page }) => {
  const byLength = city.dataset.vacancies
    .map(({ id }) => ({ id, length: JSON.stringify(buildBrief(city, id)).length }))
    .sort((a, b) => b.length - a.length);
  for (const { id } of byLength.slice(0, 5)) {
    await openBrief(page, id);
    expect(await printedPages(page, "Letter"), id).toBe(1);
  }
});

test("a link to an unknown storefront explains itself and leads back to the map", async ({
  page,
  problems,
}) => {
  problems.allowNotFound();
  await page.goto("/brief/12-nowhere-st");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("no such storefront");
  await page.getByRole("main").getByRole("link", { name: /map/i }).click();
  await expect(page).toHaveURL("/");
});
