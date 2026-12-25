/**
 * What every end-to-end file starts from: one browser, and pages that notice when something goes wrong
 * behind the visitor's back.
 */
import { mkdir } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { findPlaywright, HOW_TO_GET_PLAYWRIGHT } from "./playwright.mjs";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const thisFile = basename(process.argv[1] ?? "", ".test.mjs");

const playwright = findPlaywright();
if (!playwright) throw new Error(HOW_TO_GET_PLAYWRIGHT);

/** Where the app answers. scripts/e2e.mjs fills it in. */
export const HOME = process.env.E2E_URL;
if (!HOME) throw new Error("Start these with `npm run e2e`, or say where the app runs in E2E_URL.");

/** The windows RingBack has to look right in. */
export const SIZES = {
  desktop: [1440, 900],
  laptop: [1280, 720],
  "small laptop": [1024, 768],
  tablet: [768, 1024],
  phone: [390, 844],
  "small phone": [360, 740],
};

export const SHOPS = [
  { id: "northline", name: "Northline Plumbing & Drain", short: "Northline", code: "NL" },
  { id: "summit", name: "Summit Air Heating & Cooling", short: "Summit Air", code: "SA" },
  { id: "redcedar", name: "Redcedar Roofing", short: "Redcedar", code: "RC" },
];

export const SCREENS = [
  { path: "/", name: "simulator" },
  { path: "/board", name: "board" },
  { path: "/calls", name: "calls" },
  { path: "/revenue", name: "revenue" },
  { path: "/report", name: "report" },
  { path: "/roi", name: "roi" },
  { path: "/prospecting", name: "prospecting" },
  { path: "/settings", name: "settings" },
];

let launching;
/** One browser for each file. Every test gets a clean profile in it. */
export function browser() {
  launching ??= playwright.chromium.launch();
  return launching;
}
after(async () => {
  await (await launching)?.close();
});

/**
 * Collects what a visitor would never see but should not happen: anything in the console, a script that
 * threw, a request that failed or went to somebody else.
 */
export function watch(context) {
  const noise = [];
  const add = (page, what) => {
    let path = "";
    try {
      path = new URL(page.url()).pathname;
    } catch {
      // It has not opened anything yet.
    }
    noise.push(`${path} ${what}`);
  };
  context.on("console", (message) => {
    if (["warning", "error", "assert"].includes(message.type())) {
      add(message.page(), `console ${message.type()}: ${message.text()}`);
    }
  });
  context.on("weberror", (error) => {
    add(error.page(), `threw: ${error.error().message}`);
  });
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== new URL(HOME).origin) {
      add(request.frame().page(), `asked ${url.host} for ${url.pathname}`);
    }
  });
  context.on("response", (response) => {
    if (response.status() >= 400) {
      add(response.frame().page(), `got ${response.status()} for ${response.url()}`);
    }
  });
  return noise;
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);

/** Where the picture of a failed test goes, relative to the project. */
async function picture(page, name) {
  const file = join(root, ".artifacts", "e2e", thisFile, `${slug(name)}.png`);
  await mkdir(dirname(file), { recursive: true });
  await page.screenshot({ path: file, animations: "disabled" });
  return relative(root, file);
}

/** A window of one of the sizes above, on a computer or on something you touch. */
export async function openContext({ size = "desktop", motion = false, ...rest } = {}) {
  const [width, height] = typeof size === "string" ? SIZES[size] : size;
  const touch = width < 1024;
  return (await browser()).newContext({
    baseURL: HOME,
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    locale: "en-CA",
    reducedMotion: motion ? "no-preference" : "reduce",
    ...rest,
  });
}

/**
 * One thing somebody does with the product. `play` gets a fresh browser profile, so nothing from one
 * scene is there in the next. The scene fails when `play` throws, and also when the page made any noise.
 *
 * `play` gets `step(name, does)` for a part that can go wrong on its own: it is counted by itself, has
 * its own picture, and the parts after it are still played.
 *
 * Options: `size` from SIZES, `motion` to keep the animations, `allow` for noise that is expected (a list
 * of patterns), `timeout`, and anything `browser.newContext` takes.
 */
export function scene(name, options, play) {
  const { allow = [], timeout = 60_000, skip, ...window } = options;
  test(name, { timeout, skip }, async (t) => {
    const context = await openContext(window);
    context.setDefaultTimeout(10_000);
    const noise = watch(context);
    const page = await context.newPage();

    /** Runs one part, listens for noise, and puts a picture beside whatever went wrong. */
    let reported = 0;
    const attempt = async (title, does) => {
      try {
        await does();
        const heard = [...new Set(noise.slice(reported))];
        reported = noise.length;
        const unexpected = heard.filter((line) => !allow.some((ok) => ok.test(line)));
        if (unexpected.length > 0) {
          throw new Error(`Should have been quiet, but:\n${unexpected.join("\n")}`);
        }
      } catch (error) {
        const open = context.pages().find((each) => !each.isClosed()) ?? page;
        const where = await picture(open, title).catch(() => null);
        if (where) error.message += `\nPicture: ${where}`;
        throw error;
      }
    };
    const step = (title, does) => t.test(title, () => attempt(`${name} ${title}`, does));

    try {
      await attempt(name, () =>
        play({ page, context, step, phone: page.viewportSize().width < 768 }),
      );
    } finally {
      await context.close();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Getting around                                                      */
/* ------------------------------------------------------------------ */

/** Opens a page and waits until the real content has taken the place of the blanks. */
export async function open(page, path) {
  await page.goto(path);
  await settled(page);
}

/** The demo clock is drawn once the app knows what day it is, and so is everything else. */
export async function settled(page) {
  await page.locator("header time").first().waitFor();
}

/** Puts everything back from the menu, the way a rep does between two calls. */
export async function resetDemo(page) {
  const menu = page.getByRole("button", { name: "Demo options" });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("menuitem", { name: "Reset demo" }).click();
  } else {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("dialog", { name: "More" }).getByText("Reset demo").click();
  }
  const window = page.getByRole("dialog", { name: "Reset the demo?" });
  await window.getByRole("button", { name: "Reset demo" }).click();
  await window.waitFor({ state: "detached" });
}

/** The path to a screen, for one shop. */
export const at = (path, shop) => (shop ? `${path}?shop=${shop}` : path);

/** Text the way somebody reads it: one space where the page has a line break or a fixed space. */
export async function textOf(locator) {
  return tidy(await locator.innerText());
}

export const tidy = (text) => text.replace(/\s+/g, " ").trim();

/** "$17,175" is 17175. */
export const dollars = (text) => {
  const found = /\$([\d,]+)/.exec(text)?.[1];
  return found === undefined ? null : Number(found.replaceAll(",", ""));
};

/** Anything a visitor should never read: an empty template, a missing value, a broken sum. */
export const LEFTOVERS = /\{\w+\}|\bundefined\b|\bNaN\b|\[object|\bnull\b|Infinity|\$-|--\d/;
