import type { Page, Route } from "@playwright/test";
import { VOICES } from "@/content/landing";
import { Studio } from "../support/studio";
import { expect, test } from "../support/test";
import { BANNED, invented, PHONE, PRETEND_PHONE, unlike } from "../support/voice";

/* What the page claims, and whether it's so. */

const SCREENS = { tag: ["@desktop", "@phone"] };

/** Every word on the page outside the thread, in closed answers, labels and picture descriptions as well. */
const words = (page: Page) =>
  page.evaluate(() => {
    const outside = 'script, style, noscript, [data-testid="phone"], [data-testid="dock"], [data-testid="immersive"], [data-testid="companion"]';
    const said: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n instanceof Element && n.matches(outside) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (n instanceof Text) said.push(n.data);
      else if (n instanceof Element) for (const name of ["aria-label", "alt", "placeholder", "title"]) said.push(n.getAttribute(name) ?? "");
    }
    return said.map((s) => s.trim()).filter(Boolean);
  });

test.describe("claims", () => {
  test("the quotes say they’re samples, right where they are", SCREENS, async ({ page, talk }) => {
    await talk.open();
    const voices = page.locator("#voices");
    const label = voices.getByText(/\bsamples?\b/i).first();
    const first = voices.getByText(VOICES[0].texts[0], { exact: true });
    await first.scrollIntoViewIfNeeded();
    await expect(label).toBeInViewport();
    const [note, quote] = [(await label.boundingBox())!, (await first.boundingBox())!];
    expect(quote.y, "said before the first one").toBeGreaterThanOrEqual(note.y + note.height);
    expect(await label.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), "in letters you’d read").toBeGreaterThanOrEqual(14);
    for (const text of VOICES.flatMap((v) => v.texts)) await expect(voices.getByText(text, { exact: true })).toBeVisible();

    for (const json of await page.locator('script[type="application/ld+json"]').allTextContents()) {
      expect(json, "what search engines are told").not.toMatch(/review|rating/i);
    }
  });

  test("no crowds, ratings, queues or countdowns", async ({ page, talk }) => {
    await talk.open();
    expect(invented((await words(page)).join(" "))).toEqual([]);
    await page.goto("/privacy");
    expect(invented((await words(page)).join(" "))).toEqual([]);
  });

  test("the only count is of what this visitor did", async ({ page, talk }) => {
    await talk.open();
    const tally = page.locator("#voices").getByRole("heading").first();
    await expect(tally).not.toContainText(/\d/);
    await talk.play("dinner");
    await expect(tally).toContainText("1 text.");
    await talk.tap("Book it");
    await expect(tally).toContainText("2 texts.");
    await expect(tally).toContainText(/\d things? done\./);
    await expect(tally).toContainText("1 thing remembered.");
  });

  test("every phone number is a made-up one, and the page says so", async ({ page, talk }) => {
    await talk.open();
    const numbers = (await words(page)).join(" ").match(PHONE) ?? [];
    expect(numbers.length, "the demo number is on the page").toBeGreaterThan(0);
    for (const number of numbers) expect(number).toMatch(PRETEND_PHONE);
    const dials = await page.locator('a[href^="tel:"], a[href^="sms:"]').evaluateAll((all) => all.map((a) => a.getAttribute("href")));
    for (const href of dials) expect(href).toMatch(/\+141555501\d\d\b/);
    await expect(page.locator("section", { hasText: "555-0132" }).getByText(/demo number/i).first()).toBeVisible();
  });

  test("it says it’s a demo, and that it isn’t Apple’s", SCREENS, async ({ page, talk }) => {
    await talk.open();
    const foot = page.getByRole("contentinfo");
    await expect(foot).toContainText(/\bdemo\b/i);
    await expect(foot).toContainText(/made up/i);
    await expect(foot).toContainText(/iPhone, iMessage and Apple are trademarks of Apple Inc\./);
    await expect(foot).toContainText(/isn’t affiliated with or endorsed by Apple/);
    await expect(page.locator("#pricing")).toContainText(/nobody is charged today/i);
  });

  test("the companion says which parts are samples", async ({ talk, companion }) => {
    await talk.open();
    await companion.open();
    await expect(companion.panel).toContainText(/sample notes/i);
    await expect(companion.section("calendar")).toContainText(/demo calendar, not yours/i);
    await expect(companion.panel).toContainText(/Nothing here is connected to yours/i);
  });

  test("it’s written the way the house writes", async ({ page, talk, problems }) => {
    problems.allow(/^404 from GET .*nothing-here|Console error: Failed to load resource: .*404/, "asking for a page that isn’t there");
    for (const path of ["/?auto=0&pace=0", "/privacy", "/nothing-here"]) {
      await (path.startsWith("/?") ? talk.open(path) : page.goto(path));
      const said = await words(page);
      expect.soft(said.flatMap(unlike), path).toEqual([]);
      // Words, that is. The keys of a keyboard are capitals too.
      const shouting = await page.evaluate(() =>
        [...document.querySelectorAll("body *")]
          .filter((el) => [...el.childNodes].some((n) => n instanceof Text && n.data.trim().length > 1) && getComputedStyle(el).textTransform === "uppercase" && el.checkVisibility())
          .map((el) => el.textContent?.trim().slice(0, 60)),
      );
      expect.soft(shouting, `all capitals on ${path}`).toEqual([]);
    }
  });
});

