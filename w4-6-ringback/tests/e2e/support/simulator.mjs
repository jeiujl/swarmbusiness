/** The simulator, driven by the controls a person would use. */
import { dollars, textOf } from "./app.mjs";

const list = (page) =>
  page.getByRole("radiogroup", { name: "Calls to play" }).filter({ visible: true });

/** On a wide screen the calls are on the page. Anywhere else they are behind one row. */
async function withList(page, does) {
  const row = page.getByRole("button", { name: /^Pick a call/ });
  await row.or(list(page)).first().waitFor();
  const behindRow = await row.isVisible();
  if (behindRow) await row.click();
  await list(page).waitFor();
  const result = await does(list(page));
  if (behindRow && (await page.locator("dialog[open]").count()) > 0) {
    await page.keyboard.press("Escape");
  }
  if (behindRow) await page.locator("dialog[open]").waitFor({ state: "detached" });
  return result;
}

/** The titles of the calls, in the order they are listed. */
export function callTitles(page) {
  return withList(page, async (calls) =>
    calls
      .locator("label")
      .evaluateAll((labels) =>
        labels.map((label) => label.querySelector("span > span")?.textContent ?? ""),
      ),
  );
}

export function pickCall(page, title) {
  return withList(page, (calls) =>
    calls.locator("label").filter({ hasText: title }).first().click(),
  );
}

export const key = (page, name) => page.getByRole("button", { name, exact: true });

/** Presses the big button. */
export async function simulate(page) {
  await key(page, "Simulate missed call").click();
  await key(page, "Pause").waitFor();
}

export async function skipToEnd(page) {
  await key(page, "Skip to the end").click();
  await key(page, "Play it again").waitFor();
}

/** What the month panel under the board column says: how many recovered jobs, and what they come to. */
export async function monthOnScreen(page) {
  const text = await textOf(page.getByRole("region", { name: "The last 30 days" }));
  return { booked: Number(/^\d+/.exec(text)?.[0]), revenue: dollars(text), text };
}

/** Everything on screen once a call is over. */
export async function ending(page) {
  const board = page.locator("[data-landed]");
  const landed = (await board.count()) > 0;
  const jobNumber = landed
    ? /^[A-Z]{2}-\d{4}/.exec(await board.getAttribute("aria-label"))[0]
    : null;
  const lane = landed
    ? await board.evaluate(
        (ticket) => ticket.closest("section")?.querySelector("h2, h3")?.textContent,
      )
    : null;
  return {
    headline: await textOf(page.getByRole("heading", { level: 1 })),
    thread: await textOf(page.getByRole("log")),
    order: await textOf(page.getByRole("region", { name: "Work order" })),
    month: await monthOnScreen(page),
    jobNumber,
    lane,
    value: landed ? dollars(await textOf(board)) : null,
    moved: landed ? (await textOf(board)).includes("Moved visit") : false,
  };
}
