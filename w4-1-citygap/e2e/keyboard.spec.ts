import type { Locator, Page } from "@playwright/test";
import { openMap } from "./support/app";
import { DEMO_STOREFRONT } from "./support/city";
import { expect, test } from "./support/test";

/** Presses Tab until the control has focus, and fails when it is not reached. */
async function tabTo(page: Page, target: Locator, limit = 60): Promise<void> {
  for (let presses = 0; presses < limit; presses++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((node) => node === document.activeElement)) return;
  }
  throw new Error(`Not reached with ${limit} presses of Tab: ${target}`);
}

test("a storefront can be found, compared and briefed without a mouse", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no Tab key.");
  await openMap(page);
  await tabTo(page, page.getByRole("combobox", { name: /search/i }));
  await page.keyboard.type("2950 Dundas");
  await expect(page.getByRole("option", { name: /2950 Dundas St W/ })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: DEMO_STOREFRONT.address })).toBeVisible();

  const grocery = page.getByRole("radio", { name: /^Small-format grocery/ });
  await tabTo(page, grocery);
  await page.keyboard.press("ArrowDown");
  await expect(grocery).not.toBeChecked();

  const openBrief = page.getByRole("link", { name: /brief/i }).filter({ visible: true }).first();
  await tabTo(page, openBrief);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/brief/${DEMO_STOREFRONT.id}`);
  await expect(page.getByRole("main")).toContainText("Neighborhood Opportunity Brief");
});
