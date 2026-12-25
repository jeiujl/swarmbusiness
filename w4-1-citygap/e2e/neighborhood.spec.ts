import { CATEGORIES, USES } from "../src/lib/catalog";
import * as format from "../src/lib/format";
import { clickNeighborhood, details, openMap } from "./support/app";
import { city, DEMO_NEIGHBORHOOD, DEMO_STOREFRONT } from "./support/city";
import { expect, test } from "./support/test";

const result = city.neighborhoods[DEMO_NEIGHBORHOOD.id];
const linked = { neighborhoodId: DEMO_NEIGHBORHOOD.id };

test("a neighborhood shows its score, what leaves and who lives there", async ({ page }) => {
  await openMap(page);
  await clickNeighborhood(page, DEMO_NEIGHBORHOOD.id);
  const panel = await details(page);
  await expect(panel.getByRole("heading", { name: DEMO_NEIGHBORHOOD.name })).toBeVisible();
  const score = panel.getByRole("region", { name: "Opportunity score" });
  await expect(score).toContainText(format.score(result.score.total));
  for (const { points } of result.score.components) {
    await expect(score).toContainText(points.toFixed(1));
  }

  const spending = panel.getByRole("region", { name: "Spending" });
  await expect(spending).toContainText(format.percent(result.totals.leakage));
  for (const { shortLabel } of Object.values(CATEGORIES)) {
    await expect(spending).toContainText(shortLabel);
  }
  const people = panel.getByRole("row", { name: /^People \d/ });
  await expect(people).toContainText(format.integer(DEMO_NEIGHBORHOOD.population));
});

test("a spending category opens to the arithmetic behind it", async ({ page }) => {
  await openMap(page, linked);
  const panel = await details(page);
  const groceries = panel.getByRole("button", { name: /^Groceries/ });
  await expect(groceries).toHaveAttribute("aria-expanded", "false");
  await groceries.click();
  await expect(groceries).toHaveAttribute("aria-expanded", "true");
  await panel.getByRole("button", { name: "Open every step" }).click();
  await expect(panel).toContainText(format.moneyExact(result.categories.groceries.demand));
});

test("a neighborhood says which business types are missing and where to try one", async ({
  page,
}) => {
  await openMap(page, linked);
  const panel = await details(page);
  const [missing] = result.missing;
  const entry = panel.getByRole("listitem").filter({ hasText: missing.reason });
  await expect(entry).toContainText(USES[missing.use].label);
  await expect(entry).toContainText(format.money(missing.recoverable));

  await entry.getByRole("button", { name: `Try it at ${DEMO_STOREFRONT.address}` }).click();
  await expect(panel.getByRole("heading", { name: DEMO_STOREFRONT.address })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`v=${DEMO_STOREFRONT.id}`));
});

test("a neighborhood lists its vacant storefronts and opens one", async ({ page }) => {
  await openMap(page, linked);
  const panel = await details(page);
  const storefront = panel.getByRole("button", { name: new RegExp(`^${DEMO_STOREFRONT.address}`) });
  await expect(storefront).toContainText(format.sqft(DEMO_STOREFRONT.sqft));
  await storefront.click();
  await expect(panel.getByRole("heading", { name: DEMO_STOREFRONT.address })).toBeVisible();
});
