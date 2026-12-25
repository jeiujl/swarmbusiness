import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import Papa from "papaparse";
import { USES } from "../src/lib/catalog";
import * as format from "../src/lib/format";
import { details, NOTICE } from "./support/app";
import { leaderboard } from "./support/city";
import { expect, test } from "./support/test";

/** The page runs every storefront by itself. It draws only the rows near the window. */
async function openLeaderboard(page: Page): Promise<Locator> {
  await page.goto("/leaderboard");
  const rows = page.locator("[data-row]").filter({ visible: true });
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  return rows;
}

/** Works the filters: a strip above the table, or a dialog on a small screen. */
async function withFilters(page: Page, choose: (filters: Page) => Promise<void>): Promise<void> {
  const opener = page.getByRole("button", { name: /^Filters/ });
  const small = await opener.isVisible();
  if (small) await opener.click();
  await choose(page);
  if (small) await page.getByRole("button", { name: /^Show \d/ }).click();
}

const chooseType = (label: string) => async (page: Page) => {
  await page.getByLabel("Business type", { exact: true }).selectOption({ label });
};

/** "27 of 241 storefronts" */
async function countShown(page: Page): Promise<number> {
  const status = page.getByRole("status").filter({ hasText: /^\d+ of \d+ storefronts$/ });
  return Number((await status.textContent())?.split(" ")[0]);
}

test("every storefront is tested, and the best opportunity comes first", async ({ page }) => {
  const rows = await openLeaderboard(page);
  const best = leaderboard().find((row) => row.isBestFit);
  await expect(rows.first()).toContainText(best!.address);
  await expect(rows.first()).toContainText(USES[best!.use].label);
  await expect(rows.first()).toContainText(format.moneyRange(best!.revenueLow, best!.revenueHigh));
});

test("filters narrow the list, and an empty list says which one to drop", async ({ page }) => {
  const rows = await openLeaderboard(page);
  await withFilters(page, chooseType("Gym"));
  await expect.poll(() => countShown(page)).toBeGreaterThan(0);
  for (const row of await rows.all()) await expect(row).toContainText("Gym");

  await page.getByRole("searchbox", { name: "Search" }).fill("no street has this name");
  await expect(rows).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^No storefront/ })).toBeVisible();
  await page.getByRole("listitem").filter({ hasText: "Search" }).getByRole("button").click();
  await expect(rows.first()).toContainText("Gym");
});

test("the list sorts by payback in both directions", async ({ page, isMobile }) => {
  const rows = await openLeaderboard(page);
  const recommended = leaderboard().filter((row) => row.isBestFit);
  const shortest = Math.min(...recommended.map((row) => row.paybackMonths ?? Infinity));
  const column = page.getByRole("columnheader", { name: "Payback, months" });
  if (isMobile) await page.getByLabel("Sort by").selectOption({ label: "By payback, months" });
  else await column.getByRole("button").click();
  await expect(rows.first()).toContainText(format.paybackMonths(shortest));
  if (!isMobile) await expect(column).toHaveAttribute("aria-sort", "ascending");

  const first = await rows.first().textContent();
  if (isMobile) await page.getByRole("button", { name: "Reverse the order" }).click();
  else await column.getByRole("button").click();
  await expect(rows.first()).not.toHaveText(first ?? "");
  if (!isMobile) await expect(column).toHaveAttribute("aria-sort", "descending");
});

test("a saved storefront stays on the shortlist and leads to the map and the brief", async ({
  page,
}) => {
  let rows = await openLeaderboard(page);
  const saved = leaderboard().find((row) => row.isBestFit)!;
  await rows.first().getByRole("button", { name: /shortlist$/ }).click();
  await page.reload();
  rows = await openLeaderboard(page);
  await withFilters(page, async () => {
    await page.getByRole("checkbox", { name: /only/ }).check();
  });
  await expect(rows).toHaveCount(1);

  await rows.getByRole("link", { name: saved.address, exact: true }).click();
  const panel = await details(page);
  await expect(panel.getByRole("heading", { name: saved.address })).toBeVisible();
  await page.goBack();
  await rows.getByRole("link", { name: `Open the brief for ${saved.address}` }).click();
  await expect(page).toHaveURL(`/brief/${saved.vacancyId}`);
});

test("the CSV holds the rows on screen, in the same order, with the model's figures", async ({
  page,
}) => {
  const rows = await openLeaderboard(page);
  await withFilters(page, chooseType("Small-format grocery"));
  await expect(rows.first()).toContainText("Small-format grocery");
  const shown = await countShown(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^citygap-toronto-leaderboard-\d{4}-\d{2}-\d{2}\.csv$/);

  const text = await readFile(await file.path(), "utf8");
  const { data, errors } = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true,
  });
  expect(errors).toEqual([]);
  expect(data).toHaveLength(shown);
  for (const [i, record] of data.entries()) {
    if (i < 5) await expect(rows.nth(i)).toContainText(record["Storefront"]);
    expect(record["Data source"]).toBe(NOTICE);
    const known = leaderboard().find(
      (row) => row.vacancyId === record["Storefront id"] && row.use === "grocery",
    );
    expect(known, record["Storefront"]).toBeDefined();
    expect(Number(record["Modeled sales, base (CAD per year)"])).toBe(
      Math.round(known?.revenueBase ?? NaN),
    );
  }
});
