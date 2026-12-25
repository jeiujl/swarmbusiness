import { expect, type Locator, type Page } from "@playwright/test";

export type Section = "memory" | "nudges" | "calendar" | "tasks";

/** What each section is called on screen. */
const NAMED: Record<Section, RegExp> = {
  memory: /\bremember/i,
  nudges: /\bnudges?\b/i,
  calendar: /\bcalendar\b/i,
  tasks: /\bto.?dos?\b/i,
};

/** Rows by the thing they stand for: “dinner-spot”, “fare”, or “table-” for any table. */
const rowFor = (key: string) => (key.endsWith("-") ? `[data-item^="${key}"]` : `[data-item="${key}"]`);

/** What the assistant remembers, will nudge about and has planned: beside the phone, or as a sheet. */
export class Companion {
  readonly panel: Locator;
  /** What opens it from the page. */
  readonly button: Locator;
  readonly undo: Locator;

  constructor(readonly page: Page) {
    this.panel = page.getByTestId("companion").filter({ visible: true });
    this.button = page.getByRole("button", { name: NAMED.memory }).filter({ visible: true }).first();
    this.undo = page.getByRole("button", { name: "Undo" }).filter({ visible: true });
  }

  /** From the button on the page or, while full-screen Messages covers it, from TextPilot's contact details. */
  async open() {
    if (await this.panel.isVisible()) return;
    const full = this.page.getByTestId("immersive");
    if (await full.isVisible()) {
      await full.getByRole("button", { name: /contact details/ }).click();
      await full.getByRole("dialog").getByRole("button", { name: NAMED.memory }).click();
    } else await this.button.click();
    await expect(this.panel).toBeVisible();
  }

  async close() {
    await this.panel.getByRole("button", { name: "Close", exact: true }).click();
    await expect(this.panel).toBeHidden();
  }

  /** It's a sheet over the page rather than something beside the phone. */
  covers() {
    return this.panel.evaluate((el) => el.closest("dialog, [role=dialog]") !== null || el.querySelector("dialog, [role=dialog]") !== null);
  }

  section(name: Section) {
    return this.panel.getByRole("region", { name: NAMED[name] });
  }

  row(key: string) {
    return this.panel.locator(rowFor(key)).first();
  }

  /** Opens a row, which shows where it came from and what can be done about it. */
  async openRow(key: string) {
    const fact = this.row(key).getByRole("button", { expanded: false }).first();
    await fact.click();
    await expect(this.row(key).getByRole("button", { expanded: true }).first()).toBeVisible();
    return this.row(key);
  }

  /** A section lists this, in these words. */
  async has(section: Section, key: string, words: string | RegExp) {
    await this.look(() => expect(this.section(section).locator(rowFor(key)).first(), `${key} in ${section}`).toContainText(words));
  }

  async lacks(section: Section, key: string) {
    await this.look(() => expect(this.section(section).locator(rowFor(key)), `${key} in ${section}`).toHaveCount(0));
  }

  /** Where it covers the page it has to be put away again before anyone can go on texting. */
  private async look(check: () => Promise<void>) {
    await this.open();
    await check();
    if (await this.covers()) await this.close();
  }
}
