import { randomBytes } from "node:crypto";
import { expect, test as base, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import { Companion } from "./companion";
import { startOn, TODAY } from "./day";
import { Talk } from "./talk";

export { expect, TODAY };

/**
 * An address for one visitor, from the block reserved for examples. Sign-ups are
 * limited per address, so without this one test could use up another's tries.
 */
export const someone = () => `2001:db8::${randomBytes(2).toString("hex")}:${randomBytes(2).toString("hex")}`;

/**
 * What Chrome says when something was fetched early for nothing. It waits a few
 * seconds before it does, so whether a test hears it depends on how long the test
 * takes. layout.spec.ts waits for it on purpose, and everywhere else ignores it.
 */
export const UNUSED = /was preloaded using link preload but not used/;

/** The animation library tells developers about their own settings. It never does in a production build. */
const DEVELOPERS_ONLY = /You have Reduced Motion enabled on your device/;

async function arrive(context: BrowserContext, today: string) {
  await context.addInitScript(startOn, today);
  await context.setExtraHTTPHeaders({ "x-forwarded-for": someone() });
}

/** Everything that went wrong behind the scenes. Every test fails if this isn't empty at the end. */
export class Problems {
  readonly found: string[] = [];
  private readonly allowed: RegExp[] = [];

  constructor(private readonly info: TestInfo) {}

  /** For noise a test makes on purpose. The reason ends up in the report. */
  allow(pattern: RegExp, why: string) {
    this.allowed.push(pattern);
    this.info.annotations.push({ type: "allowed", description: `${pattern}: ${why}` });
  }

  watch(context: BrowserContext) {
    context.on("console", (m) => {
      if (m.type() !== "error" && m.type() !== "warning") return;
      if (![UNUSED, DEVELOPERS_ONLY].some((re) => re.test(m.text()))) this.add(`Console ${m.type()}: ${m.text().slice(0, 600)}`);
    });
    context.on("weberror", (e) => this.add(`Uncaught: ${e.error().message.slice(0, 600)}`));
    context.on("requestfailed", (r) => {
      const why = r.failure()?.errorText ?? "";
      // The browser drops prefetches and finished downloads this way. Nothing failed.
      if (!why.includes("ERR_ABORTED")) this.add(`Request failed: ${r.method()} ${r.url()} ${why}`);
    });
    context.on("response", (r) => {
      if (r.status() >= 400) this.add(`${r.status()} from ${r.request().method()} ${r.url()}`);
    });
  }

  private add(line: string) {
    this.found.push(line);
  }

  get unexpected() {
    return this.found.filter((line) => !this.allowed.some((re) => re.test(line)));
  }
}

type Options = {
  /** The visitor's local date and time when the page opens. */
  today: string;
};

type Fixtures = {
  problems: Problems;
  /** The conversation on this page. */
  talk: Talk;
  /** What the assistant remembers and has planned. */
  companion: Companion;
  /** Someone else, on their own device: nothing stored, same screen size. */
  visitor: () => Promise<Page>;
};

export const test = base.extend<Options & Fixtures>({
  today: [TODAY, { option: true }],

  context: async ({ context, today }, run) => {
    await arrive(context, today);
    await run(context);
  },

  problems: [
    async ({ context }, run, info) => {
      const problems = new Problems(info);
      problems.watch(context);
      await run(problems);
      expect(problems.unexpected, "console errors and failed requests").toEqual([]);
    },
    { auto: true },
  ],

  talk: async ({ page }, run, info) => {
    const talk = new Talk(page);
    await run(talk);
    // What was said tells you more about a failure than a picture of the last few bubbles.
    if (info.status === info.expectedStatus || page.isClosed()) return;
    const lines = (await talk.read().catch(() => [])).map((m) => `${m.from.padEnd(5)} ${m.card ? `[${m.card}${m.state ? `: ${m.state}` : ""}] ` : ""}${m.text}`);
    await info.attach("thread", { body: lines.join("\n") || "(empty)", contentType: "text/plain" });
  },

  companion: async ({ page }, run) => run(new Companion(page)),

  visitor: async ({ browser, today, problems }, run) => {
    const contexts: BrowserContext[] = [];
    await run(async () => {
      const context = await browser.newContext();
      contexts.push(context);
      await arrive(context, today);
      problems.watch(context);
      return context.newPage();
    });
    await Promise.all(contexts.map((c) => c.close()));
  },
});
