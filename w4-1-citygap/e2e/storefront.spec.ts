import { USES } from "../src/lib/catalog";
import { explainUse, simulateVacancy } from "../src/lib/engine";
import * as format from "../src/lib/format";
import { details, openMap } from "./support/app";
import { city, DEMO_NEIGHBORHOOD, DEMO_STOREFRONT, simulatedUse } from "./support/city";
import { expect, test } from "./support/test";

const OPEN = { neighborhoodId: DEMO_NEIGHBORHOOD.id, vacancyId: DEMO_STOREFRONT.id };

test("the model tells the client's story at 2950 Dundas St W", () => {
  const { winner } = simulateVacancy(city, DEMO_STOREFRONT.id);
  const [coffee, gym, grocery] = (["coffee", "gym", "grocery"] as const).map((use) =>
    simulatedUse(DEMO_STOREFRONT.id, use),
  );
  expect(winner).toBe("grocery");
  expect(coffee.footTraffic.total).toBeLessThan(gym.footTraffic.total);
  expect(gym.footTraffic.total).toBeLessThan(grocery.footTraffic.total);
  expect(grocery.capture.unmetCaptured).toBeGreaterThan(1_000_000);
});

test("the storefront compares five business types and picks a small grocery", async ({ page }) => {
  await openMap(page, OPEN);
  const panel = await details(page);
  await expect(panel.getByRole("heading", { name: DEMO_STOREFRONT.address })).toBeVisible();
  await expect(panel.getByRole("region", { name: "Verdict" })).toContainText(
    /small-format grocery is the best/i,
  );

  const table = panel.getByRole("table", { name: "Business types compared" });
  for (const { id, label } of Object.values(USES).filter((use) => use.core)) {
    const row = table.getByRole("row").filter({ hasText: label });
    const { footTraffic, revenue } = simulatedUse(DEMO_STOREFRONT.id, id);
    await expect(row).toContainText(format.integer(footTraffic.total));
    await expect(row).toContainText(format.moneyRange(revenue.low, revenue.high));
  }
  await expect(table.getByRole("row").filter({ hasText: "Best fit" })).toContainText(
    "Small-format grocery",
  );
});

test("another business type can be put in focus, and its link shows the same", async ({ page }) => {
  await openMap(page, OPEN);
  let panel = await details(page);
  await panel.getByRole("radio", { name: /^Gym/ }).check();
  const { revenue } = simulatedUse(DEMO_STOREFRONT.id, "gym");
  const gym = () => panel.getByRole("region", { name: "Gym" });
  await expect(gym()).toContainText(format.moneyRange(revenue.low, revenue.high));
  await expect(page).toHaveURL(`/?v=${DEMO_STOREFRONT.id}&use=gym`);

  await page.reload();
  panel = await details(page);
  await expect(gym()).toContainText(format.moneyRange(revenue.low, revenue.high));
});

test("every figure can be traced back to its inputs", async ({ page }) => {
  await openMap(page, OPEN);
  const panel = await details(page);
  const working = panel.getByRole("region", { name: "How this was calculated" });
  await working.getByRole("button", { name: "Open every step" }).click();

  const steps = explainUse(city, DEMO_STOREFRONT, simulatedUse(DEMO_STOREFRONT.id, "grocery"));
  await expect(working.locator("details[open]")).toHaveCount(steps.length);
  for (const [i, { title, inputs, lines }] of steps.entries()) {
    const step = working.locator("details").nth(i);
    await expect(step).toContainText(title);
    for (const { label } of inputs) await expect(step).toContainText(label);
    for (const { value, unit } of lines ?? []) {
      await expect(step).toContainText(format.quantity(value, unit));
    }
  }
});

const withoutWinner = city.dataset.vacancies.flatMap((vacancy) => {
  const { winner, uses } = simulateVacancy(city, vacancy.id);
  if (winner !== null) return [];
  return [{ vacancy, ruledOut: uses.every(({ viability }) => viability === "blocked") }];
});

test("where no business can pay the asking rent, the panel says which rent would work", async ({
  page,
}) => {
  const { vacancy } = withoutWinner.find(({ ruledOut }) => !ruledOut)!;
  await openMap(page, { vacancyId: vacancy.id });
  const panel = await details(page);
  await expect(panel.getByRole("heading", { name: vacancy.address })).toBeVisible();
  await expect(panel.getByRole("region", { name: "What rent would work" })).toContainText(
    format.moneyPsf(vacancy.askingRentPsf),
  );
  await expect(panel).not.toContainText("Best fit");
});

test("where every business type is ruled out, the panel says why for each", async ({ page }) => {
  const { vacancy } = withoutWinner.find(({ ruledOut }) => ruledOut)!;
  await openMap(page, { vacancyId: vacancy.id });
  const panel = await details(page);
  await expect(panel.getByRole("heading", { name: vacancy.address })).toBeVisible();
  const table = panel.getByRole("table", { name: "Business types compared" });
  for (const { flags } of simulateVacancy(city, vacancy.id).uses) {
    await expect(table).toContainText(flags.find(({ severity }) => severity === "stop")!.message);
  }
  await expect(panel).not.toContainText("Best fit");
});
