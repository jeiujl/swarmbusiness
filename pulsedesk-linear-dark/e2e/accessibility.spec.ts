import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ROUTES, expect, open, sampleLead, test } from "./test";

/* Anyone can use it: readable, labelled, and never without a place on the page. */

const PAGES = {
  Overview: ROUTES.overview,
  Inbox: ROUTES.inbox,
  Pipeline: ROUTES.pipeline,
  Contacts: ROUTES.contacts,
  "One contact": ROUTES.contact(sampleLead("roofing", ({ kind }) => kind === "lead").id),
  Sequences: ROUTES.sequences,
  Simulator: ROUTES.simulator,
  ROI: ROUTES.roi,
  Pricing: ROUTES.pricing,
  "Call script": ROUTES.scripts,
};

/** Serious and critical problems, named by rule and by the element that has them. */
async function barriers(page: Page): Promise<string[]> {
  // Colors are measured as they are, so nothing may still be fading in.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .flatMap(({ id, nodes }) => nodes.map((node) => `${id}: ${node.target.join(" ")}`));
}

for (const [name, route] of Object.entries(PAGES)) {
  test(`${name} has no barriers`, { tag: "@every-size" }, async ({ page }) => {
    await open(page, route, "roofing");
    expect(await barriers(page)).toEqual([]);
  });
}

test("the presenter has no barriers, on the bar and in the notes", { tag: "@every-size" }, async ({ page, context }) => {
  await page.goto(`${ROUTES.present}?v=roofing`);
  await expect(page.getByTestId("presenter-overlay")).toBeVisible();
  await expect(page).toHaveURL(ROUTES.overview);
  expect(await barriers(page)).toEqual([]);
  const notes = await context.newPage();
  await notes.goto("/present/notes");
  await expect(notes.getByTestId("presenter-say")).toBeVisible();
  expect(await barriers(notes)).toEqual([]);
});

const DIALOGS = {
  "Search and commands": "open-palette",
  "Personalize for this call": "personalize-open",
} as const;

for (const [name, opener] of Object.entries(DIALOGS)) {
  test(`"${name}" has no barriers and gives focus back`, { tag: "@every-size" }, async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    await page.getByTestId(opener).focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name });
    await expect(dialog).toBeVisible();
    expect(await barriers(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId(opener)).toBeFocused();
  });
}

test("a dialog opened by a key leaves focus on the page", async ({ page }) => {
  await open(page, ROUTES.pipeline, "roofing");
  const card = page.getByTestId(/^lead-card-/).first();
  await card.focus();
  for (const [key, name] of [["?", "Keyboard shortcuts"], ["ControlOrMeta+k", "Search and commands"]]) {
    await page.keyboard.press(key);
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name })).toBeHidden();
    await expect(card).toBeFocused();
  }
});

test("focus is never lost when presenting starts, stops or changes page", async ({ page }) => {
  const isSomewhere = () => page.evaluate(() => document.activeElement !== document.body);
  await open(page, ROUTES.contacts, "roofing");
  await page.keyboard.press("p");
  await expect(page).toHaveURL(ROUTES.overview);
  await expect.poll(isSomewhere).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(ROUTES.simulator);
  await expect.poll(isSomewhere).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("presenter-overlay")).toHaveCount(0);
  await expect.poll(isSomewhere).toBe(true);
});

test("the first Tab offers a way past the menu", async ({ page }) => {
  await open(page, ROUTES.overview, "roofing");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: /skip/i });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});
