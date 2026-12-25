import { expect, type Locator, type Page } from "@playwright/test";

export type Preset = "dinner" | "flight" | "receipt" | "briefing" | "package" | "call";
export const PRESETS: readonly Preset[] = ["dinner", "flight", "receipt", "briefing", "package", "call"];

/** One message as a person sees it. */
export type Line = {
  id: string;
  from: string;
  kind: string;
  text: string;
  card?: string;
  state?: string;
};

const FULL = '[data-testid="immersive"]:visible';
const DOCK = '[data-testid="dock"]:has([role="log"]:visible)';
const PHONE = '[data-testid="phone"]';

/** Whichever thread is on screen. A selector rather than a lookup, so it stays right while one takes over from another. */
export const THREAD = [
  FULL,
  `body:not(:has(${FULL})) ${DOCK}`,
  `body:not(:has(${FULL})):not(:has([data-testid="dock"] [role="log"]:visible)) ${PHONE}`,
].join(", ");

/**
 * The page can be read before it can be used. This waits until React has taken over
 * and what measures the page has had a few frames to look. Nothing on the page says
 * so, which is why this has to look under the hood.
 */
export async function takenOver(page: Page) {
  await page.waitForFunction(() => {
    const phone = document.querySelector('[data-testid="phone"]') ?? document.querySelector("main");
    return phone !== null && Object.keys(phone).some((key) => key.startsWith("__react"));
  });
  await page.evaluate(async () => {
    for (let frames = 0; frames < 4; frames++) await new Promise(requestAnimationFrame);
  });
}

/** The conversation with TextPilot, in whichever thread is on screen. */
export class Talk {
  readonly thread: Locator;
  readonly log: Locator;
  readonly messages: Locator;
  readonly mine: Locator;
  readonly replies: Locator;
  readonly offers: Locator;
  readonly typing: Locator;
  readonly composer: Locator;
  readonly send: Locator;

  constructor(readonly page: Page) {
    this.thread = page.locator(THREAD);
    this.log = this.thread.getByRole("log", { name: "Messages with TextPilot" });
    this.messages = this.log.locator("[data-message-id]");
    this.mine = this.log.locator('[data-from="me"]');
    this.replies = this.log.locator('[data-from="pilot"]');
    this.offers = this.thread.getByTestId("offers").getByRole("button");
    this.typing = this.thread.getByTestId("typing");
    this.composer = this.thread.getByRole("textbox", { name: "Text TextPilot" });
    this.send = this.thread.getByRole("button", { name: "Send", exact: true });
  }

  /** The page, ready to text. Unless told otherwise there's no opening demo and replies come at once. */
  async open(path = "/?auto=0&pace=0") {
    await this.page.goto(path);
    await expect(this.messages.first()).toBeAttached();
    await takenOver(this.page);
  }

  /** The whole reply is in: every reply ends by suggesting something to say next. */
  async settled(timeout = 6_000) {
    await expect(this.typing).toHaveCount(0, { timeout });
    await expect(this.offers.first()).toBeAttached({ timeout });
  }

  /** Do something that sends a text, and wait for all of the reply. */
  async after(act: () => Promise<unknown>, timeout?: number) {
    const before = await this.mine.count();
    await act();
    await expect.poll(() => this.mine.count(), { message: "the text landed in the thread" }).toBeGreaterThan(before);
    await this.settled(timeout);
  }

  /** Type something and send it. On a small screen that's done in full-screen Messages, which the strip along the bottom opens. */
  async say(text: string) {
    if (this.page.viewportSize()!.width < 1024 && !(await this.fullScreen.isVisible())) {
      await this.page.getByTestId("dock").getByRole("button").click();
      await expect(this.fullScreen).toBeVisible();
    }
    await this.after(async () => {
      await this.composer.fill(text);
      await this.send.click();
    });
  }

  /** Tap a quick reply. */
  async tap(offer: string) {
    await this.after(() => this.offer(offer).click());
  }

  /** Tap a preset on the page itself. On a phone that means leaving full-screen Messages first. */
  async play(preset: Preset) {
    if (await this.fullScreen.isVisible()) await this.back();
    await this.after(() => this.preset(preset).click());
  }

  /** Messages filling the whole screen, on a phone. */
  get fullScreen() {
    return this.page.getByTestId("immersive");
  }

  /** From full-screen Messages back to the page. */
  async back() {
    await this.fullScreen.getByRole("button", { name: /^(?:Back|Close|Done)/ }).first().click();
    await expect(this.fullScreen).toBeHidden();
  }

  /** The small thread at the edge of the screen, for when the phone has scrolled away. */
  async openDock() {
    const dock = this.page.getByTestId("dock");
    if (await dock.getByRole("log").isVisible()) return;
    await dock.getByRole("button").or(dock.getByRole("textbox")).first().click();
    await expect(dock.getByRole("log")).toBeVisible();
  }

  offer(text: string) {
    return this.thread.getByTestId("offers").getByRole("button", { name: text, exact: true });
  }

  preset(id: Preset) {
    return this.page.locator(`[data-preset="${id}"]`).filter({ visible: true }).first();
  }

  offered() {
    return this.offers.allInnerTexts().then((all) => all.map((t) => t.trim()));
  }

  /** The newest card of a kind. */
  card(kind: string) {
    return this.log.locator(`[data-card="${kind}"]`).last();
  }

  /** What TextPilot last said in words. */
  get lastReply() {
    return this.log.locator('[data-from="pilot"][data-kind="text"]').last();
  }

  /** The whole thread, oldest first. Only the words: not the time beside a message or the receipt below it. */
  read(): Promise<Line[]> {
    return this.messages.evaluateAll((all) =>
      all.map((el) => {
        const { messageId = "", from = "", kind = "" } = (el as HTMLElement).dataset;
        const card = el.querySelector<HTMLElement>("[data-card]")?.dataset;
        const words: string[] = [];
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const text = walk.currentNode.textContent?.trim();
          if (text && !walk.currentNode.parentElement?.closest('[aria-hidden="true"]')) words.push(text);
        }
        const text = words.join(" ").replace(/ (?:Delivered|Read(?: \d{1,2}:\d\d [AP]M)?)$/, "");
        return { id: messageId, from, kind, text, card: card?.card, state: card?.state };
      }),
    );
  }

  /** Cards in the thread as `kind:state`, oldest first. Handy for “nothing was booked”. */
  async states() {
    return (await this.read()).flatMap((m) => (m.card ? [`${m.card}:${m.state ?? ""}`] : []));
  }
}
