import { readFile } from "node:fs/promises";
import { expect, test as base, type BrowserContext, type Download, type Locator, type Page } from "@playwright/test";
import { PEOPLE } from "@/data/company";

export { expect };
export type { Download, Locator, Page };

/** Every test happens on the same working Tuesday morning, so "today" and "due Thursday" never move. */
export const MORNING = new Date("2027-01-12T10:30:00-06:00");

/** The pinned clock also tries to start inside previews, which are sandboxed on purpose. Not the app's doing. */
const OUR_OWN = /^console: Blocked script execution in 'about:srcdoc'/;

/** Collects everything the browser complains about while a test runs, in every window it opens. */
export class Problems {
  readonly list: string[] = [];
  private readonly allowed = [OUR_OWN];

  constructor(context: BrowserContext) {
    context.on("console", (message) => {
      if (message.type() === "error") this.add(`console: ${message.text()} (${message.location().url})`);
    });
    context.on("weberror", (thrown) => {
      const { stack, message } = thrown.error();
      this.add(`uncaught: ${stack || message || "something without a message"} (${thrown.page()?.url()})`);
    });
    context.on("response", (response) => {
      if (response.status() >= 400) this.add(`${response.status()} ${response.url()}`);
    });
  }

  /** For tests that provoke an error on purpose. */
  allow(pattern: RegExp) {
    this.allowed.push(pattern);
  }

  private add(problem: string) {
    this.list.push(problem);
  }

  get unexpected(): string[] {
    return this.list.filter((problem) => !this.allowed.some((pattern) => pattern.test(problem)));
  }
}

/** In every Chromium, not yet in TypeScript's list of what a browser has. */
declare const scheduler: { postTask(task: () => void, options: { priority: "background" }): Promise<void> };

/** The words the app uses for keys, as Playwright knows them. */
const KEYS: Record<string, string> = {
  mod: "Control",
  shift: "Shift",
  enter: "Enter",
  esc: "Escape",
  space: "Space",
  tab: "Tab",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  pageup: "PageUp",
  pagedown: "PageDown",
};

