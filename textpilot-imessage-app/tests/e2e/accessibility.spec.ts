import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { BETWEEN_ROWS, still } from "../support/audit";
import { check, here, tabTo } from "../support/keyboard";
import { DINNER_LINK, forge } from "../support/shared";
import { PRESETS } from "../support/talk";
import { expect, test } from "../support/test";

/*
 * Two halves: what a checker can find in every state worth looking at, light
 * and dark, and what it can't, which is whether you can really use the page
 * without a mouse or with motion turned off.
 */

const STANDARDS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const SCREENS = { tag: ["@desktop", "@phone"] };

async function clean(page: Page, when: string) {
  // Halfway down, the bar along the top covers whatever is passing under it, and that would count against it.
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await still(page);
  const { violations } = await new AxeBuilder({ page }).withTags(STANDARDS).analyze();
  const found = violations.flatMap((v) => v.nodes.map((n) => `${v.id} (${v.impact}): ${n.target.join(" ")}: ${n.failureSummary?.split("\n").slice(1).join(" ").trim()}`));
  expect.soft(found, when).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`in ${colorScheme}`, SCREENS, () => {
    test.use({ colorScheme });
    test.setTimeout(60_000);

    test("the page, from top to bottom", async ({ page, talk }) => {
      await talk.open();
      await clean(page, "on arrival");

      for (const question of await page.locator("#faq details").all()) {
        if ((await question.getAttribute("open")) === null) await question.locator("summary").click();
      }
      await expect(page.locator("#faq details:not([open])")).toHaveCount(0);
      await clean(page, "with every question open");

      const form = page.locator("#waitlist form");
      await form.getByRole("textbox", { name: /email/i }).fill("not an address");
      await form.getByRole("button", { name: /join/i }).click();
      await expect(form.getByRole("status")).not.toBeEmpty();
      await clean(page, "with an address that isn’t one");

      await page.route("**/api/waitlist", (route) => route.fulfill({ json: { ok: true, stored: false } }));
      await form.getByRole("textbox", { name: /email/i }).fill("nadia@example.com");
      await form.getByRole("button", { name: /join/i }).click();
      await expect(form).toHaveCount(0);
      await clean(page, "after signing up");
    });

    test("the thread, with every kind of card in it", async ({ page, talk }) => {
      await talk.open();
      for (const preset of PRESETS) await talk.play(preset);
      for (const text of ["remind me to call mom at 6", "lunch with Ana tomorrow at 1", "what do you know about me?", "how much is it?"]) await talk.say(text);
      await still(page, BETWEEN_ROWS);
      await clean(page, "a long conversation");
      await talk.composer.fill("Half a");
      await clean(page, "in the middle of typing");
    });

    test("everything that opens over the thread", async ({ page, talk }) => {
      await talk.open();
      await talk.play("dinner");
      const { thread } = talk;

      await thread.getByRole("button", { name: "Things to try" }).click();
      await expect(thread.getByRole("menu")).toBeVisible();
      await clean(page, "things to try");
      await page.keyboard.press("Escape");

      await thread.getByRole("button", { name: /contact details/ }).click();
      await expect(thread.getByRole("dialog")).toBeVisible();
      await clean(page, "contact details");
      await thread.getByRole("button", { name: "Start over" }).click();
      await expect(thread.getByRole("alertdialog")).toBeVisible();
      await clean(page, "start over?");
      await thread.getByRole("button", { name: "Cancel" }).click();
      await thread.getByRole("dialog").getByRole("button", { name: "Close" }).click();
      await expect(thread.getByRole("dialog")).toHaveCount(0);

      await talk.lastReply.focus();
      await page.keyboard.press("Enter");
      await expect(thread.getByRole("dialog", { name: /react/i })).toBeVisible();
      await clean(page, "reactions");
    });

    test("the companion", async ({ page, talk, companion }) => {
      await talk.open();
      await talk.say("I’m vegetarian");
      await companion.open();
      await clean(page, "open");
      await companion.openRow("diet");
      await clean(page, "with a row open");
      await companion.row("diet").getByRole("button", { name: "Forget" }).click();
      await expect(companion.undo).toBeVisible();
      await clean(page, "with something to undo");
    });

    test("the other pages", async ({ page, problems }) => {
      problems.allow(/^404 from GET|Console error: Failed to load resource/, "asking for pages that aren’t there");
      for (const [what, path] of [
        ["privacy", "/privacy"],
        ["a shared conversation", DINNER_LINK],
        ["a shared link that’s broken", `/s/${forge("nonsense")}`],
        ["a page that doesn’t exist", "/nothing-here"],
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading").first(), what).toBeVisible();
        await clean(page, what);
      }
    });
  });
}

