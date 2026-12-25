import type { Page } from "@playwright/test";
import {
  ROUTES,
  VERTICALS,
  expect,
  heading,
  open,
  sampleLead,
  savedState,
  test,
  wording,
} from "./test";

/* Everything about one person, on a page with a link of its own. */

const switcher = (page: Page) => page.getByTestId("vertical-switcher");

test.describe("somebody's page", () => {
  test("shows the conversation and what the AI learned from it", async ({ page }) => {
    const lead = sampleLead(
      "injury-law",
      ({ kind, qualification, textConsent }) =>
        kind === "lead" && qualification.length > 2 && textConsent !== "opted_out",
    );
    await open(page, ROUTES.contact(lead.id), "injury-law");
    await expect(heading(page)).toHaveText(lead.name);
    const main = page.locator("main");
    await expect(main).toContainText(wording(lead.summary));
    for (const { label, value } of lead.qualification) {
      await expect(main).toContainText(wording(label));
      await expect(main).toContainText(wording(value));
    }
    await expect(page.getByTestId("composer-input")).toBeVisible();
  });

  test("a text sent from here is in the inbox too", async ({ page }) => {
    const lead = sampleLead(
      "cleaning",
      ({ kind, textConsent }) => kind === "lead" && textConsent !== "opted_out",
    );
    const message = "Thanks. We'll bring a key box on Monday.";
    await open(page, ROUTES.contact(lead.id), "cleaning");
    await page.getByTestId("composer-input").fill(message);
    await page.getByTestId("composer-send").click();
    await expect(page.locator("main").getByText(message).last()).toBeVisible();
    const { leads } = (await savedState(page)).workspaces.cleaning!;
    expect(leads[lead.id].aiPaused).toBe(true);

    await open(page, ROUTES.inbox);
    await page.getByTestId(`thread-row-${lead.id}`).click();
    await expect(page.locator("main").getByText(message).last()).toBeVisible();
  });
});

test.describe("a link to somebody", () => {
  test("in another industry switches to that industry", async ({ page }) => {
    const lead = sampleLead("medspa");
    await open(page, ROUTES.overview, "roofing");
    await open(page, ROUTES.contact(lead.id));
    await expect(heading(page)).toHaveText(lead.name);
    await expect(switcher(page)).toContainText(VERTICALS.medspa.shortLabel);
  });

  test("who isn't here says so, and shows the way back", async ({ page }) => {
    await open(page, ROUTES.contact("roofing_nobody"), "roofing");
    await expect(page.locator("main")).not.toContainText("roofing_nobody");
    await page.locator("main").getByRole("link", { name: /contacts/i }).click();
    await expect(page).toHaveURL(ROUTES.contacts);
    await expect(page.getByTestId(/^contact-row-/).first()).toBeVisible();
  });
});

test("switching industry on somebody's page goes to the new industry's contacts", async ({ page }) => {
  await open(page, ROUTES.contact(sampleLead("roofing").id), "roofing");
  await page.keyboard.press("4");
  await expect(page).toHaveURL(ROUTES.contacts);
  await expect(page.getByTestId(`contact-row-${sampleLead("auto-body").id}`)).toBeAttached();
});
