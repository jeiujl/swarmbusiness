import type { Page } from "@playwright/test";
import { firstName } from "@/lib/format";
import type { Lead, VerticalId } from "@/lib/types";
import {
  INDUSTRY_IDS,
  ROUTES,
  VERTICALS,
  expect,
  open,
  sampleLead,
  sampleLeads,
  savedState,
  test,
} from "./test";

/*
 * The AI answers, a person can step in at any moment, and nobody who said stop is
 * ever texted again.
 */

const row = (page: Page, lead: Lead) => page.getByTestId(`thread-row-${lead.id}`);
const composer = (page: Page) => page.getByTestId("composer-input");
const savedLead = async (page: Page, { verticalId, id }: Lead) =>
  (await savedState(page)).workspaces[verticalId]!.leads[id];

const isWithTheAi = ({ kind, textConsent, aiPaused, needsHuman }: Lead) =>
  kind === "lead" && textConsent !== "opted_out" && !aiPaused && !needsHuman;
const optedOut = (id: VerticalId) =>
  sampleLead(id, ({ textConsent }) => textConsent === "opted_out");

test.describe("answering yourself", () => {
  test("your message pauses the AI, until you hand the conversation back", async ({ page }) => {
    const lead = sampleLead("roofing", isWithTheAi);
    const { agentName } = VERTICALS.roofing.business;
    const message = "This is the office. We can be there at 3 instead of 4.";
    await open(page, ROUTES.inbox, "roofing");
    await row(page, lead).click();
    await expect(page.getByText(`${agentName}, AI, is answering.`)).toBeVisible();

    await composer(page).fill(message);
    await page.getByTestId("composer-send").click();
    await expect(composer(page)).toHaveValue("");
    await expect(page.locator("main").getByText(message).last()).toBeVisible();
    await expect(page.getByText(`You have this one. ${agentName}, AI, is paused.`)).toBeVisible();
    expect((await savedLead(page, lead)).aiPaused).toBe(true);

    await page.getByRole("button", { name: `Hand back to ${agentName}` }).click();
    await expect(page.getByText(`${agentName}, AI, is answering.`)).toBeVisible();
    expect((await savedLead(page, lead)).aiPaused).toBe(false);
  });

  test("Ctrl+Enter sends, and a message of nothing but spaces can't be sent", async ({ page }) => {
    const lead = sampleLead("medspa", isWithTheAi);
    await open(page, ROUTES.inbox, "medspa");
    await row(page, lead).click();
    await composer(page).fill("   ");
    await expect(page.getByTestId("composer-send")).toBeDisabled();
    await composer(page).fill("See you Thursday at 2.");
    await composer(page).press("ControlOrMeta+Enter");
    await expect(composer(page)).toHaveValue("");
    await expect(page.locator("main").getByText("See you Thursday at 2.").last()).toBeVisible();
  });

  test("half a message is still there after looking at somebody else", async ({ page }) => {
    const [first, second] = sampleLeads("cleaning").filter(isWithTheAi);
    await open(page, ROUTES.inbox, "cleaning");
    await row(page, first).click();
    await composer(page).fill("Could you tell me how many");
    await row(page, second).click();
    await expect(composer(page)).toHaveValue("");
    await row(page, first).click();
    await expect(composer(page)).toHaveValue("Could you tell me how many");
  });
});

test.describe("somebody who said stop", () => {
  for (const id of INDUSTRY_IDS) {
    test(`${VERTICALS[id].label}: can't be texted, and the page says why`, async ({ page }) => {
      const lead = optedOut(id);
      const reason = `${firstName(lead.name)} opted out of texts`;
      await open(page, ROUTES.inbox, id);
      await row(page, lead).click();
      await expect(page.getByText(reason)).toBeVisible();
      await expect(composer(page)).toHaveCount(0);

      await open(page, ROUTES.contact(lead.id));
      await expect(page.getByText(reason)).toBeVisible();
      await expect(composer(page)).toHaveCount(0);
    });
  }
});

test.describe("finding a conversation", () => {
  test("each filter shows exactly who it says", async ({ page }) => {
    const everybody = sampleLeads("roofing");
    const filters: Record<string, Lead[]> = {
      "Needs you": everybody.filter(({ needsHuman }) => needsHuman),
      Unread: everybody.filter(({ unread }) => unread > 0),
      "Existing customers": everybody.filter(({ kind }) => kind === "customer"),
      "Not leads": everybody.filter(({ kind }) => kind === "other"),
      All: everybody,
    };
    await open(page, ROUTES.inbox, "roofing");
    for (const [name, people] of Object.entries(filters)) {
      await test.step(name, async () => {
        await page.getByRole("radio", { name: new RegExp(`^${name}`) }).click();
        await expect(page.getByTestId(/^thread-row-/)).toHaveCount(people.length);
        for (const lead of people) await expect(row(page, lead)).toBeAttached();
      });
    }
  });

  test("opening an unread conversation marks it read", async ({ page }) => {
    const lead = sampleLead("injury-law", ({ unread }) => unread > 0);
    await open(page, ROUTES.inbox, "injury-law");
    await row(page, lead).click();
    await expect.poll(async () => (await savedLead(page, lead)).unread).toBe(0);
  });

  test("on a phone: the list, a conversation, and back to the list @touch", async ({ page }) => {
    const lead = sampleLead("auto-body", isWithTheAi);
    await open(page, ROUTES.inbox, "auto-body");
    await row(page, lead).tap();
    await expect(composer(page)).toBeVisible();
    await expect(row(page, lead)).toBeHidden();
    await page.goBack();
    await expect(row(page, lead)).toBeVisible();
  });
});
