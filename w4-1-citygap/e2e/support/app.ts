import type { Locator, Page } from "@playwright/test";
import type { useUiStore } from "../../src/lib/state/ui-store";
import { UI_STORAGE_KEY } from "../../src/lib/state/storage-keys";
import { DEMO_NEIGHBORHOOD, DEMO_STOREFRONT } from "./city";
import { expect } from "./test";

type UiChoices = Partial<ReturnType<typeof useUiStore.getState>>;

export const NOTICE = "Modeled demo data — not official statistics.";

interface Screen {
  name: string;
  path: string;
  /** What someone chose earlier to see this screen filled. */
  choices?: UiChoices;
  /** Something that appears once the screen shows its data. */
  sign: (page: Page) => Locator;
}

const heading = (name: string | RegExp) => (page: Page) => page.getByRole("heading", { name });

export const SCREENS: Screen[] = [
  { name: "map", path: "/", sign: heading(/^Local shops could win/) },
  {
    name: "neighborhood",
    path: "/",
    choices: { neighborhoodId: DEMO_NEIGHBORHOOD.id },
    sign: heading(DEMO_NEIGHBORHOOD.name),
  },
  {
    name: "storefront",
    path: "/",
    choices: { neighborhoodId: DEMO_NEIGHBORHOOD.id, vacancyId: DEMO_STOREFRONT.id },
    sign: heading(DEMO_STOREFRONT.address),
  },
  {
    name: "leaderboard",
    path: "/leaderboard",
    sign: (page) => page.locator("[data-row]").first(),
  },
  { name: "brief", path: `/brief/${DEMO_STOREFRONT.id}`, sign: heading(DEMO_STOREFRONT.address) },
  { name: "data", path: "/data", sign: heading("Data") },
];

/** Opens a screen and waits until it shows its data. */
export async function openScreen(
  page: Page,
  { path, choices, sign }: Screen,
  extra?: UiChoices,
): Promise<void> {
  if (choices || extra) await rememberChoices(page, { ...choices, ...extra });
  await page.goto(path);
  await expect(sign(page)).toBeVisible({ timeout: 20_000 });
}

/** Opens the app as someone who made these choices on an earlier visit. */
export async function rememberChoices(page: Page, choices: UiChoices): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      /* Only on the first page, so that a reload keeps what the test changed. */
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [UI_STORAGE_KEY, JSON.stringify({ state: choices, version: 1 })] as const,
  );
}

/** Opens the map and waits until it is drawn. */
export async function openMap(page: Page, choices?: UiChoices): Promise<void> {
  if (choices) await rememberChoices(page, choices);
  await page.goto("/");
  await expect(neighborhoodShape(page, DEMO_NEIGHBORHOOD.id)).toBeVisible();
}

/** The controls that change the map: a rail on a wide screen, a dialog on a small one. */
export async function mapSettings(page: Page): Promise<Locator> {
  const rail = page.getByRole("region", { name: "Map controls" });
  if (await rail.isVisible()) return rail;
  await page.getByRole("button", { name: "Map settings" }).click();
  return page.getByRole("dialog", { name: "Map settings" });
}

/** What is selected, in full: the panel of a wide screen, or the sheet to pull up on a phone. */
export async function details(page: Page): Promise<Locator> {
  const larger = page.getByRole("button", { name: "Make the panel larger" });
  while (await larger.isVisible()) await larger.click();
  return page.getByRole("complementary", { name: "Details" });
}

export function neighborhoodShape(page: Page, id: string): Locator {
  return page.locator(`[data-neighborhood-id="${id}"]`).filter({ visible: true });
}

export function storefrontMarker(page: Page, id: string): Locator {
  return page.locator(`[data-vacancy-id="${id}"]`).filter({ visible: true });
}

/** Clicks a neighborhood where nothing lies on top of it and no storefront is within reach. */
export async function clickNeighborhood(page: Page, id: string): Promise<void> {
  const point = await neighborhoodShape(page, id).evaluate((shape) => {
    /* The map gives a click to a storefront up to 12 px away. */
    const reach = 14;
    const markers = [...document.querySelectorAll("[data-vacancy-id]")].map((marker) => {
      const box = marker.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    const box = shape.getBoundingClientRect();
    const steps = 24;
    let best = { x: 0, y: 0, room: -1 };
    for (let row = 1; row < steps; row++) {
      for (let column = 1; column < steps; column++) {
        const x = box.left + (box.width * column) / steps;
        const y = box.top + (box.height * row) / steps;
        if (document.elementFromPoint(x, y) !== shape) continue;
        const room = Math.min(...markers.map((at) => Math.hypot(at.x - x, at.y - y)));
        if (room > best.room) best = { x, y, room };
      }
    }
    return best.room > reach ? best : null;
  });
  if (!point) throw new Error(`No free spot to click on ${id}`);
  await page.mouse.click(point.x, point.y);
}

/** How far the page can be scrolled sideways, in pixels. */
export function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}