/** Matches a name that begins with these words, whatever follows. */
export const startsWith = (words: string) => new RegExp(`^\\s*${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

/** The approve button when one click is all it takes. */
export const ONE_CLICK = /^(Approve order|Approve without (line \d+|\d+ lines)|Accept \d+ fix(es)? and approve)/;

/** One key for all tests of a worker: the server gives an address six a minute. */
let sandboxKey: Promise<string> | undefined;

async function newSandboxKey(page: Page): Promise<string> {
  const answer = await page.request.post("/api/v1/sandbox/key");
  expect(answer.status(), "the server hands out a sandbox key").toBe(201);
  return (await answer.json()).key;
}

const keyName = (key: string) => KEYS[key] ?? (/^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : key);

/** What a person does on the desk, in the words they would use. */
export class Desk {
  readonly main: Locator;

  constructor(readonly page: Page) {
    this.main = page.locator("main");
  }

  /** Opens an address and waits until React has taken over, so that the first click or key counts. */
  async go(path: string) {
    await this.page.goto(path);
    await this.ready();
  }

  async ready() {
    await this.page.waitForFunction(() => {
      const taken = (el: Element) => Object.keys(el).some((key) => key.startsWith("__reactProps$"));
      // Pages with filters in the address arrive empty and are filled in by the browser.
      const page = document.querySelector("main") ?? document.body;
      const parts = [...page.querySelectorAll(":is(h1, h2, a, button, input, textarea)")];
      return parts.length > 0 && parts.every(taken);
    });
    // Shortcuts are registered in React's last task, so let everything that is queued run first.
    await this.page.evaluate(() => scheduler.postTask(() => undefined, { priority: "background" }));
  }

  /**
   * Opens an address in a browser that already has a key to the server. Every
   * browser here starts with the same quote number, so a test that files a quote
   * unlike those of the others asks for a sandbox of its own.
   */
  async goWithKey(path: string, { ofItsOwn = false } = {}) {
    const key = await (ofItsOwn ? newSandboxKey(this.page) : (sandboxKey ??= newSandboxKey(this.page)));
    await this.page.addInitScript((saved) => localStorage.setItem("orderdesk-api-key", saved), key);
    await this.go(path);
  }

  /** Sends a shortcut the way a person types it: "g i", "mod+k", "shift+p", "?". */
  async press(keys: string) {
    for (const chord of keys.split(" ")) {
      await this.page.keyboard.press(chord.split("+").map(keyName).join("+"));
    }
  }

  dialog(name: string | RegExp): Locator {
    return this.page.getByRole("dialog", { name });
  }

  /** Runs something from the command palette, as people do who know its name. */
  async command(words: string) {
    await this.press("mod+k");
    const palette = this.dialog("Command palette");
    await palette.getByRole("combobox").fill(words);
    await palette.getByRole("option", { name: startsWith(words) }).first().click();
    await expect(palette).toBeHidden();
  }

  /** Takes someone else's chair: "Dale Brandt". */
  async switchTo(person: string) {
    await this.command(`Switch to ${person}`);
    // The name on screen moves into the menu on narrow windows, the choice itself does not.
    const { id } = PEOPLE.find(({ name }) => name === person)!;
    await this.page.waitForFunction(
      (id) => JSON.parse(localStorage.getItem("orderdesk-pro") ?? "{}").state?.personId === id,
      id,
    );
  }

  toast(text: string | RegExp): Locator {
    return this.page.getByRole("list", { name: "Notifications" }).getByRole("listitem").filter({ hasText: text });
  }

  /** Sets one filter over a list: filter("Owner", "Everyone"). */
  async filter(name: string, choice: string) {
    await this.main.getByRole("button", { name: new RegExp(`^${name}\\b`) }).first().click();
    // People click on the words, not on the small ring in front of them.
    const radio = this.page.getByRole("radio", { name: startsWith(choice) });
    await this.dialog(name).locator("label").filter({ has: radio }).click();
    await expect(this.dialog(name).getByRole("radio", { name: startsWith(choice) })).toBeChecked();
    await this.press("esc");
    await expect(this.dialog(name)).toBeHidden();
  }

  /** One of the choices that are always in view: tab("State", "All"). */
  tab(group: string, choice: string): Locator {
    return this.main.getByRole("group", { name: group }).getByRole("button", { name: startsWith(choice) });
  }

  /* The workbench */

  /** One of the five live samples, by its title. */
  sample(title: string): Locator {
    return this.page.locator('[data-tour="samples"]').getByRole("link", { name: startsWith(title) });
  }

  /** An order line, counted from 1 as people do. */
  row(position: number): Locator {
    return this.page.locator(`[data-line-row="L${position}"]`);
  }

  get rows(): Locator {
    return this.page.locator("[data-line-row]");
  }

  /** The words in the document that a line was read from. */
  words(position: number): Locator {
    return this.page.locator(`[data-line-mark="L${position}"]`);
  }

  /** The one button that moves the order forward, whatever it says right now. */
  get nextStep(): Locator {
    return this.page.locator('[data-tour="approve"]').first();
  }

  /** Waits for the reveal to finish, however it is being shown. */
  async reviewed() {
    await expect(this.nextStep).toBeVisible();
    await expect(this.page.getByRole("button", { name: "Skip", exact: true })).toBeHidden();
  }

  get pasteBox(): Locator {
    return this.page.getByRole("textbox", { name: "Paste a request" });
  }

  /** Opens an empty workbench, pastes a request and waits for the order. */
  async paste(text: string) {
    await this.go("/");
    await this.pasteBox.fill(text);
    await this.page.getByRole("button", { name: "Read this request" }).click();
    await this.reviewed();
  }

  /** Approves the order on the workbench, whatever fixes it still has, and opens the quote. */
  async approve() {
    await expect(this.nextStep).toHaveText(ONE_CLICK);
    await this.nextStep.click();
    await this.page.getByRole("link", { name: "Open quote" }).click();
    await expect(this.page).toHaveURL(/\/quotes\/Q-\d+$/);
  }

  /** The quote as the customer gets it, without anything the desk keeps beside it. */
  get sheet(): Locator {
    return this.page.getByRole("region", { name: "The quote as it prints" });
  }

  /** Runs something that saves a file and hands back the file. */
  async save(action: () => Promise<unknown>): Promise<{ name: string; bytes: Buffer; text: string }> {
    const waiting = this.page.waitForEvent("download");
    await action();
    const download = await waiting;
    const bytes = await readFile(await download.path());
    return { name: download.suggestedFilename(), bytes, text: bytes.toString("utf8") };
  }
}

interface Fixtures {
  desk: Desk;
  problems: Problems;
}

export const test = base.extend<Fixtures>({
  problems: [
    async ({ context }, provide) => {
      const problems = new Problems(context);
      await provide(problems);
      expect(problems.unexpected, "The browser reported problems").toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page }, provide) => {
    await page.clock.install({ time: MORNING });
    await provide(page);
  },
  desk: async ({ page }, provide) => {
    await provide(new Desk(page));
  },
});
