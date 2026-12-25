import {
  type BrowserContext,
  type Locator,
  type Page,
  test as base,
  expect,
} from "@playwright/test";
import { VERTICALS, VERTICAL_LIST, buildWorkspace } from "@/lib/data";
import { ROUTES } from "@/lib/routes";
import { type Saved, readSaved } from "@/lib/store/formats";
import type { Lead, VerticalId } from "@/lib/types";

export { expect, VERTICALS, VERTICAL_LIST, ROUTES };

/* ------------------------------------------------------------------ */
/* A browser that tells on the app                                     */
/* ------------------------------------------------------------------ */

/**
 * Everything the browser objects to, in any window: errors and warnings on the
 * console, requests that fail, and requests to anybody else's server.
 */
function listenForComplaints(context: BrowserContext, home: string): string[] {
  const complaints: string[] = [];
  const origin = new URL(home).origin;
  const add = (page: Page | null, what: string) =>
    complaints.push(`${page ? new URL(page.url()).pathname : "?"}: ${what}`);

  context.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      add(message.page(), `console ${message.type()}: ${message.text().slice(0, 500)}`);
    }
  });
  context.on("weberror", (error) => add(error.page(), `uncaught ${error.error()}`));
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.origin !== origin) {
      add(null, `asked somebody else's server for ${request.url()}`);
    }
  });
  context.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "";
    // Leaving a page cancels whatever it was still fetching ahead of time.
    if (reason !== "net::ERR_ABORTED") add(null, `${reason} for ${request.url()}`);
  });
  context.on("response", (response) => {
    if (response.status() >= 400) add(null, `HTTP ${response.status()} for ${response.url()}`);
  });
  return complaints;
}

/** Every test also fails when the browser complained while it ran. */
export const test = base.extend<{ complaints: string[] }>({
  complaints: [
    async ({ context, baseURL }, provide) => {
      const complaints = listenForComplaints(context, baseURL!);
      await provide(complaints);
      expect(complaints, "the browser complained").toEqual([]);
    },
    { auto: true },
  ],
});

/* ------------------------------------------------------------------ */
/* Getting around                                                      */
/* ------------------------------------------------------------------ */

export const INDUSTRY_IDS = VERTICAL_LIST.map(({ id }) => id);

/** Opens a page the way a link does, in the industry named, once it has something to show. */
export async function open(page: Page, route: string, verticalId?: VerticalId): Promise<void> {
  const join = route.includes("?") ? "&" : "?";
  await page.goto(verticalId ? `${route}${join}v=${verticalId}` : route);
  await expect(heading(page)).toBeVisible();
}

export const heading = (page: Page) => page.locator("main").getByRole("heading", { level: 1 });

/** The people in the sample data the app starts from. */
export const sampleLeads = (id: VerticalId): Lead[] =>
  Object.values(buildWorkspace(id, Date.now()).leads);

/** One of them, for tests that need a particular kind of person. */
export function sampleLead(id: VerticalId, isRight: (lead: Lead) => boolean = () => true): Lead {
  const lead = sampleLeads(id).find(isRight);
  if (!lead) throw new Error(`No such person in the ${id} sample data`);
  return lead;
}

/** What the app keeps in this browser. Of an industry, that is only what somebody changed. */
export async function savedState(page: Page): Promise<Saved> {
  return readSaved(await page.evaluate(() => localStorage.getItem("pulsedesk")));
}

/** The person the last simulated call or form came from. */
export async function simulatedLead(page: Page): Promise<Lead> {
  const { verticalId, workspaces } = await savedState(page);
  const leads = Object.values(workspaces[verticalId]?.leads ?? {});
  const lead = leads.findLast(({ simulated }) => simulated);
  if (!lead) throw new Error(`No simulated lead was saved in ${verticalId}`);
  return lead;
}

/** How far the page can be pushed sideways, in pixels. */
export const sidewaysScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });

/* ------------------------------------------------------------------ */
/* Time, for tests that hold the clock with page.clock.install()       */
/* ------------------------------------------------------------------ */

const HOP_MS = 250;

/** Lets time pass in short hops, the way a busy laptop does. */
export async function fastForward(page: Page, seconds: number): Promise<void> {
  const hops = Math.max(1, Math.round((seconds * 1000) / HOP_MS));
  for (let i = 0; i < hops; i++) await page.clock.fastForward((seconds * 1000) / hops);
}

/** Lets time pass until something shows up. Returns how many seconds that took. */
export async function fastForwardUntil(
  page: Page,
  target: Locator,
  limitSeconds: number,
): Promise<number> {
  for (let ms = 0; ms <= limitSeconds * 1000; ms += 100) {
    if (await target.isVisible()) return ms / 1000;
    await page.clock.fastForward(100);
  }
  await expect(target).toBeVisible();
  return limitSeconds;
}

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** Copy from the data files as it should read on screen, whatever its blanks were filled with. */
export function wording(template: string): RegExp {
  const parts = template.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(parts.join("[^{}]+").replace(/\s+/g, "\\s+"));
}
