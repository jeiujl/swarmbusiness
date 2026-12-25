/*
 * Pictures of the page and its key states at every size, light and dark, put
 * together on labelled sheets so that one person can look over everything.
 *
 *   npx tsx tests/support/capture.ts                       every size, a few minutes
 *   npx tsx tests/support/capture.ts --only=390x844        one size, under a minute
 *   npx tsx tests/support/capture.ts --only=1440x900,360x740 --theme=dark --state=dinner,share
 *
 *   --url=http://localhost:3100   the site to look at (or BASE_URL)
 *   --out=test-results/capture    where the pictures go
 *
 * For each size and theme: `page` is the whole page cut into screens, `states` is
 * what the window shows, and `thread` is the phone alone, close enough to read.
 * Every picture is also kept on its own, next to the sheets.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, devices, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { still } from "./audit";
import { Companion } from "./companion";
import { startOn, TODAY } from "./day";
import { Talk } from "./talk";

const SIZES = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 740],
] as const;
const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];

const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const list = (name: string) => flag(name)?.split(",").filter(Boolean);

const URL_ = (flag("url") ?? process.env.BASE_URL ?? "http://localhost:3100").replace(/\/$/, "");
const OUT = resolve(flag("out") ?? "test-results/capture");
const ONLY = list("only");
const ONLY_THEMES = list("theme");
const ONLY_STATES = list("state");

type Eyes = { page: Page; talk: Talk; companion: Companion; small: boolean };
type State = {
  name: string;
  /** What to look at. On a small screen the thread is the whole window anyway. */
  view?: "thread";
  go: (eyes: Eyes) => Promise<unknown>;
};

const quiet = "/?auto=0&pace=0";

const fresh = async ({ page, talk }: Eyes, path = quiet) => {
  await page.evaluate(() => sessionStorage.clear()).catch(() => undefined);
  await talk.open(path);
};

const thread = (name: string, go: State["go"]): State => ({ name, view: "thread", go });

const section = (id: string): State => ({
  name: id,
  go: async ({ page, talk }) => {
    if (await talk.fullScreen.isVisible()) await talk.back();
    await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  },
});

