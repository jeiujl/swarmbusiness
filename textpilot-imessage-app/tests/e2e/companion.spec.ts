import { still } from "../support/audit";
import { expect, test } from "../support/test";

/*
 * What it remembers, will nudge about and has planned: the page the visitor can
 * check at any time, and the things they can do on it without texting.
 */

const EVERYWHERE = { tag: ["@desktop", "@tablet", "@phone"] };

test.describe("keeping up with the thread", () => {
  test("rows arrive as each thing happens, while the reply is still coming", async ({ talk, companion }) => {
    await talk.open("/?auto=0&pace=0");
    await talk.play("dinner");
    await companion.open();
    await expect(companion.row("table-")).toHaveCount(0);

    // From here on at the pace a visitor sees.
    await talk.page.goto("/?auto=0&pace=1");
    await talk.settled();
    await companion.open();
    await talk.offer("Book it").click();
    await expect(companion.section("calendar")).toContainText("Dinner at Osteria Lena");
    await expect(companion.section("nudges")).toContainText("Leave for Osteria Lena");
    await expect(companion.row("dinner-spot"), "learned last").toHaveCount(0);
    await expect(talk.offers, "it’s still answering").toHaveCount(0);
    await expect(companion.section("memory")).toContainText("Osteria Lena works for a table of 4");
    await talk.settled();
  });

  test("a text takes things off as well", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    await talk.say("I’m vegetarian");
    await companion.has("memory", "diet", "Vegetarian");
    await talk.say("forget that I’m vegetarian");
    await companion.lacks("memory", "diet");
  });

  test.describe("where it’s a sheet", () => {
    test.use({ viewport: { width: 1100, height: 800 } });

    test("the button counts what’s new, until someone has looked", async ({ talk, companion }) => {
      await talk.open();
      await expect(companion.button, "nothing is new to begin with").toHaveAccessibleName("What it remembers");
      await talk.say("I’m vegetarian");
      await expect(companion.button).toHaveAccessibleName("What it remembers, 1 new");
      await talk.say("Remind me to call Mom at 6");
      await expect(companion.button).toHaveAccessibleName("What it remembers, 2 new");
      await expect(companion.button).toContainText("2");

      await companion.open();
      await companion.close();
      await expect(companion.button).toHaveAccessibleName("What it remembers");
    });
  });
});

test.describe("by hand", () => {
  test("forgetting something, and taking that back", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    await talk.say("I’m vegetarian");
    await companion.open();
    const row = await companion.openRow("diet");
    await expect(row, "where it came from, in their own words").toContainText("I’m vegetarian");
    await row.getByRole("button", { name: "Forget" }).click();
    await expect(companion.row("diet")).toHaveCount(0);

    await expect(talk.page.getByText("Forgot “Vegetarian”").filter({ visible: true }).first()).toBeVisible();
    await companion.undo.click();
    await expect(companion.row("diet")).toContainText("Vegetarian");
    await expect(companion.undo).toBeHidden();
  });

  test("what’s forgotten stays out of the thread too", async ({ talk, companion }) => {
    await talk.open();
    await companion.open();
    await (await companion.openRow("seat-window")).getByRole("button", { name: "Forget" }).click();
    await talk.say("what do you know about me?");
    await expect(talk.card("facts")).toContainText("Jake can’t eat shellfish");
    await expect(talk.card("facts")).not.toContainText("Window seat");
    await expect(companion.undo, "too late to undo once the conversation has moved on").toBeHidden();
  });

  test("cancelling a nudge, and taking that back", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    await talk.say("Remind me to call Mom at 6");
    await companion.open();
    await expect(companion.section("nudges")).toContainText("Call Mom");
    await (await companion.openRow("r-call-mom")).getByRole("button", { name: "Cancel" }).click();
    await expect(companion.row("r-call-mom")).toHaveCount(0);

    await companion.undo.click();
    await expect(companion.row("r-call-mom")).toContainText("Call Mom");
  });

  test("the thread knows when a nudge was cancelled over there", async ({ talk, companion }) => {
    await talk.open();
    await talk.say("Remind me to call Mom at 6");
    await expect(talk.card("reminder")).toHaveAttribute("data-state", "set");
    await companion.open();
    await (await companion.openRow("r-call-mom")).getByRole("button", { name: "Cancel" }).click();
    await expect(talk.card("reminder"), "one says it’s off, so the other can’t say it’s on").toHaveAttribute("data-state", "cancelled");
  });

  test("ticking something off, and finding it ticked after a reload", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    await talk.say("Add oat milk to my list");
    await companion.open();
    const tick = companion.section("tasks").getByRole("checkbox", { name: "Oat milk" });
    await expect(tick).not.toBeChecked();
    await tick.check();

    await talk.page.reload();
    await talk.settled();
    await companion.open();
    await expect(tick).toBeChecked();
    if (await companion.covers()) await companion.close();
    await talk.say("what’s on my list?");
    await expect(talk.card("facts")).toContainText("Renew passport");
    await expect(talk.card("facts")).not.toContainText("Oat milk");
  });
});

