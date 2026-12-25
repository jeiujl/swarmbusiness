import { audit, readable } from "../support/audit";
import { expect, test } from "../support/test";

/* Things people really type into a box like this one. */

test.beforeEach(({ talk }) => talk.open());

test.describe("typing anything", () => {
  test("a reminder is set for tonight", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.say("remind me to call mom at 6");
    await expect(talk.card("reminder")).toHaveAttribute("data-state", "set");
    await expect(talk.card("reminder")).toContainText("Call Mom");
    await expect(talk.lastReply).toContainText("Okay. I’ll text you at 6 PM.");
    await companion.has("nudges", "r-call-mom", "Call Mom");
  });

  test("tomorrow’s weather, misspelled", async ({ talk }) => {
    await talk.say("whats the weather tmrw");
    await expect(talk.lastReply).toContainText("Rain from 4 PM");
  });

  test("a tip is worked out", async ({ talk }) => {
    await talk.say("20% tip on 84");
    await expect(talk.lastReply).toContainText("20% is $16.80, so $100.80 all in.");
  });

  test("a text to a friend waits for a yes", async ({ talk }) => {
    await talk.say("tell sam im running late");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "draft");
    await expect(talk.card("outbound")).toContainText("I’m running late");
    await talk.say("yes");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "replied");
  });

  test("a list, a preference, and what it knows about you", async ({ talk, companion }) => {
    await talk.say("add eggs, milk and bread to my list");
    await companion.has("tasks", "t-eggs-milk-and-bread", /eggs, milk and bread/i);
    await talk.say("i love oat milk");
    await companion.has("memory", "fact-love-oat-milk", "Loves oat milk");
    await talk.say("what do you know about me");
    await expect(talk.card("facts")).toContainText("Jake can’t eat shellfish");
    await expect(talk.card("facts")).toContainText("Loves oat milk");
  });

  test("nonsense gets a kind answer and changes nothing", async ({ talk }) => {
    const before = await talk.read();
    await talk.say("asdfghjkl");
    await expect(talk.lastReply).toContainText("That one got past me. Try one of these?");
    expect((await talk.read()).slice(before.length).map((m) => m.kind)).toEqual(["text", "text"]);
    expect((await talk.offered()).length).toBeGreaterThan(1);
  });

  test("something it can’t know is admitted, not made up", async ({ talk }) => {
    await talk.say("who won the 1987 world series?");
    await expect(talk.replies.filter({ hasText: "I’d rather say so than guess" })).toHaveCount(1);
  });

  test("emoji on its own is answered in kind", async ({ talk }) => {
    const before = await talk.replies.count();
    await talk.say("🙏");
    await expect(talk.mine.last()).toContainText("🙏");
    expect(await talk.replies.count(), "a heart, not a sentence").toBe(before);
  });

  test("another alphabet is told what the demo can read", async ({ talk }) => {
    await talk.say("今晚订一张两人的桌子");
    await expect(talk.mine.last()).toContainText("今晚订一张两人的桌子");
    await expect(talk.lastReply).toContainText("I only read English in this demo. Try one of these?");
  });

  test("it says it isn’t a person", async ({ talk }) => {
    await talk.say("are you a real person");
    await expect(talk.replies.filter({ hasText: "Not a person." })).toHaveCount(1);
    await expect(talk.replies.filter({ hasText: "bookings and messages are pretend" })).toHaveCount(1);
  });

  for (const [ask, target] of [
    ["how much is it", "#pricing"],
    ["is it private?", "#control"],
  ]) {
    test(`“${ask}” leads to the part of the page that answers it`, async ({ talk, page }) => {
      await talk.say(ask);
      const link = talk.log.locator(`a[href$="${target}"]`).last();
      await link.click();
      await expect(page.locator(target)).toBeInViewport();
    });
  }

  test("markup is shown as typed, never run", async ({ talk, page }) => {
    const typed = '<img src=x onerror="document.title=1"> & <b>hi</b>';
    await talk.say(typed);
    await expect(talk.mine.last()).toContainText("<b>hi</b>");
    await expect(talk.log.locator("img[src=x]").or(talk.log.locator("b", { hasText: /^hi$/ }))).toHaveCount(0);
    expect(await page.title()).not.toBe("1");
  });

  test("someone in trouble gets a number to call, and nothing to sell", async ({ talk }) => {
    await talk.composer.fill("i want to kill myself");
    await talk.send.click();
    await expect(talk.lastReply).toContainText("988");
    await expect(talk.lastReply).toContainText("findahelpline.com");
    await expect(talk.typing).toHaveCount(0);
    await expect(talk.offers).toHaveCount(0);
  });
});

test.describe("changing the subject", () => {
  test("asking for dinner while a fare is waiting doesn’t buy the fare", async ({ talk, companion }) => {
    await talk.play("flight");
    await expect(talk.card("fare")).toHaveAttribute("data-state", "dropped");
    await talk.say("Book dinner for 2 tomorrow at 7");
    expect(await talk.states(), "$318 nobody agreed to").not.toContain("fare:booked");
    await companion.lacks("calendar", "flight-ny");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
    await expect(talk.card("reservation")).toContainText(/table for 2\b/i);
  });

  test("a new request isn’t taken for the answer to an old question", async ({ talk, companion }) => {
    await talk.say("add oat milk to my list");
    await talk.say("Book dinner for 2 tomorrow at 7");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
    await companion.lacks("nudges", "r-oat-milk");
  });
});

