import type { Locator, Page } from "@playwright/test";
import { CATEGORY_IDS } from "../src/lib/types";
import {
  clickNeighborhood,
  mapSettings,
  neighborhoodShape,
  NOTICE,
  openMap,
  storefrontMarker,
} from "./support/app";
import { city, DEMO_NEIGHBORHOOD, DEMO_STOREFRONT } from "./support/city";
import { expect, test } from "./support/test";

const shapes = (page: Page) => page.locator("[data-neighborhood-id]").filter({ visible: true });
const surface = (page: Page) => page.getByRole("application", { name: /^Map of Toronto/ });

/** The fill of every neighborhood, in the order they are drawn. */
function fills(page: Page): Promise<string[]> {
  return shapes(page).evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fill));
}

/** Where a shape is on screen once the map has stopped, which means no change for twenty frames. */
function restingBox(shape: Locator) {
  return shape.evaluate(async (node) => {
    const measure = () => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    };
    let box = measure();
    for (let still = 0; still < 20; still++) {
      await new Promise(requestAnimationFrame);
      const next = measure();
      if (Object.values(next).join() !== Object.values(box).join()) still = 0;
      box = next;
    }
    return box;
  });
}

test("the map draws the whole city and says that its data is modeled", async ({ page }) => {
  await openMap(page);
  await expect(shapes(page)).toHaveCount(city.dataset.neighborhoods.length);
  await expect(page.getByText(NOTICE).filter({ visible: true }).first()).toBeVisible();
  await expect(storefrontMarker(page, DEMO_STOREFRONT.id)).toBeAttached();
});

test("each of the four measures colours the map its own way", async ({ page }) => {
  await openMap(page);
  const settings = await mapSettings(page);
  const seen = new Set<string>();
  for (const measure of ["Opportunity score", "Leakage", "income", "Population"]) {
    const choice = settings.getByRole("radio", { name: measure });
    await choice.check();
    await expect(choice).toBeChecked();
    await expect
      .poll(async () => {
        const colours = await fills(page);
        return new Set(colours).size > 2 && !seen.has(colours.join());
      })
      .toBe(true);
    seen.add((await fills(page)).join());
  }
});

test("the opportunity map follows one spending category", async ({ page }) => {
  await openMap(page);
  const all = (await fills(page)).join();
  const settings = await mapSettings(page);
  await settings.getByLabel("Spending category").selectOption({ label: "Groceries" });
  await expect.poll(async () => (await fills(page)).join()).not.toBe(all);
  await expect(settings.getByText("Enough shops already")).toBeVisible();
});

test("layers switch on and off, and stay that way after a reload", async ({ page }) => {
  await openMap(page);
  const storefronts = page.locator("[data-vacancy-id]").filter({ visible: true });
  const shops = page.locator("[data-category]").filter({ visible: true });
  await expect(storefronts).toHaveCount(city.dataset.vacancies.length);
  await expect(shops).toHaveCount(0);

  let settings = await mapSettings(page);
  await settings.getByRole("checkbox", { name: /^Vacant storefronts/ }).uncheck();
  await settings.getByRole("checkbox", { name: /^Existing businesses/ }).check();
  await expect(storefronts).toHaveCount(0);
  await expect(shops).toHaveCount(CATEGORY_IDS.length);
  await settings.getByRole("checkbox", { name: /^Groceries/ }).uncheck();
  await expect(shops).toHaveCount(CATEGORY_IDS.length - 1);

  await page.reload();
  await expect(neighborhoodShape(page, DEMO_NEIGHBORHOOD.id)).toBeVisible();
  await expect(storefronts).toHaveCount(0);
  await expect(shops).toHaveCount(CATEGORY_IDS.length - 1);
  settings = await mapSettings(page);
  await expect(settings.getByRole("checkbox", { name: /^Vacant storefronts/ })).not.toBeChecked();
});

test("the map moves by button, wheel, drag and key, and opens where it was left", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "A phone has no wheel. The next test uses fingers.");
  await openMap(page);
  const junction = neighborhoodShape(page, DEMO_NEIGHBORHOOD.id);
  const start = await restingBox(junction);

  await page.getByRole("button", { name: "Zoom in" }).click();
  const zoomed = await restingBox(junction);
  expect(zoomed.width).toBeGreaterThan(start.width * 1.4);

  const middle = { x: zoomed.x + zoomed.width / 2, y: zoomed.y + zoomed.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.wheel(0, -240);
  const closer = await restingBox(junction);
  expect(closer.width).toBeGreaterThan(zoomed.width * 1.2);

  await page.mouse.down();
  await page.mouse.move(middle.x + 60, middle.y + 20, { steps: 6 });
  await page.mouse.up();
  const dragged = await restingBox(junction);
  expect(dragged.x - closer.x).toBeGreaterThan(40);
  expect(dragged.y - closer.y).toBeGreaterThan(8);

  await page.reload();
  const reopened = await restingBox(junction);
  expect(reopened.x).toBeCloseTo(dragged.x, 0);
  expect(reopened.width).toBeCloseTo(dragged.width, 0);

  await surface(page).focus();
  await page.keyboard.press("0");
  const whole = await restingBox(junction);
  expect(whole.width).toBeLessThan(zoomed.width);
});

test("two fingers zoom the map and one finger moves it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Needs a touch screen.");
  await openMap(page);
  const middle = { x: 195, y: 400 };
  const id = await page.evaluate(({ x, y }) => {
    const under = document.elementsFromPoint(x, y);
    const shape = under.find((element) => element.matches("[data-neighborhood-id]"));
    return shape?.getAttribute("data-neighborhood-id") ?? "";
  }, middle);
  const shape = neighborhoodShape(page, id);
  const start = await restingBox(shape);

  const screen = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", fingers: [number, number][]) =>
    screen.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: fingers.map(([right, down], finger) => ({
        x: middle.x + right,
        y: middle.y + down,
        id: finger,
      })),
    });

  await touch("touchStart", [
    [-25, 0],
    [25, 0],
  ]);
  for (const reach of [30, 40, 50]) {
    await touch("touchMove", [
      [-reach, 0],
      [reach, 0],
    ]);
  }
  await touch("touchEnd", []);
  const pinched = await restingBox(shape);
  expect(pinched.width).toBeGreaterThan(start.width * 1.7);

  await touch("touchStart", [[0, 0]]);
  for (const down of [20, 40, 60, 80]) await touch("touchMove", [[0, down]]);
  await touch("touchEnd", []);
  const moved = await restingBox(shape);
  expect(moved.y - pinched.y).toBeGreaterThan(50);
});

test("Escape steps back from a linked storefront to its neighborhood to the city", async ({
  page,
}) => {
  await page.goto(`/?v=${DEMO_STOREFRONT.id}`);
  const storefront = page.getByRole("heading", { name: DEMO_STOREFRONT.address });
  const neighborhood = page.getByRole("heading", { name: DEMO_NEIGHBORHOOD.name, exact: true });
  await expect(storefront).toBeVisible();

  await surface(page).focus();
  await page.keyboard.press("Escape");
  await expect(storefront).toBeHidden();
  await expect(neighborhood).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(neighborhood).toBeHidden();
});

test("a storefront opens with a click on its mark", async ({ page }) => {
  await openMap(page);
  await clickNeighborhood(page, DEMO_NEIGHBORHOOD.id);
  const mark = storefrontMarker(page, DEMO_STOREFRONT.id);
  const at = await restingBox(mark);
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(page.getByRole("heading", { name: DEMO_STOREFRONT.address })).toBeVisible();
});