test.describe("with only a keyboard", () => {
  test("from arriving to a booked table", { tag: ["@desktop", "@laptop"] }, async ({ page, talk }) => {
    test.setTimeout(60_000);
    await talk.open();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: /^Skip to/ });
    await expect(skip, "the first stop is a way past the menu").toBeFocused();
    check((await here(page))!);
    await page.keyboard.press("Enter");

    await tabTo(page, talk.composer);
    await page.keyboard.type("Book dinner for 4 Friday");
    await page.keyboard.press("Enter");
    await talk.settled();
    await expect(talk.lastReply).toContainText("Want it?");
    await expect(talk.composer, "ready for the next text").toBeFocused();

    await tabTo(page, talk.offer("Book it"), "Shift+Tab", 6);
    await page.keyboard.press("Enter");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
    await talk.settled();
    expect(await talk.thread.evaluate((el) => el.contains(document.activeElement)), "the reply took the button away, not the keyboard").toBe(true);
  });

  test("on a tablet, through full-screen Messages and back", { tag: "@tablet" }, async ({ page, talk }) => {
    await talk.open();
    await talk.preset("dinner").focus();
    await page.keyboard.press("Enter");
    await expect(talk.fullScreen).toBeVisible();
    await talk.settled();
    await tabTo(page, talk.offer("Book it"));
    await page.keyboard.press("Enter");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
    await page.keyboard.press("Escape");
    await expect(talk.fullScreen).toBeHidden();
    await expect(talk.preset("dinner")).toBeFocused();
  });

  test("every stop down the page has a name and can be seen", async ({ page, talk }) => {
    test.setTimeout(90_000);
    await talk.open();
    const stops: string[] = [];
    for (;;) {
      await page.keyboard.press("Tab");
      const stop = await here(page);
      if (!stop) break;
      check(stop);
      stops.push(stop.name);
      expect(stops.length, `it never ends: ${stops.slice(-6).join(", ")}`).toBeLessThan(200);
    }
    const said = stops.join("\n");
    for (const expected of [/Text TextPilot/, /Email address/, /Track my package/, /Join the waitlist/, /Privacy/]) expect(said).toMatch(expected);
  });

  test("reacting to a message", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.lastReply.focus();
    await page.keyboard.press("Enter");
    const reactions = talk.thread.getByRole("dialog", { name: "React to this message" });
    await expect(reactions).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(reactions).toHaveCount(0);
    await expect(talk.lastReply.getByRole("img", { name: /^You .+ this$/ })).toBeVisible();
    await expect(talk.lastReply).toBeFocused();
  });

  test("whatever opens closes with Escape and gives the keyboard back", async ({ page, talk }) => {
    await talk.open();
    const { thread } = talk;
    const details = thread.getByRole("button", { name: /contact details/ });
    for (const [button, role] of [
      [thread.getByRole("button", { name: "Things to try" }), "menu"],
      [thread.getByRole("button", { name: "Video call" }), "alertdialog"],
      [details, "dialog"],
    ] as const) {
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(thread.getByRole(role)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(thread.getByRole(role)).toHaveCount(0);
      await expect.soft(button, `after the ${role}`).toBeFocused();
    }
  });

  test("closing a question asked on top of the contact details leaves you in them", async ({ page, talk }) => {
    await talk.open();
    const details = talk.thread.getByRole("dialog", { name: "About TextPilot" });
    await talk.thread.getByRole("button", { name: /contact details/ }).focus();
    await page.keyboard.press("Enter");
    await details.getByRole("button", { name: "Start over" }).focus();
    await page.keyboard.press("Enter");
    await expect(talk.thread.getByRole("alertdialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(talk.thread.getByRole("alertdialog")).toHaveCount(0);
    await expect(details.getByRole("button", { name: "Start over" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(details).toHaveCount(0);
  });

  test("forgetting something doesn’t throw you back to the top", async ({ page, talk, companion }) => {
    await talk.open();
    await companion.open();
    const row = await companion.openRow("jake-shellfish");
    await row.getByRole("button", { name: "Forget" }).focus();
    await page.keyboard.press("Enter");
    await expect(companion.row("jake-shellfish")).toHaveCount(0);
    expect(await companion.panel.evaluate((el) => el.contains(document.activeElement)), "still in the list").toBe(true);
    await tabTo(page, companion.undo, "Tab", 4);
    await page.keyboard.press("Enter");
    await expect(companion.row("jake-shellfish")).toBeVisible();
  });
});

test.describe("with motion turned off", SCREENS, () => {
  test("everything still appears, it just doesn’t travel", async ({ page, talk }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await talk.open("/?auto=0");
    await talk.preset("dinner").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

    /** How far into its thread the new bubble was in each frame, from the first one it was drawn in. The phone may make room for something in the meantime. */
    const path = page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const seen: number[] = [];
          const look = () => {
            const thread = (document.querySelector('[data-testid="immersive"]') ?? document).querySelector('[role="log"]')!;
            const bubble = [...thread.querySelectorAll('[data-from="me"] [data-shape]')].at(-1);
            if (bubble?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) seen.push(Math.round(bubble.getBoundingClientRect().left - thread.getBoundingClientRect().left));
            if (seen.length < 40) requestAnimationFrame(look);
            else done(seen);
          };
          look();
        }),
    );
    await talk.preset("dinner").click();
    const lefts = await path;
    expect(Math.max(...lefts) - Math.min(...lefts), `sideways, frame by frame: ${lefts.join(" ")}`).toBeLessThanOrEqual(2);

    await talk.settled(15_000);
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
    await talk.tap("Book it");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "booked");
  });
});
