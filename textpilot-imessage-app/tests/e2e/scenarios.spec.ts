import type { Talk } from "../support/talk";
import { expect, test } from "../support/test";

/*
 * The six presets, by tapping, all the way to the end. After each one: what the
 * cards say, and what the companion now knows, will nudge about and has planned.
 */

/** Nothing has reached anyone else, cost anything or put a name on a table. */
async function nothingDoneYet(talk: Talk) {
  const done = (await talk.states()).filter((s) => /^(reservation:booked|fare:booked|split:(requested|paid)|outbound:(scheduled|sent|replied))$/.test(s));
  expect(done, "before a yes").toEqual([]);
}

test.beforeEach(({ talk }) => talk.open());

test.describe("dinner", () => {
  test("a table is held, then booked, then the group hears about it", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("dinner");
    await expect(talk.lastReply).toContainText("Osteria Lena can do 7:30 and will hold it for half an hour. Want it?");
    const table = talk.card("reservation");
    await expect(table).toHaveAttribute("data-state", "held");
    await expect(table).toContainText("Osteria Lena");
    await expect(table).toContainText("Friday");
    await expect(table).toContainText("7:30");
    await expect(table).toContainText("Jake");
    await nothingDoneYet(talk);
    await companion.lacks("calendar", "table-");

    await talk.tap("Book it");
    await expect(table).toHaveAttribute("data-state", "booked");
    expect(await talk.states(), "the same card, changed in place").toEqual(["reservation:booked"]);
    await companion.has("calendar", "table-", "Dinner at Osteria Lena");
    await companion.has("nudges", "leave-table-", "Leave for Osteria Lena");
    await companion.has("memory", "dinner-spot", "Osteria Lena works for a table of 4");

    await talk.tap("Text the group");
    const text = talk.card("outbound");
    await expect(text).toHaveAttribute("data-state", "draft");
    await expect(text).toContainText("Jake, Sam and Ana");

    await talk.tap("Send it");
    await expect(text).toHaveAttribute("data-state", "replied");
    await expect(text).toContainText("no shrimp?? im in");
    await expect(talk.lastReply).toContainText("Jake’s in. I’ll tell you when Sam and Ana answer.");
    await companion.has("nudges", "rsvp", "Hear back from Sam and Ana");
  });

  test("“Don’t send it” means the group hears nothing", async ({ talk, companion }) => {
    await talk.play("dinner");
    await talk.tap("Book it");
    await talk.tap("Text the group");
    await talk.tap("Don’t send it");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "discarded");
    await expect(talk.card("outbound")).not.toContainText("im in");
    await expect(talk.lastReply).toContainText("Okay, it stays here.");
    await companion.lacks("nudges", "rsvp");
  });

  test("an earlier table and a cheaper one are both remembered", async ({ talk, companion }) => {
    await talk.play("dinner");
    await talk.tap("Something earlier");
    await expect(talk.card("reservation")).toContainText("6:15");
    await companion.has("memory", "dinner-time", "Likes dinner before 7");

    await talk.tap("Somewhere cheaper");
    await companion.has("memory", "dinner-budget", "Keep dinners under $25 a person");
    await expect(talk.card("reservation")).toContainText("Saffron Lane");
    expect(await talk.states()).toEqual(["reservation:released", "reservation:held"]);
    await nothingDoneYet(talk);

    await talk.tap("Book it");
    expect(await talk.states()).toEqual(["reservation:released", "reservation:booked"]);
    await companion.has("calendar", "table-", "Dinner at Saffron Lane");
  });

  test("a no lets the table go, and changing your mind takes it off the calendar", async ({ talk, companion }) => {
    await talk.play("dinner");
    await talk.say("no");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "released");
    await expect(talk.lastReply).toContainText("Let it go. Nothing’s booked.");
    await companion.lacks("calendar", "table-");

    await talk.play("dinner");
    await talk.tap("Book it");
    await talk.say("cancel it");
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "released");
    await expect(talk.lastReply).toContainText("Cancelled Osteria Lena. It’s off your calendar too.");
  });

  test("“don’t book it” books nothing", async ({ talk }) => {
    await talk.play("dinner");
    await talk.say("don’t book it");
    await nothingDoneYet(talk);
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "released");
  });
});