test.describe("links", () => {
  test("every one of them leads somewhere", async ({ page, talk, request, baseURL }) => {
    for (const from of ["/?auto=0&pace=0", "/privacy"]) {
      await (from.startsWith("/?") ? talk.open(from) : page.goto(from));
      const links = await page.locator("a[href]").evaluateAll((all) =>
        all.map((a) => ({ words: (a.getAttribute("aria-label") ?? a.textContent ?? "").trim(), raw: a.getAttribute("href")!, href: (a as HTMLAnchorElement).href })),
      );
      expect(links.length).toBeGreaterThan(0);
      for (const { words, raw, href } of links) {
        expect.soft(words, `a name for ${raw}`).toMatch(/\S/);
        expect.soft(words, "no arrow after it").not.toMatch(/[→›»↗➔]$/);
        const to = new URL(href);
        if (!/^https?:$/.test(to.protocol)) {
          expect.soft(href, words).toMatch(/^(?:mailto:[^@]+@[^@]+\.example|tel:\+1415555\d{4}|sms:\+1415555\d{4})$/);
          continue;
        }
        expect.soft(to.origin, `“${words}” stays on the site`).toBe(new URL(baseURL!).origin);
        const res = await request.get(to.pathname + to.search);
        expect.soft(res.status(), `“${words}” to ${raw}`).toBeLessThan(400);
        if (to.hash && to.pathname === "/") await expect.soft(page.locator(from === "/privacy" ? "html" : `[id="${to.hash.slice(1)}"]`), `“${words}” to ${raw}`).toHaveCount(1);
      }
    }
  });

  test("nothing on the page talks to anyone else", async ({ page, talk, context, baseURL }) => {
    const elsewhere: string[] = [];
    context.on("request", (r) => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL!).origin) elsewhere.push(r.url());
    });
    await talk.open();
    await talk.play("dinner");
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForLoadState("networkidle");
    expect(elsewhere).toEqual([]);
  });
});

