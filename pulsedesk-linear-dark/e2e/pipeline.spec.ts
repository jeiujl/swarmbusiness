import type { Locator, Page } from "@playwright/test";
import type { StageKey } from "@/lib/types";
import { ROUTES, VERTICALS, expect, open, sampleLeads, test } from "./test";

/* The board: move a lead by mouse, keyboard or thumb, and take it back. */

const { stageLabels } = VERTICALS.roofing;
const column = (page: Page, stage: StageKey) => page.getByTestId(`stage-col-${stage}`);
const cards = (page: Page, stage: StageKey) => column(page, stage).getByTestId(/^lead-card-/);
const names = (page: Page, stage: StageKey) =>
  cards(page, stage).evaluateAll((nodes) => nodes.map((node) => node.dataset.testid!));

/** By hand: press, move in steps, let go. A jump straight there is not what a mouse does. */
async function drag(page: Page, from: Locator, to: Locator) {
  const start = (await from.boundingBox())!;
  const end = (await to.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 12, start.y + 26, { steps: 4 });
  await page.mouse.move(end.x + end.width / 2, end.y + 90, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await open(page, ROUTES.pipeline, "roofing");
});

test("a card dragged to another column stays there, and Undo puts it back exactly", async ({ page }) => {
  const before = await names(page, "new");
  const booked = await names(page, "booked");
  const moved = before[1];
  await drag(page, page.getByTestId(moved), column(page, "booked"));

  await expect(column(page, "booked").getByTestId(moved)).toBeVisible();
  await expect(cards(page, "new")).toHaveCount(before.length - 1);
  await expect(page).toHaveURL(ROUTES.pipeline);
  await expect(page.getByText(`Moved to ${stageLabels.booked}`)).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cards(page, "booked")).toHaveCount(booked.length);
  expect(await names(page, "new")).toEqual(before);
});

test("the column's count and value follow the card", async ({ page }) => {
  const head = (stage: StageKey) => column(page, stage).getByRole("heading").first();
  const before = await column(page, "booked").innerText();
  const count = (await names(page, "booked")).length;
  await expect(head("booked")).toContainText(stageLabels.booked);
  await drag(page, cards(page, "qualified").first(), column(page, "booked"));
  await expect(cards(page, "booked")).toHaveCount(count + 1);
  await expect(column(page, "booked")).toContainText(String(count + 1));
  expect(await column(page, "booked").innerText()).not.toBe(before);
});

test("the bracket keys move a card, focus goes with it, and Ctrl Z takes it back", async ({ page }) => {
  const [first] = await names(page, "new");
  await page.getByTestId(first).focus();
  await page.keyboard.press("]");
  await expect(column(page, "qualified").getByTestId(first)).toBeFocused();
  await expect(page.getByText(`Moved to ${stageLabels.qualified}`)).toBeVisible();
  await page.keyboard.press("]");
  await expect(column(page, "booked").getByTestId(first)).toBeFocused();
  await page.keyboard.press("[");
  await expect(column(page, "qualified").getByTestId(first)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(column(page, "booked").getByTestId(first)).toBeVisible();
});

test("space picks a card up, arrows carry it, space puts it down and Escape lets go", async ({ page }) => {
  const [first] = await names(page, "new");
  await page.getByTestId(first).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(column(page, "qualified").getByTestId(first)).toBeVisible();

  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(column(page, "qualified").getByTestId(first)).toBeVisible();
});

test("a move survives a reload", async ({ page }) => {
  const [first] = await names(page, "new");
  await page.getByTestId(first).focus();
  await page.keyboard.press("]");
  await expect(column(page, "qualified").getByTestId(first)).toBeVisible();
  await page.reload();
  await expect(column(page, "qualified").getByTestId(first)).toBeVisible();
});

test("only leads are on the board: customers, job seekers and robocalls are not", async ({ page }) => {
  await expect(cards(page, "new").first()).toBeVisible();
  const others = sampleLeads("roofing").filter(({ kind }) => kind !== "lead");
  expect(others.length).toBeGreaterThan(0);
  for (const { id } of others) await expect(page.getByTestId(`lead-card-${id}`)).toHaveCount(0);
});

test("on a phone a card is moved from its menu", { tag: "@touch" }, async ({ page }) => {
  const before = await names(page, "new");
  await column(page, "new").getByRole("button", { name: /^Move / }).first().tap();
  await expect(page.getByRole("menuitemradio", { name: stageLabels.new })).toBeChecked();
  await page.getByRole("menuitemradio", { name: stageLabels.qualified }).tap();
  await expect(page.getByText(`Moved to ${stageLabels.qualified}`)).toBeVisible();
  await expect(cards(page, "new")).toHaveCount(before.length - 1);
  await page.getByRole("button", { name: "Undo" }).tap();
  await expect(cards(page, "new")).toHaveCount(before.length);
});