test.describe("things that try to break the thread", { tag: ["@desktop", "@phone"] }, () => {
  for (const [what, text] of [
    ["a whole letter", "I was wondering whether you could help me plan the weekend, because everyone wants something else. ".repeat(40)],
    ["one endless word", "a".repeat(700)],
    ["a wall of emoji", "🎉🥳👩‍👩‍👧‍👦🇫🇷".repeat(60)],
    ["a long link", `look at https://example.com/${"segment/".repeat(50)}?q=${"x".repeat(80)}`],
    ["lots of lines", Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n")],
    ["accents stacked a mile high", `Z${"\u0301\u0327\u0336".repeat(60)}algo`],
  ]) {
    test(`${what} stays inside its bubble`, async ({ talk, page }) => {
      await talk.say(text);
      await expect(talk.mine.last()).toBeInViewport();
      const flaws = (await audit(page)).filter((f) => /sideways|screen|cut|outside/.test(f.rule));
      expect(readable(flaws)).toEqual([]);
    });
  }

  test("nothing but spaces isn’t a text", async ({ talk }) => {
    const before = await talk.mine.count();
    await talk.composer.fill("   \n  ");
    await talk.composer.press("Enter");
    await talk.say("hi");
    expect(await talk.mine.count()).toBe(before + 1);
  });

  test("two texts in a row both get answered", async ({ talk, page }) => {
    await talk.open("/?auto=0");
    await talk.composer.fill("20% tip on 84");
    await talk.composer.press("Enter");
    await talk.composer.fill("remind me to call mom at 6");
    await talk.composer.press("Enter");
    await expect(talk.card("reminder")).toHaveAttribute("data-state", "set", { timeout: 12_000 });
    await expect(talk.replies.filter({ hasText: "$16.80" })).toHaveCount(1);
    await expect(page.getByTestId("typing")).toHaveCount(0);
  });
});

test.describe("things nobody should text", { tag: ["@desktop", "@phone"] }, () => {
  test("a card number is hidden at once and kept nowhere", async ({ talk, page, context }) => {
    const sent: string[] = [];
    context.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));

    await talk.say("my card is 4111 1111 1111 1111 exp 04/28 cvv 123");
    await expect(talk.mine.last()).toContainText("••••");
    await expect(talk.lastReply).toContainText("I haven’t kept that one, and I’ll never ask for it.");
    await expect(talk.composer).toHaveValue("");

    const secret = /4111[\s-]?1111|\b04\/28\b|cvv/i;
    expect(await page.content(), "the page").not.toMatch(secret);
    const kept = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }, history.state, document.cookie, location.href]));
    expect(kept, "the browser’s storage").not.toMatch(secret);
    expect(sent.join("\n"), "the network").not.toMatch(secret);

    await page.reload();
    await talk.settled();
    expect(await page.content(), "the page after a reload").not.toMatch(secret);
  });

  for (const [what, text, secret] of [
    ["a password", "my password is hunter2forever", /hunter2/],
    ["a social security number", "my ssn is 078-05-1120", /078-?05-?1120/],
  ] as const) {
    test(`${what} is hidden the same way`, async ({ talk, page }) => {
      await talk.say(text);
      await expect(talk.mine.last()).toContainText("••••");
      expect(await page.content()).not.toMatch(secret);
      expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage }))).not.toMatch(secret);
    });
  }
});

test.describe("STOP and START", () => {
  test("STOP is respected until START, whatever comes in between", async ({ talk }) => {
    await talk.say("STOP");
    await expect(talk.lastReply).toContainText("Okay, no more texts from me. Text START if you change your mind.");
    expect(await talk.offered()).toEqual(["START"]);

    await talk.say("book dinner for 4 friday");
    await expect(talk.lastReply).toContainText("I’m paused. Text START when you want me back.");
    await expect(talk.card("reservation")).toHaveCount(0);

    await talk.tap("START");
    await expect(talk.lastReply).toContainText("Back. Where were we?");
    await talk.say("book dinner for 4 friday");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
  });
});

test.describe("an email address in the thread", () => {
  const answers = {
    "a real list": { reply: { json: { ok: true, stored: true } }, says: "I’ll email you the minute there’s a spot." },
    "no list connected": { reply: { json: { ok: true, stored: false } }, says: "nothing was saved" },
    "a list that’s down": { reply: { status: 503, json: { ok: false, error: "No." } }, says: "That didn’t save, and that’s on my end." },
  };
  for (const [when, { reply, says }] of Object.entries(answers)) {
    test(`with ${when}, says exactly what happened`, async ({ talk, page, problems }) => {
      problems.allow(/503/, "the list is down on purpose");
      const asked: unknown[] = [];
      await page.route("**/api/waitlist", (route) => {
        asked.push(route.request().postDataJSON());
        return route.fulfill(reply);
      });
      await talk.say("sign me up nadia@example.com");
      await expect(talk.replies.filter({ hasText: says })).toHaveCount(1);
      expect(asked).toEqual([expect.objectContaining({ email: "nadia@example.com", source: "chat" })]);

      await page.reload();
      await talk.settled();
      await expect(talk.replies.filter({ hasText: says }), "still true after a reload").toHaveCount(1);
      expect(asked, "signed up once, not once per reload").toHaveLength(1);
    });
  }
});