test.describe("flight", () => {
  test("a price is watched, drops, and is only bought on a yes", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("flight");
    const fare = talk.card("fare");
    await expect(fare).toHaveAttribute("data-state", "dropped");
    await expect(fare).toContainText("$318");
    await expect(talk.lastReply).toContainText("It just dropped. $318 nonstop, $94 less than when you asked.");
    await nothingDoneYet(talk);
    await companion.has("nudges", "fare", "SFO to JFK under $340");
    await companion.has("memory", "trip-ny", "Flying to New York for Ana’s wedding");
    await companion.lacks("calendar", "flight-ny");

    await talk.tap("Grab it");
    await expect(fare).toHaveAttribute("data-state", "booked");
    await expect(fare).toContainText("14A");
    await companion.has("calendar", "flight-ny", "Flight to New York, MA 418");
    await companion.has("nudges", "checkin", "Check in for New York");
  });

  test("“Keep watching” buys nothing and aims lower", async ({ talk, companion }) => {
    await talk.play("flight");
    await talk.tap("Keep watching");
    await expect(talk.card("fare")).toHaveAttribute("data-state", "watching");
    await expect(talk.lastReply).toContainText("Holding out for $300");
    await nothingDoneYet(talk);
    await companion.has("nudges", "fare", "SFO to JFK under $300");
    await companion.has("memory", "fare-style", "Would rather wait for a better fare");
    await companion.lacks("calendar", "flight-ny");
  });

  test("“don’t buy it” buys nothing", async ({ talk }) => {
    await talk.play("flight");
    await talk.say("don’t buy it");
    await nothingDoneYet(talk);
  });
});

test.describe("receipt", () => {
  test("the bill is split, Jake is asked and pays", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("receipt");
    await expect(talk.mine.and(talk.page.locator('[data-kind="photo"]'))).toHaveCount(1);
    const split = talk.card("split");
    const text = talk.card("outbound");
    await expect(split).toHaveAttribute("data-state", "draft");
    await expect(split).toContainText("$37.30");
    await expect(split).toContainText("$44.38");
    await expect(text).toHaveAttribute("data-state", "draft");
    await expect(text).toContainText("Your side is $44.38");
    await nothingDoneYet(talk);
    await companion.lacks("nudges", "jake-pays");

    await talk.tap("Send it");
    await expect(text).toHaveAttribute("data-state", "replied");
    await expect(text).toContainText("paid. worth every taco");
    await expect(split).toHaveAttribute("data-state", "paid");
    await expect(talk.lastReply).toContainText("Jake paid you $44.38. You’re square.");
    await companion.has("memory", "split-style", "Splits with Jake go by what you ordered");
  });

  test("“Don’t send it” asks nobody for money", async ({ talk, companion }) => {
    await talk.play("receipt");
    await talk.say("Don’t send it");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "discarded");
    await expect(talk.card("split")).toHaveAttribute("data-state", "draft");
    await expect(talk.lastReply).toContainText("Okay, not sending it. The split’s here if you want it later.");
    await companion.lacks("nudges", "jake-pays");
  });

  test("the text can be made funnier and the split even, before anything goes out", async ({ talk }) => {
    await talk.play("receipt");
    await talk.tap("Make it funnier");
    await expect(talk.card("outbound")).toContainText("zero regrets");
    await talk.tap("Just split it evenly");
    await expect(talk.card("split")).toContainText("$40.84");
    await expect(talk.card("outbound")).toContainText("$40.84");
    await nothingDoneYet(talk);
  });
});

