import type { Page } from "@playwright/test";
import { ROUTES, VERTICALS, expect, test, wording } from "./test";

/*
 * The owner is looking at the shared screen, so the script moves to a window of
 * its own. These run in real time: two windows have to keep each other in step.
 */

const { pitch, objections, gatekeeper } = VERTICALS.roofing.scripts;

const CLOSED = "The main window was closed. Your words stay here.";
const words = (page: Page) => page.getByTestId("presenter-say");
const timer = (page: Page) => page.getByTestId("presenter-timer");
const toggle = (page: Page) => page.getByTestId("presenter-toggle");

async function openPitch(page: Page) {
  await page.goto(`${ROUTES.present}?v=roofing`);
  await expect(page.getByTestId("presenter-overlay")).toBeVisible();
  await expect(page).toHaveURL(ROUTES.overview);
}

async function openNotes(page: Page): Promise<Page> {
  const opening = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Open notes in a window" }).first().click();
  const notes = await opening;
  await expect(words(notes)).toContainText(wording(pitch[0].say[0]));
  return notes;
}

test("the words move to the second window, and the owner sees only a timer", async ({ page }) => {
  await openPitch(page);
  await expect(words(page)).toBeVisible();
  const notes = await openNotes(page);

  await expect(words(page)).toHaveCount(0);
  await expect(timer(page)).toBeVisible();
  for (const beat of pitch) {
    for (const line of beat.say) await expect(page.locator("body")).not.toContainText(wording(line));
  }
  await expect(notes.getByRole("heading", { level: 1 })).toHaveText("Presenter notes");
});

test("either window drives the pitch, and both show the same second", async ({ page }) => {
  await openPitch(page);
  const notes = await openNotes(page);

  await notes.keyboard.press("Space");
  await expect(toggle(page)).toHaveAccessibleName(/Pause/);
  await notes.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(ROUTES.simulator);
  await expect(words(notes)).toContainText(wording(pitch[1].say[0]));

  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(ROUTES.pipeline);
  await expect(words(notes)).toContainText(wording(pitch[2].say[0]));

  await page.keyboard.press("Space");
  await expect(toggle(notes)).toHaveText(/Continue/);
  expect(await timer(notes).innerText()).toBe(await timer(page).innerText());
});

test("answers to objections are at hand in the notes", async ({ page }) => {
  await openPitch(page);
  const notes = await openNotes(page);
  const { says, reply, ask } = objections[0];
  await expect(notes.getByText(wording(reply))).toBeHidden();
  await notes.getByText(wording(says)).click();
  await expect(notes.getByText(wording(reply))).toBeVisible();
  await expect(notes.getByText(wording(ask))).toBeVisible();
  await notes.getByText("Somebody else answers").click();
  await expect(notes.getByText(wording(gatekeeper))).toBeVisible();
});

test("closing the notes says so, and n brings the words back", async ({ page }) => {
  await openPitch(page);
  const notes = await openNotes(page);
  await notes.close();
  await expect(page.getByText("Notes window closed"), "said once").toBeVisible();
  await expect(words(page), "the owner still cannot read them").toHaveCount(0);
  await page.keyboard.press("n");
  await expect(words(page)).toContainText(wording(pitch[0].say[0]));
});

test("reloading the main window picks the pitch up where it was", async ({ page }) => {
  await openPitch(page);
  const notes = await openNotes(page);
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(ROUTES.pipeline);
  await page.reload();
  await expect(toggle(page)).toHaveAccessibleName(/Continue/);
  await expect(page.getByRole("navigation"), "the menu stays out of sight").toHaveCount(0);
  await expect(words(page)).toHaveCount(0);

  await notes.keyboard.press("Space");
  await expect(toggle(page)).toHaveAccessibleName(/Pause/);
  await expect(words(notes)).toContainText(wording(pitch[2].say[0]));
});

test("the notes keep the words when the main window is closed, and can open it again", async ({ page }) => {
  await openPitch(page);
  const notes = await openNotes(page);
  await page.close();
  await expect(notes.getByText(CLOSED)).toBeVisible();
  await expect(words(notes)).toContainText(wording(pitch[0].say[0]));

  const opening = notes.waitForEvent("popup");
  await notes.getByRole("link", { name: "Open PulseDesk" }).click();
  const main = await opening;
  await expect(main.getByTestId("presenter-overlay")).toBeVisible();
  await expect(notes.getByText(CLOSED)).toBeHidden();
  await main.keyboard.press("ArrowRight");
  await expect(words(notes)).toContainText(wording(pitch[1].say[0]));
});

test("a blocked pop-up is explained, and the notes open in a tab instead", async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => null;
  });
  await openPitch(page);
  await page.getByRole("button", { name: "Open notes in a window" }).first().click();
  const dialog = page.getByRole("dialog", { name: "The browser blocked the notes window" });
  await expect(dialog).toBeVisible();
  await expect(words(page), "nothing was hidden yet").toBeVisible();

  const opening = page.context().waitForEvent("page");
  await dialog.getByRole("link", { name: "Open notes in a tab" }).click();
  const notes = await opening;
  await expect(words(notes)).toContainText(wording(pitch[0].say[0]));
  await expect(dialog).toBeHidden();
  await expect(words(page)).toHaveCount(0);
});

test("the two windows find each other in a browser without BroadcastChannel", async ({ page, context }) => {
  await context.addInitScript(() => {
    delete (window as { BroadcastChannel?: unknown }).BroadcastChannel;
  });
  await openPitch(page);
  const notes = await openNotes(page);
  await notes.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(ROUTES.simulator);
  await page.keyboard.press("ArrowRight");
  await expect(words(notes)).toContainText(wording(pitch[2].say[0]));
});

test("opened with nothing to follow, the notes say what to do", async ({ page }) => {
  await page.goto("/present/notes");
  await expect(page.getByText("No pitch to follow yet")).toBeVisible({ timeout: 10_000 });
});