test.describe("getting from one to the other", () => {
  test("a row leads to the text it came from, and the note in the thread leads back", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    await talk.say("I’m vegetarian");
    for (const preset of ["briefing", "call"] as const) await talk.play(preset);
    const said = talk.mine.filter({ hasText: "I’m vegetarian" });
    await expect(said, "far up the thread by now").not.toBeInViewport();

    await companion.open();
    const covers = await companion.covers();
    await (await companion.openRow("diet")).getByRole("button", { name: "Show in thread" }).click();
    await expect(said).toBeInViewport({ ratio: 0.9 });

    if (covers) await expect(companion.panel, "it got out of the way by itself").toBeHidden();
    else await companion.close();
    await talk.log.getByRole("button", { name: /^Remembered: Vegetarian/ }).click();
    await expect(companion.row("diet")).toBeInViewport({ ratio: 0.9 });
  });

  test("each row says where it came from, or that it’s part of the sample", async ({ talk, companion }) => {
    await talk.open();
    await companion.open();
    for (const key of ["seat-window", "jake-shellfish", "home"]) {
      await expect(await companion.openRow(key)).toContainText(/You said so|Learned from/);
      await expect(companion.row(key).getByRole("button", { name: "Show in thread" }), "nothing in the thread to show").toHaveCount(0);
    }
    await expect(await companion.openRow("trash")).toContainText("Part of the sample.");
  });
});

test.describe("opening and closing", () => {
  test("Escape puts the sheet away and hands back the keyboard", { tag: ["@tablet"] }, async ({ talk, companion, page }) => {
    await talk.open();
    await companion.button.focus();
    await page.keyboard.press("Enter");
    await expect(companion.panel).toBeVisible();
    expect(await companion.panel.evaluate((el) => (el.closest("[role=dialog], dialog") ?? el).contains(document.activeElement)), "the keyboard is in the sheet").toBe(true);
    await page.keyboard.press("Escape");
    await expect(companion.panel).toBeHidden();
    await expect(companion.button).toBeFocused();
  });

  test.describe("on a small laptop", () => {
    test.use({ viewport: { width: 1100, height: 800 } });

    test("a click beside the sheet closes it", async ({ talk, companion, page }) => {
      await talk.open();
      await companion.open();
      const box = await companion.panel.boundingBox();
      expect(box, "it stands at the side").toBeTruthy();
      expect(box!.x).toBeGreaterThan(300);
      await page.mouse.click(box!.x / 2, 400);
      await expect(companion.panel).toBeHidden();
    });
  });

  test("beside the phone it leaves the page alone", { tag: ["@desktop", "@laptop"] }, async ({ talk, companion, page }) => {
    await talk.open();
    await companion.open();
    expect(await companion.covers()).toBe(false);
    // The phone makes room for it.
    await still(page);
    const [panel, phone] = await Promise.all([companion.panel.boundingBox(), page.getByTestId("phone").boundingBox()]);
    expect(panel!.x + panel!.width, "to the right of the phone").toBeGreaterThan(phone!.x + phone!.width);
    expect(panel!.x + panel!.width, "and on the screen").toBeLessThanOrEqual(page.viewportSize()!.width);
    await talk.say("Remind me to call Mom at 6");
    await expect(companion.section("nudges")).toContainText("Call Mom");
    await companion.close();
    await expect(page.getByTestId("phone")).toBeInViewport();
  });

  test("starting over clears what it learned", EVERYWHERE, async ({ talk, companion }) => {
    await talk.open();
    const greeting = await talk.read();
    await talk.say("I’m vegetarian");
    // On a phone that text has already opened Messages. On anything bigger the contact is right there.
    await talk.thread.getByRole("button", { name: /contact details/ }).click();
    await talk.thread.getByRole("button", { name: "Start over" }).click();
    await talk.thread.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();
    await expect(talk.messages).toHaveCount(greeting.length);
    expect(await talk.read()).toEqual(greeting);
    await companion.lacks("memory", "diet");
    await companion.has("memory", "seat-window", "Window seat, always");
  });
});
