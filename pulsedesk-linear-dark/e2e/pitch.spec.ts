import type { Locator, Page } from "@playwright/test";
import { BEATS } from "@/lib/present/beats";
import {
  INDUSTRY_IDS,
  ROUTES,
  VERTICALS,
  expect,
  fastForward,
  fastForwardUntil,
  savedState,
  simulatedLead,
  test,
  wording,
} from "./test";

/*
 * The sixty seconds on the phone. Most of it runs on a clock the test holds, so a
 * whole pitch takes a second or two and never depends on how busy the machine is.
 */

const bar = (page: Page) => page.getByTestId("presenter-overlay");
const words = (page: Page) => page.getByTestId("presenter-say");
const timer = (page: Page) => page.getByTestId("presenter-timer");
const toggle = (page: Page) => page.getByTestId("presenter-toggle");

const PROOF = BEATS.findIndex(({ key }) => key === "proof");
const BOARD = BEATS.findIndex(({ key }) => key === "board");
const secondsBefore = (beat: number) =>
  BEATS.slice(0, beat).reduce((sum, { seconds }) => sum + seconds, 0);

/** Opens the pitch, ready to start, with time standing still. */
async function openPitch(page: Page, query = "?v=roofing") {
  await page.clock.install();
  await page.goto(`${ROUTES.present}${query}`);
  await expect(bar(page)).toBeVisible();
  await expect(page).toHaveURL(ROUTES.overview);
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500));
}

test.describe("the pitch", () => {
  for (const id of INDUSTRY_IDS) {
    test(`${VERTICALS[id].label}: five pages in sixty seconds, each with its words`, async ({ page }) => {
      const { pitch } = VERTICALS[id].scripts;
      await openPitch(page, `?v=${id}`);
      await expect(timer(page)).toHaveText(/^0:00 \/ 1:00$/);
      await page.keyboard.press("Space");

      for (const [i, beat] of BEATS.entries()) {
        await test.step(beat.key, async () => {
          await expect(page).toHaveURL(beat.route);
          for (const line of pitch[i].say) await expect(words(page)).toContainText(wording(line));
          await fastForward(page, beat.seconds);
        });
      }

      await page.keyboard.press("Space");
      await expect(timer(page)).toHaveText(/^1:00 \/ 1:00$/);
      await expect(words(page)).toHaveText(wording(pitch.at(-1)!.say.at(-1)!));
    });
  }

  test("a missed call comes in by itself, and the lead is on the board a moment later", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, secondsBefore(PROOF) + 2.25);
    await expect(page).toHaveURL(ROUTES.simulator);
    await expect(page.getByTestId("sim-result")).toBeHidden();

    // The caller may finish the first line, and then the screen does the talking.
    const quiet = bar(page).getByRole("heading", { name: "Say nothing until it is done" });
    await fastForwardUntil(page, quiet, 6);
    const shown = await fastForwardUntil(page, page.getByTestId("sim-result"), 6);
    expect(shown).toBeLessThan(5);
    await expect(quiet).toBeHidden();

    await fastForwardUntil(page, page.getByTestId("stage-col-booked"), 14);
    await expect(page).toHaveURL(ROUTES.pipeline);
    const lead = await simulatedLead(page);
    await expect(page.getByTestId(`lead-card-${lead.id}`)).toBeInViewport({ ratio: 1 });
  });

  test("m brings the call in at once, and no second one follows", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, secondsBefore(PROOF) + 0.5);
    await page.keyboard.press("m");
    await fastForward(page, BEATS[PROOF].seconds - 1);
    await expect(page.getByTestId("sim-result")).toBeVisible();
    const { workspaces } = await savedState(page);
    const simulated = Object.values(workspaces.roofing!.leads).filter((lead) => lead.simulated);
    expect(simulated).toHaveLength(1);
  });
});

