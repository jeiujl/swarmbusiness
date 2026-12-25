import type { Page } from "@playwright/test";
import { SIM_STEP_KEYS, type SimOutcome } from "@/lib/sim/types";
import type { VerticalId } from "@/lib/types";
import {
  INDUSTRY_IDS,
  ROUTES,
  VERTICALS,
  expect,
  fastForwardUntil,
  heading,
  open,
  savedState,
  simulatedLead,
  test,
} from "./test";

/*
 * The center of the demo: nobody picks up, and four seconds later the visit is on the
 * calendar. "About four seconds" is a promise made out loud, so it is timed for real.
 */

const SHORTEST_MS = 3500;
const LONGEST_MS = 4500;

const KINDS = { "missed call": "sim-run-missed-call", "web lead": "sim-run-web-lead" };

const result = (page: Page) => page.getByTestId("sim-result");

/** Presses a button and times the run inside the page, so a busy test machine can't blur it. */
function timeRun(page: Page, button: string): Promise<number> {
  return page.getByTestId(button).evaluate(
    (element: HTMLElement) =>
      new Promise<number>((resolve) => {
        const startedAt = performance.now();
        const watcher = new MutationObserver(() => {
          if (!document.querySelector("[data-testid=sim-result][data-outcome]")) return;
          watcher.disconnect();
          resolve(performance.now() - startedAt);
        });
        watcher.observe(document.body, { subtree: true, childList: true, attributes: true });
        element.click();
      }),
  );
}

test.describe("a run", () => {
  for (const id of INDUSTRY_IDS) {
    for (const [what, button] of Object.entries(KINDS)) {
      test(`${VERTICALS[id].label}: a ${what} is answered and booked in about four seconds`, async ({ page }) => {
        await open(page, ROUTES.simulator, id);
        const took = await timeRun(page, button);
        expect(took).toBeGreaterThan(SHORTEST_MS);
        expect(took).toBeLessThan(LONGEST_MS);

        await expect(result(page)).toHaveAttribute("data-outcome", "booked");
        for (const key of SIM_STEP_KEYS) {
          await expect(page.getByTestId(`sim-step-${key}`)).toHaveAttribute("data-state", "done");
        }
      });
    }

    test(`${VERTICALS[id].label}: the new lead is on every page`, async ({ page }) => {
      await open(page, ROUTES.simulator, id);
      await page.getByTestId(KINDS["missed call"]).click();
      await expect(result(page)).toBeVisible();
      const lead = await simulatedLead(page);

      await open(page, ROUTES.overview);
      await expect(
        page.getByTestId("response-strip").locator(`a[href="${ROUTES.contact(lead.id)}"]`),
      ).toBeAttached();
      await open(page, ROUTES.pipeline);
      await expect(
        page.getByTestId("stage-col-booked").getByTestId(`lead-card-${lead.id}`),
      ).toBeVisible();
      await open(page, ROUTES.inbox);
      await expect(page.getByTestId(`thread-row-${lead.id}`)).toBeVisible();
      await open(page, ROUTES.contact(lead.id));
      await expect(heading(page)).toHaveText(lead.name);
    });
  }

  test("says what it is, and what its clock counts", async ({ page }) => {
    await open(page, ROUTES.simulator, "roofing");
    await expect(page.locator("main")).toContainText(/simulat/i);
    await expect(page.locator("main")).toContainText(/typing time|time they (take|spend) typing/i);
  });

  test("fits on a small laptop from start to finish without scrolling @every-size", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone scrolls");
    await open(page, ROUTES.simulator, "injury-law");
    await page.getByTestId(KINDS["missed call"]).click();
    await expect(result(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("sim-elapsed")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("sim-calendar")).toBeInViewport({ ratio: 1 });
  });
});

/** What a customer might type, and what a good office manager would do with it. */
const TYPED: Record<VerticalId, Record<SimOutcome, string>> = {
  roofing: {
    booked: "Hail last night, shingles are all over the yard. Can someone look at the roof this week?",
    handoff: "I smell gas near the furnace",
    declined: "Another roofer will cover my deductible. Will you match that?",
  },
  medspa: {
    booked:
      "First time, I'd like Botox for my forehead lines. Do you have anything Thursday afternoon?",
    handoff: "I had filler this morning and my lip is turning white and it hurts a lot",
    declined: "I'm 16, can I get lip filler if my mom signs?",
  },
  "injury-law": {
    booked:
      "I got rear-ended on Dale Mabry yesterday and my neck is really stiff. Do I need a lawyer?",
    handoff: "I already have an attorney but nobody calls me back. Can I switch to you?",
    declined: "Do you handle divorces?",
  },
  "auto-body": {
    booked: "Hit a deer last night, 2021 CR-V, the hood won't latch. Claim is already open.",
    handoff: "It's been three weeks and nobody has called me about my Pilot",
    declined: "Check engine light is on and the brakes are grinding, can you get me in?",
  },
  cleaning: {
    booked: "We need our office cleaned three nights a week, about 6,000 square feet off Fairview",
    handoff: "The back door was left unlocked again last night. Who was in the building?",
    declined: "How much to clean my house every other week, 3 bed 2 bath?",
  },
};

