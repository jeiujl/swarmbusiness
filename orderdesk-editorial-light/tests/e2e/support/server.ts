import type { Page } from "@playwright/test";
import { MORNING } from "./app";

/** What went to the customer or to the ERP. */
export interface Handed {
  path: string;
  body: string;
}

/**
 * The server as it is, except that email and the ERP count as set up and answer
 * yes. Nothing leaves this machine. The list fills as things are handed over.
 *
 * The server's clock is the real one, and it takes no quote from a day that has
 * not come. So for these flows it is the last such morning in the browser.
 */
export async function letItSend(page: Page): Promise<Handed[]> {
  const day = 86_400_000;
  const daysAhead = Math.max(0, Math.ceil((MORNING.getTime() - Date.now()) / day));
  await page.clock.setSystemTime(MORNING.getTime() - daysAhead * day);
  const handed: Handed[] = [];
  await page.route("**/api/v1/status", async (route) => {
    const answer = await route.fetch();
    const status = await answer.json();
    for (const connection of status.connections ?? []) connection.ready = true;
    await route.fulfill({ response: answer, json: status });
  });
  await page.route(/\/api\/v1\/quotes\/Q-\d+\/(send|release)$/, async (route) => {
    const { pathname } = new URL(route.request().url());
    handed.push({ path: pathname, body: route.request().postData() ?? "" });
    await route.fulfill({ json: { erp: { status: "delivered" } } });
  });
  return handed;
}