/** In order: most carry on from the one before, the way a visitor would. */
const STATES: State[] = [
  { name: "arriving", go: (eyes) => fresh(eyes) },
  {
    name: "demo typing",
    go: async (eyes) => {
      await fresh(eyes, "/");
      await eyes.page.waitForFunction(() => [...document.querySelectorAll("textarea, input")].some((el) => /^Book din/.test((el as HTMLInputElement).value)), null, {
        timeout: 8_000,
      });
    },
  },
  { name: "dinner held", go: async (eyes) => fresh(eyes).then(() => eyes.talk.play("dinner")) },
  { name: "dinner booked", go: ({ talk }) => talk.tap("Book it") },
  { name: "companion", go: ({ companion }) => companion.open() },
  { name: "companion row", go: ({ companion }) => companion.openRow("dinner-spot") },
  { name: "companion calendar", go: ({ companion }) => companion.section("calendar").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" })) },
  { name: "companion end", go: ({ companion }) => companion.panel.getByRole("region").last().evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" })) },
  {
    name: "companion undo",
    go: async ({ companion }) => {
      await companion.row("dinner-spot").getByRole("button", { name: "Forget" }).click();
      await companion.undo.first().waitFor();
    },
  },
  thread("dinner group", async ({ talk, companion }) => {
    if (await companion.covers()) await companion.close();
    await talk.tap("Text the group");
  }),
  thread("dinner replied", ({ talk }) => talk.tap("Send it")),
  thread("flight dropped", ({ talk }) => talk.play("flight")),
  thread("flight booked", ({ talk }) => talk.tap("Grab it")),
  thread("receipt draft", ({ talk }) => talk.play("receipt")),
  thread("receipt paid", ({ talk }) => talk.tap("Send it")),
  thread("briefing", ({ talk }) => talk.play("briefing")),
  thread("package moving", ({ talk }) => talk.play("package")),
  thread("package delivered", ({ talk }) => talk.tap("Side gate is good")),
  thread("call", ({ talk }) => talk.play("call")),
  thread("call follow-up", ({ talk }) => talk.tap("Draft the follow-up")),
  thread("reminder", ({ talk }) => talk.say("remind me to call mom at 6")),
  thread("what it knows", ({ talk }) => talk.say("what do you know about me")),
  thread("plans link", ({ talk }) => talk.say("how much is it")),
  thread("card number", ({ talk }) => talk.say("my card is 4111 1111 1111 1111")),
  thread("long text", ({ talk }) =>
    talk.say("can you help me plan the weekend because everyone wants something else and I would like to be home by nine if at all possible ".repeat(3)),
  ),
  thread("emoji", ({ talk }) => talk.say("🙏")),
  thread("texting", ({ talk }) => talk.composer.fill("Remind me to")),
  thread("things to try", ({ talk }) => talk.thread.getByRole("button", { name: "Things to try" }).click()),
  thread("contact details", async ({ page, talk }) => {
    await page.keyboard.press("Escape");
    await talk.thread.getByRole("button", { name: /contact details/ }).click();
  }),
  thread("start over", ({ talk }) => talk.thread.getByRole("button", { name: "Start over" }).click()),
  thread("reactions", async ({ page, talk }) => {
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await talk.lastReply.press("Enter");
  }),
  {
    name: "dock",
    go: async ({ page, talk, small }) => {
      await page.keyboard.press("Escape");
      if (small) return Promise.reject(new Error("Full-screen Messages takes its place here"));
      await page.locator("#pricing").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await talk.openDock();
    },
  },
  {
    name: "email wrong",
    go: async (eyes) => {
      await fresh(eyes);
      const field = eyes.page.locator("#top").getByRole("textbox", { name: /email/i });
      await field.fill("nadia@");
      await field.press("Enter");
      await field.scrollIntoViewIfNeeded();
    },
  },
  {
    name: "email sent",
    go: async ({ page }) => {
      const field = page.locator("#top").getByRole("textbox", { name: /email/i });
      await field.fill("nadia@example.com");
      await field.press("Enter");
      await field.waitFor({ state: "detached" });
    },
  },
  ...["share", "waitlist"].map(section),
  { name: "privacy", go: ({ page }) => page.goto("/privacy") },
  { name: "broken link", go: ({ page }) => page.goto("/s/not-a-conversation") },
  { name: "no such page", go: ({ page }) => page.goto("/nothing-here") },
];

type Shot = {
  name: string;
  file: string;
  width: number;
  height: number;
  /** Only the phone, rather than everything in the window. */
  close?: boolean;
  problem?: string;
};

/** The phone with a little of the page around it, as much of it as is in the window. */
function around(box: { x: number; y: number; width: number; height: number }, width: number, height: number) {
  const x = Math.max(0, box.x - 12);
  const y = Math.max(0, box.y - 12);
  return { x, y, width: Math.min(width, box.x + box.width + 12) - x, height: Math.min(height, box.y + box.height + 12) - y };
}

/** The site answers every one of these from a script, so nothing is ever signed up. */
const noList = (page: Page) => page.route("**/api/waitlist", (route) => route.fulfill({ json: { ok: true, stored: false } }));

async function visit(browser: Browser, width: number, height: number, theme: Theme) {
  const touch = width < 1024;
  const context = await browser.newContext({
    baseURL: URL_,
    viewport: { width, height },
    colorScheme: theme,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    deviceScaleFactor: 2,
    hasTouch: touch,
    isMobile: touch,
    ...(width < 500 && { userAgent: devices["iPhone 15"].userAgent }),
  });
  context.setDefaultTimeout(4_000);
  // The compiler that runs this file labels functions with a helper the page doesn't have.
  await context.addInitScript("globalThis.__name ??= (f) => f");
  // The same day every time, so two runs can be compared.
  await context.addInitScript(startOn, TODAY);
  const page = await context.newPage();
  await noList(page);
  return { context, page };
}

/** The whole page from top to bottom, once everything that loads late has been given the chance. */
async function wholePage(page: Page, file: string): Promise<Shot> {
  await new Talk(page).open(quiet);
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise(requestAnimationFrame);
    }
    scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await still(page);
  const { width, height } = await page.evaluate(() => ({ width: innerWidth, height: document.documentElement.scrollHeight }));
  await page.screenshot({ path: file, fullPage: true, animations: "disabled", scale: "css" });
  return { name: "page", file, width, height };
}

async function keyStates(page: Page, dir: string, width: number, height: number): Promise<Shot[]> {
  const eyes: Eyes = { page, talk: new Talk(page), companion: new Companion(page), small: width < 1024 };
  const shots: Shot[] = [];
  const wanted = STATES.map((s) => !ONLY_STATES || ONLY_STATES.some((o) => s.name.startsWith(o)));
  const last = wanted.lastIndexOf(true);
  for (const [i, state] of STATES.slice(0, last + 1).entries()) {
    // The ones in between still have to happen, or the wanted one wouldn't look as it does.
    const problem = await state.go(eyes).then(
      () => undefined,
      (e: Error) => e.message.split("\n")[0].replace(/\u001b\[\d+m/g, "").slice(0, 120),
    );
    if (!wanted[i]) continue;
    // Otherwise whatever was tapped last looks hovered in every picture after it.
    if (!eyes.small) await page.mouse.move(1, 1);
    await still(page).catch(() => undefined);
    const file = join(dir, `${String(i + 1).padStart(2, "0")}-${state.name.replace(/\W+/g, "-")}.png`);
    const animations = state.name === "demo typing" ? "allow" : "disabled";
    const phone = state.view === "thread" && !eyes.small ? await page.getByTestId("phone").boundingBox() : null;
    if (phone) await page.screenshot({ path: file, animations, clip: around(phone, width, height) });
    else await page.screenshot({ path: file, animations, scale: width < 500 ? "device" : "css" });
    shots.push({ name: state.name, file, problem, ...(phone ? { ...around(phone, width, height), close: true } : { width, height }) });
  }
  return shots;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tiles small enough to see together and big enough to read. */
const tileWidth = (width: number) => (width >= 1024 ? 720 : width >= 600 ? 480 : width);

async function sheet(context: BrowserContext, title: string, tiles: string[], tile: number, columns: number, file: string) {
  const page = await context.newPage();
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; padding: 28px; width: max-content; background: #8a8a90; color: #fff; font: 500 15px/1.3 system-ui, sans-serif }
    h1 { margin: 0 0 18px; font-size: 24px }
    main { display: grid; grid-template-columns: repeat(${columns}, ${tile}px); gap: 22px 18px; align-items: start }
    figure { margin: 0 } figcaption { margin-bottom: 6px } figcaption.bad { color: #ffe08a }
    .pic { overflow: hidden; background-repeat: no-repeat; outline: 1px solid #0003 }
  </style><h1>${escape(title)}</h1><main>${tiles.join("")}</main>`;
  const source = file.replace(/\.png$/, ".html");
  await writeFile(source, html);
  await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
  const size = await page.evaluate(() => ({ width: document.body.scrollWidth, height: document.documentElement.scrollHeight }));
  await page.setViewportSize({ width: Math.min(size.width, 6000), height: Math.min(size.height, 8000) });
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
  return file;
}

const picture = (shot: Shot, tile: number, from = 0, tall = shot.height) => {
  const scale = tile / shot.width;
  const at = `${pathToFileURL(shot.file).href}`;
  return `<div class="pic" style="width:${tile}px;height:${Math.round(tall * scale)}px;background-image:url('${at}');background-size:${tile}px auto;background-position:0 ${-Math.round(from * scale)}px"></div>`;
};

async function captureSize(browser: Browser, plain: BrowserContext, width: number, height: number) {
  const size = `${width}x${height}`;
  const themes = THEMES.filter((t) => !ONLY_THEMES || ONLY_THEMES.includes(t));
  const tile = tileWidth(width);
  const from = Date.now();

  const results = await Promise.all(
    themes.map(async (theme) => {
      const dir = join(OUT, `${size}-${theme}`);
      await mkdir(dir, { recursive: true });
      const { context, page } = await visit(browser, width, height, theme);
      const whole = ONLY_STATES && !ONLY_STATES.includes("page") ? undefined : await wholePage(page, join(dir, "00-page.png"));
      const shots = ONLY_STATES?.join() === "page" ? [] : await keyStates(page, dir, width, height);
      await context.close();
      return { theme, whole, shots };
    }),
  );

  const made: string[] = [];
  for (const { theme, whole, shots } of results) {
    if (whole) {
      const slice = Math.round(whole.width >= 1024 ? height * 1.5 : height * 2);
      const cuts = Array.from({ length: Math.ceil(whole.height / slice) }, (_, i) => i * slice);
      const tiles = cuts.map(
        (y, i) => `<figure><figcaption>${i + 1} of ${cuts.length}, from ${y}px</figcaption>${picture(whole, tile, y, Math.min(slice, whole.height - y))}</figure>`,
      );
      made.push(await sheet(plain, `${width} × ${height}, ${theme}: the whole page`, tiles, tile, width >= 1024 ? 3 : 6, join(OUT, `page-${size}-${theme}.png`)));
    }
    for (const close of [false, true]) {
      const some = shots.filter((s) => !!s.close === close);
      if (!some.length) continue;
      const wide = close ? Math.round(Math.max(...some.map((s) => s.width))) : tile;
      const columns = close ? 7 : width >= 1024 ? 4 : width >= 600 ? 6 : 9;
      const tiles = some.map(
        (s) => `<figure><figcaption${s.problem ? ' class="bad"' : ""}>${escape(s.name)}${s.problem ? `. Not reached: ${escape(s.problem)}` : ""}</figcaption>${picture(s, wide)}</figure>`,
      );
      const kind = close ? "thread" : "states";
      made.push(await sheet(plain, `${width} × ${height}, ${theme}: ${close ? "the phone, close up" : "key states"}`, tiles, wide, columns, join(OUT, `${kind}-${size}-${theme}.png`)));
    }
  }
  console.log(`\n${size}, ${Math.round((Date.now() - from) / 1000)}s`);
  for (const file of made) console.log(`  ${file}`);
  const missed = results.flatMap(({ theme, shots }) => shots.filter((s) => s.problem).map((s) => `  not reached, ${theme}: ${s.name}: ${s.problem}`));
  if (missed.length) console.log(missed.join("\n"));
  return missed.length;
}

async function main() {
  const sizes = SIZES.filter(([w, h]) => !ONLY || ONLY.includes(`${w}x${h}`) || ONLY.includes(String(w)));
  if (!sizes.length) throw new Error(`No such size. Choose from ${SIZES.map((s) => s.join("x")).join(", ")}.`);
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const plain = await browser.newContext();
  let missed = 0;
  try {
    for (const [width, height] of sizes) missed += await captureSize(browser, plain, width, height);
  } finally {
    await browser.close();
  }
  if (missed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
