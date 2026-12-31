import type { Page } from "@playwright/test";

/** What went to the customer or to the ERP. */
export interface Handed {
  path: string;
  body: string;
}

/**
 * The server as it is, except that email and the ERP count as set up and answer
 * yes. Nothing leaves this machine. The list fills as things are handed over.
 */
export async function letItSend(page: Page): Promise<Handed[]> {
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