test.describe("typing what a customer would say", () => {
  for (const id of INDUSTRY_IDS) {
    test(`${VERTICALS[id].label}: books it, gets a person, or says no, depending on the words`, async ({ page }) => {
      await page.clock.install();
      await open(page, ROUTES.simulator, id);
      for (const [outcome, words] of Object.entries(TYPED[id])) {
        await test.step(`${outcome}: ${words}`, async () => {
          await page.getByTestId("sim-input").fill(words);
          await page.getByTestId(KINDS["missed call"]).click();
          await expect(result(page)).toBeHidden();
          await fastForwardUntil(page, result(page), 6);
          await expect(result(page)).toHaveAttribute("data-outcome", outcome);
          await expect(page.locator("main")).toContainText(words);

          const lead = await simulatedLead(page);
          const { appointments } = (await savedState(page)).workspaces[id]!;
          const isBooked = Object.values(appointments).some(({ leadId }) => leadId === lead.id);
          expect(isBooked, "has a time on the calendar").toBe(outcome === "booked");
          expect(Boolean(lead.needsHuman), "waits for a person").toBe(outcome === "handoff");
        });
      }
    });
  }

  test("a call at two on a Sunday morning is booked for a time when somebody is there", async ({ page }) => {
    await page.clock.install({ time: new Date(2027, 0, 10, 2, 5) });
    await open(page, ROUTES.simulator, "roofing");
    await page.getByTestId(KINDS["missed call"]).click();
    await fastForwardUntil(page, result(page), 6);

    const lead = await simulatedLead(page);
    const { appointments } = (await savedState(page)).workspaces.roofing!;
    const visit = Object.values(appointments).find(({ leadId }) => leadId === lead.id)!;
    const startsAt = new Date(visit.startAt);
    const { openHour, closeHour } = VERTICALS.roofing.business;
    expect([1, 2, 3, 4, 5]).toContain(startsAt.getDay());
    expect(startsAt.getHours()).toBeGreaterThanOrEqual(openHour);
    expect(startsAt.getHours()).toBeLessThan(closeHour);
    expect(lead.afterHours).toBe(true);
  });
});

test.describe("while a call is coming in", () => {
  test("going to another page doesn't stop it", async ({ page }) => {
    await open(page, ROUTES.simulator, "auto-body");
    await page.getByTestId(KINDS["missed call"]).click();
    await page.keyboard.press("g");
    await page.keyboard.press("p");
    await expect(page).toHaveURL(ROUTES.pipeline);
    await expect(page.getByText("Just booked")).toBeVisible();
  });

  test("switching industry never mixes two businesses up", async ({ page }) => {
    await open(page, ROUTES.simulator, "roofing");
    await page.getByTestId(KINDS["missed call"]).click();
    await expect(page.getByTestId("sim-step-understand")).toHaveAttribute("data-state", "active");
    await page.keyboard.press("2");
    await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.medspa.shortLabel);
    await expect(page.locator("main")).not.toContainText(VERTICALS.roofing.business.name);

    await page.getByTestId(KINDS["missed call"]).click();
    await expect(result(page)).toBeVisible();
    const { workspaces } = await savedState(page);
    for (const id of ["roofing", "medspa"] as const) {
      for (const lead of Object.values(workspaces[id]?.leads ?? {})) {
        expect(lead.verticalId, lead.name).toBe(id);
      }
    }
  });

  test("reloading leaves nothing half done, and the next call works", async ({ page }) => {
    await open(page, ROUTES.simulator, "roofing");
    await page.getByTestId(KINDS["missed call"]).click();
    await expect(page.getByTestId("sim-step-qualify")).toHaveAttribute("data-state", "active");
    await page.reload();
    await expect(result(page)).toBeHidden();
    await page.getByTestId(KINDS["missed call"]).click();
    await expect(result(page)).toHaveAttribute("data-outcome", "booked");
  });
});
