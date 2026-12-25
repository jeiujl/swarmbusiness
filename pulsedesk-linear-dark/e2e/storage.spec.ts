import type { Page } from "@playwright/test";
import { buildWorkspace } from "@/lib/data";
import { type Saved, writeSaved } from "@/lib/store/formats";
import { ROUTES, VERTICALS, expect, open, savedState, test } from "./test";

/*
 * Nobody calls support in the middle of a sales call. Whatever the browser does with
 * what it was asked to remember, the demo opens and works.
 */

async function worksEndToEnd(page: Page) {
  await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.roofing.shortLabel);
  await page.getByTestId("vertical-switcher").click();
  await page.getByTestId("vertical-option-medspa").click();
  await expect(page.getByTestId("personalize-open")).toContainText(VERTICALS.medspa.business.name);
  await page.keyboard.press("g");
  await page.keyboard.press("p");
  await expect(page.getByTestId(/^lead-card-medspa_/).first()).toBeVisible();
  await page.keyboard.press("p");
  await expect(page.getByTestId("presenter-overlay")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("presenter-overlay")).toHaveCount(0);
}

test("works in a browser that blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"] as const) {
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
      });
    }
  });
  await open(page, ROUTES.overview);
  await worksEndToEnd(page);
  await expect(page.getByText("This browser is not saving changes")).toHaveCount(1);
});

test("works when the browser has no room left", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
  });
  await open(page, ROUTES.overview);
  await worksEndToEnd(page);
  await expect(page.getByText("This browser is not saving changes")).toHaveCount(1);
});

/** A save in today's format, whatever is in it. */
const saved = (state: unknown) => writeSaved(state as Saved);

const nothingChanged = {
  asOf: Date.now(),
  standsAlone: false,
  leads: {},
  events: {},
  appointments: [],
  quotes: [],
  sequences: [],
  edited: {},
};
const [someVisit] = buildWorkspace("roofing", Date.now()).appointments;

const DAMAGE: Record<string, string> = {
  "cut off halfway": '{"state":{"verticalId":"roof',
  "not ours at all": '"hello"',
  "an empty list": "[]",
  "nothing inside": saved(null),
  "an industry that does not exist": saved({ verticalId: "dentistry", workspaces: {} }),
  "a workspace with holes": saved({
    verticalId: "roofing",
    prospect: { business: 42 },
    workspaces: { roofing: { ...nothingChanged, leads: null, events: [] } },
  }),
  "a visit to somebody who is gone": saved({
    verticalId: "roofing",
    workspaces: {
      roofing: {
        ...nothingChanged,
        appointments: [{ ...someVisit, id: "apt_1", leadId: "roofing_gone" }],
      },
    },
  }),
  "from an earlier version": '{"state":{"verticalId":"roofing","workspaces":{}},"version":1}',
  "from a later version": '{"state":{"verticalId":"roofing"},"version":99}',
};

for (const [what, value] of Object.entries(DAMAGE)) {
  test(`starts over cleanly when what was saved is ${what}`, async ({ page }) => {
    await page.addInitScript((damaged) => {
      if (sessionStorage.getItem("damaged")) return;
      sessionStorage.setItem("damaged", "once");
      localStorage.setItem("pulsedesk", damaged);
    }, value);
    await open(page, ROUTES.overview);
    await worksEndToEnd(page);
    await page.reload();
    await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.medspa.shortLabel);
    expect((await savedState(page)).verticalId).toBe("medspa");
  });
}