test.describe("briefing", () => {
  test("the day in one card, every weekday if wanted", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("briefing");
    const day = talk.card("briefing");
    await expect(day).toContainText("57°");
    await expect(day).toContainText("Design review");
    await expect(day).toContainText("Marlow Goods renewal");
    await expect(day).toContainText("Renew passport");

    await talk.tap("Send this every weekday at 7");
    await expect(talk.lastReply).toContainText("Weekdays at 7 AM, starting tomorrow.");
    await companion.has("nudges", "briefing", "Morning briefing");
    await companion.has("memory", "briefing-time", "Briefing on weekdays at 7 AM");
  });

  test("leads on to tomorrow", async ({ talk }) => {
    await talk.play("briefing");
    await talk.tap("What’s tomorrow look like?");
    await expect(talk.card("agenda")).toContainText("Run with Sam");
  });

  test.describe("on a Saturday", () => {
    test.use({ today: "2026-03-14T10:00:00-07:00" });
    test("has a weekend in it, not a design review", async ({ talk }) => {
      await talk.play("briefing");
      await expect(talk.card("briefing")).toContainText("Farmers market with Sam");
      await expect(talk.card("briefing")).not.toContainText("Design review");
    });
  });
});

test.describe("package", () => {
  test("the side gate is remembered and the parcel lands", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("package");
    const parcel = talk.card("tracking");
    await expect(parcel).toHaveAttribute("data-state", "moving");
    await expect(parcel).toContainText("2:10");
    await companion.has("nudges", "package", "Trail runners delivered");

    await talk.tap("Side gate is good");
    await expect(parcel).toHaveAttribute("data-state", "delivered");
    await expect(talk.replies.and(talk.page.locator('[data-kind="photo"]'))).toHaveCount(1);
    await expect(talk.lastReply).toContainText("Delivered at 2:26. Just in time for your run with Sam tomorrow.");
    await companion.has("memory", "side-gate", "Packages go behind the side gate");
  });

  test("“I’ll be home” leaves the gate out of it", async ({ talk, companion }) => {
    await talk.play("package");
    await talk.tap("I’ll be home");
    await expect(talk.card("tracking")).toHaveAttribute("data-state", "delivered");
    await expect(talk.card("tracking")).not.toContainText("side gate");
    await companion.lacks("memory", "side-gate");
  });
});

test.describe("call", () => {
  test("notes, a task, a nudge, and a follow-up that waits for the call to end", { tag: ["@desktop", "@phone"] }, async ({ talk, companion }) => {
    await talk.play("call");
    const prep = talk.card("prep");
    await expect(prep).toContainText("Marlow Goods");
    await expect(prep).toContainText("Priya Shah");
    await companion.has("tasks", "marlow-terms", "Decide on quarterly billing for Marlow");
    await companion.has("nudges", "marlow", "Marlow in 10 minutes");
    await companion.has("memory", "marlow-terms", "Marlow wants to pay quarterly");

    await talk.tap("Draft the follow-up");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "draft");
    await expect(talk.card("outbound")).toContainText("Priya Shah");
    await nothingDoneYet(talk);

    await talk.tap("Send it after the call");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "scheduled");
    await expect(talk.card("outbound")).toContainText("3:35");
    await companion.has("nudges", "followup", "Send follow-up to Priya");
  });

  test("the follow-up isn’t sent, now or later, on a “Don’t send it”", async ({ talk, companion }) => {
    await talk.play("call");
    await talk.tap("Draft the follow-up");
    await talk.tap("Make it shorter");
    await talk.tap("Don’t send it");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "discarded");
    await companion.lacks("nudges", "followup");
  });

  test("the call only moves once Priya has agreed", async ({ talk, companion }) => {
    await talk.play("call");
    await talk.tap("Move it to 3:30");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "draft");
    await companion.has("calendar", "marlow", /3(:00)?/);
    await nothingDoneYet(talk);

    await talk.tap("Send it");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "replied");
    await expect(talk.lastReply).toContainText("Priya said yes. You’re on at 3:30, and I moved your nudge to 3:20.");
    await companion.has("calendar", "marlow", /3:30/);
  });
});
