import type { Page } from "@playwright/test";
import type { VerticalId } from "@/lib/types";
import { INDUSTRY_IDS, ROUTES, VERTICALS, expect, open, test, wording } from "./test";

/* One dropdown turns the whole product from a roofer's into a law firm's. */

async function switchTo(page: Page, id: VerticalId) {
  await page.getByTestId("vertical-switcher").click();
  await page.getByTestId(`vertical-option-${id}`).click();
  await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS[id].shortLabel);
}

/** Every row or card of a kind belongs to this industry, and there is at least one. */
async function belongTo(page: Page, prefix: string, id: VerticalId) {
  const all = page.getByTestId(new RegExp(`^${prefix}-`));
  await expect(all.first()).toHaveAttribute("data-testid", new RegExp(`^${prefix}-${id}_`));
  const ids = await all.evaluateAll((nodes) => nodes.map((node) => node.dataset.testid!));
  expect(ids.filter((testId) => !testId.startsWith(`${prefix}-${id}_`))).toEqual([]);
}

const numbers = (page: Page) => page.getByTestId(/^kpi-/).allInnerTexts();

for (const [i, id] of INDUSTRY_IDS.entries()) {
  const vertical = VERTICALS[id];
  const before = INDUSTRY_IDS.at(i - 1)!;

  test(`switching to ${vertical.label} changes leads, numbers, threads, scripts and prices together`, async ({ page }) => {
    await open(page, ROUTES.overview, before);
    const oldNumbers = await numbers(page);
    expect(oldNumbers.length).toBeGreaterThanOrEqual(4);
    await switchTo(page, id);
    await expect(page.getByTestId("personalize-open")).toContainText(vertical.business.name);
    expect(await numbers(page)).not.toEqual(oldNumbers);

    const goTo = (name: string) =>
      page.getByRole("navigation").getByRole("link", { name: new RegExp(`^${name}`) }).click();
    await test.step("pipeline", async () => {
      await goTo("Pipeline");
      await belongTo(page, "lead-card", id);
      for (const label of Object.values(vertical.stageLabels)) {
        await expect(page.locator("main").getByRole("heading", { name: label, exact: false }).first()).toBeVisible();
      }
    });
    await test.step("contacts", async () => {
      await goTo("Contacts");
      await belongTo(page, "contact-row", id);
    });
    await test.step("inbox", async () => {
      await goTo("Inbox");
      await belongTo(page, "thread-row", id);
    });
    await test.step("call script", async () => {
      await goTo("Call script");
      await expect(page.locator("main")).toContainText(wording(vertical.scripts.pitch[0].say[0]));
      await expect(page.locator("main")).toContainText(wording(vertical.scripts.objections[0].says));
    });
    await test.step("pricing", async () => {
      await goTo("Pricing");
      for (const plan of vertical.pricing.plans) {
        await expect(page.getByTestId(`plan-${plan.id}`)).toContainText(plan.name);
        await expect(page.getByTestId(`plan-${plan.id}`)).toContainText(`$${plan.monthly}`);
      }
    });

    await page.reload();
    await expect(page.getByTestId("vertical-switcher")).toContainText(vertical.shortLabel);
    await open(page, ROUTES.pipeline);
    await belongTo(page, "lead-card", id);
  });
}

test("what was done in one industry is still there after a visit to another", async ({ page }) => {
  await open(page, ROUTES.pipeline, "roofing");
  const newLeads = page.getByTestId("stage-col-new").getByTestId(/^lead-card-/);
  const before = await newLeads.count();
  await newLeads.first().focus();
  await page.keyboard.press("]");
  await expect(newLeads).toHaveCount(before - 1);
  await switchTo(page, "medspa");
  await switchTo(page, "roofing");
  await expect(newLeads).toHaveCount(before - 1);
});

test("the dropdown works with a thumb", { tag: "@touch" }, async ({ page }) => {
  await open(page, ROUTES.overview, "roofing");
  await page.getByTestId("vertical-switcher").tap();
  const option = page.getByTestId("vertical-option-cleaning");
  expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(40);
  await option.tap();
  await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.cleaning.shortLabel);
});
