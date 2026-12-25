import type { Page } from "@playwright/test";
import { INDUSTRY_IDS, ROUTES, VERTICALS, expect, open, sampleLead, test } from "./test";

/* One hand on the mouse, the other on the keyboard: every key works from every page. */

const GO_TO = {
  o: ROUTES.overview,
  i: ROUTES.inbox,
  p: ROUTES.pipeline,
  c: ROUTES.contacts,
  s: ROUTES.sequences,
  m: ROUTES.simulator,
  r: ROUTES.roi,
  $: ROUTES.pricing,
  t: ROUTES.scripts,
};

const palette = (page: Page) => page.getByTestId("command-palette");
const switcher = (page: Page) => page.getByTestId("vertical-switcher");

async function openPalette(page: Page, query = "") {
  await page.keyboard.press("ControlOrMeta+k");
  await expect(palette(page)).toBeVisible();
  if (query) await page.keyboard.type(query);
}

test.describe("keys", () => {
  test("g and a letter opens each page", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    for (const [letter, route] of Object.entries(GO_TO).reverse()) {
      await page.keyboard.press("g");
      await page.keyboard.press(letter);
      await expect(page, `g ${letter}`).toHaveURL(route);
    }
  });

  test("1 to 5 switch industry", async ({ page }) => {
    await open(page, ROUTES.overview, "cleaning");
    for (const [i, id] of INDUSTRY_IDS.entries()) {
      await page.keyboard.press(String(i + 1));
      await expect(switcher(page)).toContainText(VERTICALS[id].shortLabel);
    }
  });

  for (const [key, what] of [["m", "missed call"], ["w", "web lead"]]) {
    test(`${key} simulates a ${what} from any page`, async ({ page }) => {
      await open(page, ROUTES.contacts, "roofing");
      await page.keyboard.press(key);
      await expect(page).toHaveURL(ROUTES.simulator);
      await expect(page.getByTestId("sim-result")).toBeVisible();
    });
  }

  test("p presents, and p again stops", async ({ page }) => {
    await open(page, ROUTES.pipeline, "roofing");
    await page.keyboard.press("p");
    await expect(page.getByTestId("presenter-overlay")).toBeVisible();
    await page.keyboard.press("p");
    await expect(page.getByTestId("presenter-overlay")).toHaveCount(0);
    await expect(page.getByRole("navigation").first()).toBeVisible();
  });

  test("? lists the keys of the page you are on", async ({ page }) => {
    await open(page, ROUTES.pipeline, "roofing");
    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(help).toContainText("Move forward a stage");
    await expect(help).toContainText("Simulate missed call");
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
  });

  test("letters typed into a field stay letters", async ({ page }) => {
    await open(page, ROUTES.roi, "roofing");
    const field = page.getByTestId("roi-input-monthlyLeads");
    await field.click();
    await page.keyboard.type("253");
    await expect(field).toHaveValue("253");
    await expect(switcher(page)).toContainText(VERTICALS.roofing.shortLabel);
    await expect(page).toHaveURL(ROUTES.roi);
  });
});

test.describe("search and commands", () => {
  test("finds a page by a few letters", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await openPalette(page, "pric");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(ROUTES.pricing);
    await expect(palette(page)).toBeHidden();
  });

  test("finds a person by name and opens their page", async ({ page }) => {
    const lead = sampleLead("medspa", ({ kind }) => kind === "lead");
    await open(page, ROUTES.overview, "medspa");
    await openPalette(page, lead.name);
    await expect(palette(page).getByRole("option").first()).toContainText(lead.name);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(ROUTES.contact(lead.id));
  });

  test("switches industry by name", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await openPalette(page, "injury");
    await page.keyboard.press("Enter");
    await expect(switcher(page)).toContainText(VERTICALS["injury-law"].shortLabel);
  });

  test("arrow keys walk the list, and only one row is chosen", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await openPalette(page);
    const chosen = palette(page).locator("[role=option][aria-selected=true]");
    await expect(chosen).toHaveCount(1);
    const first = await chosen.innerText();
    await page.keyboard.press("ArrowDown");
    await expect(chosen).toHaveCount(1);
    expect(await chosen.innerText()).not.toBe(first);
    await page.keyboard.press("ArrowUp");
    await expect(chosen).toHaveText(new RegExp(first.split("\n")[0]));
  });

  test("says so when nothing matches, and offers a way on", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await openPalette(page, "zzzzqq");
    await expect(palette(page)).toContainText("Nothing matches “zzzzqq”");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox")).toHaveValue("");
    await expect(palette(page).getByRole("option", { name: "Pipeline" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette(page)).toBeHidden();
  });

  test("opens from its button with a thumb", { tag: "@touch" }, async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await page.getByTestId("open-palette").tap();
    await expect(palette(page)).toBeVisible();
    await page.getByRole("combobox").fill("pipe");
    await palette(page).getByRole("option", { name: /Pipeline/ }).first().tap();
    await expect(page).toHaveURL(ROUTES.pipeline);
  });
});