test.describe("the clock", () => {
  test("stands still while paused, and goes on from the same second", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, 4.2);
    await page.keyboard.press("Space");
    await fastForward(page, 45);
    await expect(timer(page)).toHaveText(/^0:04 /);
    await expect(toggle(page)).toHaveText(/Continue/);
    await page.keyboard.press("Space");
    await fastForward(page, 2);
    await expect(timer(page)).toHaveText(/^0:06 /);
  });

  test("moves to the start of a part when the caller goes forward or back", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, 3);
    for (const beat of [1, 2, 3]) {
      await page.keyboard.press("ArrowRight");
      await expect(timer(page)).toHaveText(clockAt(secondsBefore(beat)));
      await expect(page).toHaveURL(BEATS[beat].route);
    }
    await page.keyboard.press("ArrowLeft");
    await expect(page).toHaveURL(ROUTES.pipeline);
    await expect(timer(page)).toHaveText(clockAt(secondsBefore(BOARD)));
    await fastForward(page, 1);
    await expect(timer(page)).toHaveText(clockAt(secondsBefore(BOARD) + 1));
  });

  test("starts over with r, still running", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, 33);
    await expect(page).toHaveURL(ROUTES.pipeline);
    await page.keyboard.press("r");
    await expect(page).toHaveURL(ROUTES.overview);
    await expect(timer(page)).toHaveText(clockAt(0));
    await fastForward(page, 5);
    await expect(timer(page)).toHaveText(clockAt(5));
  });

  test("is right again when the laptop was asleep", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, 1);
    await page.clock.fastForward(39_000);
    await fastForward(page, 0.2);
    await expect(timer(page)).toHaveText(clockAt(40));
    await expect(page).toHaveURL(ROUTES.roi);
  });

  test("waits while the caller types on the page", async ({ page }) => {
    await openPitch(page);
    for (let beat = 0; beat < 3; beat++) await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(ROUTES.roi);
    await page.keyboard.press("Space");
    await fastForward(page, 2);
    const field = page.getByTestId("roi-input-avgTicket").first();
    await field.fill("4000");
    await fastForward(page, 30);
    await expect(timer(page)).toHaveText(clockAt(secondsBefore(3) + 2));
    await expect(bar(page)).toContainText("Paused while you use the page");
    await expect(page).toHaveURL(ROUTES.roi);
  });

  test("lets the last sentence finish, then shows the closing question on its own", async ({ page }) => {
    await openPitch(page);
    await page.keyboard.press("Space");
    await fastForward(page, 63);
    await expect(timer(page)).toHaveText(/^1:03 /);
    await expect(toggle(page)).toHaveText(/Finish/);
    await fastForward(page, 6);
    await expect(bar(page)).toContainText("Ask this, then wait for the answer");
    await expect(page).toHaveURL(ROUTES.pricing);
  });

  test("keeps real time from the first word to the last", { tag: "@slow" }, async ({ page }) => {
    test.setTimeout(100_000);
    await page.goto(`${ROUTES.present}?v=roofing`);
    await expect(bar(page)).toBeVisible();
    await page.keyboard.press("Space");
    const startedAt = Date.now();
    for (const [i, beat] of BEATS.entries()) {
      await page.waitForURL(`**${beat.route}`, { timeout: 25_000 });
      const late = Date.now() - startedAt - secondsBefore(i) * 1000;
      expect(late, `${beat.key} came on time`).toBeGreaterThan(-300);
      expect(late, `${beat.key} came on time`).toBeLessThan(900);
    }
    await expect(timer(page)).toHaveText(/^1:00 /, { timeout: 15_000 });
    expect(Math.abs(Date.now() - startedAt - 60_000)).toBeLessThan(1000);
    const { firstResponseMs } = await simulatedLead(page);
    expect(firstResponseMs).toBeGreaterThan(0);
  });
});

test.describe("the bar", () => {
  const LONGEST_NAME = "Kowalczyk & Daughters Restoration of Greater Fort Worth, LLC";

  /** Buttons on the bar that are off the screen, or too small for a thumb. */
  const outOfReach = (page: Page) =>
    bar(page)
      .getByRole("button")
      .evaluateAll((buttons) => {
        const smallest = matchMedia("(pointer: coarse)").matches ? 40 : 24;
        return buttons
          .filter((button) => {
            const { left, right, bottom, width, height } = button.getBoundingClientRect();
            const isOnScreen = left >= 0 && right <= innerWidth && bottom <= innerHeight;
            return !isOnScreen || Math.min(width, height) < smallest;
          })
          .map((button) => button.getAttribute("aria-label") ?? button.textContent);
      });

  /** How much of something is above the bar, from 0 to 1. */
  async function shareInView(page: Page, target: Locator): Promise<number> {
    await expect(target).toBeVisible();
    const { y, height } = (await target.boundingBox())!;
    return Math.max(0, Math.min(1, ((await bar(page).boundingBox())!.y - y) / height));
  }

  test("fits the screen in every state, whatever the business is called", { tag: "@every-size" }, async ({ page }) => {
    await openPitch(page, `?v=roofing&business=${encodeURIComponent(LONGEST_NAME)}`);
    const fits = (state: string) =>
      test.step(state, async () => {
        expect(await outOfReach(page)).toEqual([]);
        const cutOff = await bar(page).evaluate((node) => node.scrollWidth - node.clientWidth);
        expect(cutOff, "nothing runs off the side").toBeLessThanOrEqual(0);
      });
    await fits("ready");
    await toggle(page).click();
    for (const { key } of BEATS) {
      await fits(key);
      await bar(page).getByRole("button", { name: "Next" }).click();
    }
    await expect(bar(page)).toContainText("Ask this, then wait for the answer");
    await fits("finished");
    await bar(page).getByRole("button", { name: "Hide the words" }).click();
    await fits("without the words");
    await bar(page).getByRole("button", { name: "Stop presenting" }).click();
    await expect(bar(page)).toHaveCount(0);
  });

  test("never covers what each page is there to show", { tag: "@every-size" }, async ({ page, isMobile }) => {
    const booked = VERTICALS.roofing.stageLabels.booked;
    const oneThing: Record<string, Locator> = {
      hook: page.getByTestId("response-strip"),
      proof: page.getByTestId("sim-elapsed"),
      board: page.getByText(booked).first(),
      money: page.getByTestId("roi-net"),
      ask: page.getByTestId(/^plan-/).filter({ hasText: /recommended/i }),
    };
    await openPitch(page);
    for (const { key, route } of BEATS) {
      await expect(page).toHaveURL(route);
      expect.soft(await shareInView(page, oneThing[key]), key).toBeGreaterThan(isMobile ? 0.5 : 0.95);
      await page.keyboard.press("ArrowRight");
    }
  });

  test("gives the page its room back when the words are hidden", async ({ page }) => {
    const covered = () =>
      page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--presenter-h")));
    await openPitch(page);
    expect(await covered()).toBeCloseTo((await bar(page).boundingBox())!.height - 1, 0);
    await page.keyboard.press("n");
    await expect(words(page)).toHaveCount(0);
    await expect.poll(covered).toBeLessThan(60);
    await page.keyboard.press("n");
    await expect(words(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bar(page)).toHaveCount(0);
    expect(await covered()).toBe(0);
  });
});

function clockAt(seconds: number): RegExp {
  return new RegExp(`^${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} `);
}
