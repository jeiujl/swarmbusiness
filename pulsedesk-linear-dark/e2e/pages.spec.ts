import type { Page } from "@playwright/test";
import {
  INDUSTRY_IDS,
  ROUTES,
  VERTICALS,
  expect,
  heading,
  open,
  sampleLead,
  sidewaysScroll,
  test,
} from "./test";

const PAGES = [
  ROUTES.overview,
  ROUTES.inbox,
  ROUTES.pipeline,
  ROUTES.contacts,
  ROUTES.sequences,
  ROUTES.simulator,
  ROUTES.roi,
  ROUTES.pricing,
  ROUTES.scripts,
];

async function looksRight(page: Page) {
  await expect.soft(heading(page), "one main heading").toHaveCount(1);
  await expect.soft(heading(page)).not.toBeEmpty();
  expect.soft(await sidewaysScroll(page), "nothing scrolls sideways").toBe(0);
  await expect.soft(page.locator("main")).not.toContainText(/\{\w+\}|undefined|NaN|\[object/);
}

for (const id of INDUSTRY_IDS) {
  test(`${VERTICALS[id].label}: every page opens, fits the screen and has one heading`, {
    tag: "@every-size",
  }, async ({ page }) => {
    for (const route of [...PAGES, ROUTES.contact(sampleLead(id).id)]) {
      await test.step(route, async () => {
        await open(page, route, id);
        await looksRight(page);
      });
    }
  });
}

test("a wrong address says so and leads back", { tag: "@every-size" }, async ({ page, complaints }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await looksRight(page);
  await page.locator("main").getByRole("link").first().click();
  await expect(page).toHaveURL("/");
  // The browser reports the missing page itself, and rightly so.
  complaints.length = 0;
});