test.describe("the sign-up form says what really happened", () => {
  const SAVED = "You’re on the list.";
  const answers: { when: string; give: (route: Route) => Promise<void>; says: string; done?: true }[] = [
    { when: "it was saved", give: (r) => r.fulfill({ json: { ok: true, stored: true } }), says: SAVED, done: true },
    { when: "there’s no list behind it", give: (r) => r.fulfill({ json: { ok: true, stored: false } }), says: "isn’t connected to a list", done: true },
    { when: "the server won’t take the address", give: (r) => r.fulfill({ status: 400, json: { ok: false, error: "No." } }), says: "doesn’t look like an email address" },
    { when: "there were too many tries", give: (r) => r.fulfill({ status: 429, json: { ok: false, error: "No." } }), says: "a few minutes" },
    { when: "the server is having a bad day", give: (r) => r.fulfill({ status: 500, body: "<h1>Oops</h1>" }), says: "nothing was saved" },
    { when: "the answer makes no sense", give: (r) => r.fulfill({ status: 200, body: "<h1>Hotel wifi</h1>" }), says: "nothing was saved" },
    { when: "the connection drops", give: (r) => r.abort("connectionreset"), says: "didn’t go through" },
  ];

  for (const { when, give, says, done } of answers) {
    test(`when ${when}`, async ({ page, talk, problems }) => {
      problems.allow(/^(?:400|429|500) from POST .*waitlist|Failed to load resource|^Request failed: POST .*waitlist/, "the answer this test is about");
      await page.route("**/api/waitlist", give);
      await talk.open();
      const section = page.locator("#waitlist");
      const field = section.getByRole("textbox", { name: /email/i });
      await field.fill("nadia@example.com");
      await section.getByRole("button", { name: /^Join/ }).click();

      const answer = section.getByRole("status").filter({ hasText: says });
      await expect(answer).toBeVisible();
      if (says !== SAVED) await expect(page.locator("body")).not.toContainText(SAVED);
      if (done) {
        await expect(field, "nothing left to fill in").toHaveCount(0);
        await expect(answer).toBeFocused();
        return;
      }
      await expect(field, "still there to try again").toHaveValue("nadia@example.com");
      await page.route("**/api/waitlist", (r) => r.fulfill({ json: { ok: true, stored: true } }));
      await field.press("Enter");
      await expect(section).toContainText(SAVED);
    });
  }

  test("when there’s no connection at all", async ({ page, talk, context, problems }) => {
    problems.allow(/ERR_INTERNET_DISCONNECTED/, "going offline on purpose");
    await talk.open();
    await new Studio(page).open("a sample"); // Everything the page fetches late has arrived.
    const section = page.locator("#waitlist");
    await section.getByRole("textbox", { name: /email/i }).fill("nadia@example.com");
    await context.setOffline(true);
    await section.getByRole("button", { name: /^Join/ }).click();
    await expect(section.getByRole("status").filter({ hasText: /You’re offline/ })).toBeVisible();
    await context.setOffline(false);
  });

  test("a slip is caught before anything is sent", SCREENS, async ({ page, talk }) => {
    let asked = 0;
    await page.route("**/api/waitlist", (r) => {
      asked++;
      return r.fulfill({ json: { ok: true, stored: false } });
    });
    await talk.open();
    const section = page.locator("#waitlist");
    const field = section.getByRole("textbox", { name: /email/i });
    for (const slip of ["", "nadia", "nadia@", "nadia@example", "nadia @example.com"]) {
      await field.fill(slip);
      await section.getByRole("button", { name: /^Join/ }).click();
      await expect(section.getByRole("status").filter({ hasText: /doesn’t look like an email address/ })).toBeVisible();
      await expect(field, "ready to be fixed").toBeFocused();
    }
    expect(asked).toBe(0);
  });

  test("pressing it twice signs up once, and people never meet the trap for robots", async ({ page, talk }) => {
    const asked: unknown[] = [];
    let answer = () => {};
    const waited = new Promise<void>((done) => (answer = done));
    await page.route("**/api/waitlist", async (r) => {
      asked.push(r.request().postDataJSON());
      await waited;
      await r.fulfill({ json: { ok: true, stored: true } });
    });
    await talk.open();
    const section = page.locator("#waitlist");
    const trap = section.locator('input[name="website"]');
    expect(await trap.evaluate((el) => (el as HTMLElement).tabIndex), "the keyboard skips it").toBe(-1);
    await expect(section.getByRole("textbox"), "a screen reader finds one field").toHaveCount(1);

    await section.getByRole("textbox").fill("nadia@example.com");
    await section.getByRole("button", { name: /^Join/ }).dblclick();
    answer();
    await expect(section).toContainText(SAVED);
    expect(asked).toEqual([expect.objectContaining({ email: "nadia@example.com" })]);
    expect(asked[0]).not.toHaveProperty("website");
  });
});

test("nothing banned slipped into the browser tab or a link preview", async ({ page, talk }) => {
  await talk.open();
  const about = await page.locator("head").evaluate((head) => [document.title, ...[...head.querySelectorAll('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]')].map((m) => m.getAttribute("content") ?? "")]);
  expect(about.join(" ")).not.toMatch(BANNED);
  expect(about[0]).toMatch(/TextPilot/);
});
