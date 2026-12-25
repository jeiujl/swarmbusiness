import type { Page } from "@playwright/test";
import { NOTICE, openScreen, SCREENS, sidewaysScroll } from "./support/app";
import { expect, test } from "./support/test";

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("night mode is still on after a reload, from the first paint", async ({ page }) => {
  await page.goto("/leaderboard");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "day");
  const dayPaper = await background(page);

  await page.getByRole("button", { name: "Switch to night map" }).click();
  await expect(root).toHaveAttribute("data-theme", "night");
  const nightPaper = await background(page);
  expect(nightPaper).not.toBe(dayPaper);

  await page.reload({ waitUntil: "commit" });
  await expect(root).toHaveAttribute("data-theme", "night");
  expect(await background(page)).toBe(nightPaper);
  await expect(page.getByRole("button", { name: "Switch to day map" })).toBeVisible();
});

for (const screen of SCREENS) {
  test(`the ${screen.name} screen fits a 360 px phone and shows where the data comes from`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openScreen(page, screen);
    await expect(page.getByText(NOTICE).filter({ visible: true }).first()).toBeInViewport({
      ratio: 1,
    });
    expect(await sidewaysScroll(page)).toBe(0);
  });
}
