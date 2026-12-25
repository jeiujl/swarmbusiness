import { describe, expect, it } from "vitest";
import { addDays, dayDiff, fmtSpoken, fmtTime, sendsLine, weekday } from "../clock";
import { RECEIPT, receiptTotals } from "../data";
import { step } from "../simulate";
import type { World } from "../types";
import { event, nudge } from "../world";
import { chat, lastCard, lastReply, play } from "./helpers";

/* What people text next: half sentences that only make sense after what was just said. */

const time = (t: number | undefined) => (t === undefined ? "nothing" : fmtTime(t, "short"));
const states = (w: World, kind: string) => w.messages.flatMap((m) => (m.kind === "card" && m.card.kind === kind && "state" in m.card ? [m.card.state] : []));

describe("two things in one text", () => {
  it("books and sets the reminder", () => {
    const w = chat([play("dinner"), "yes book it, and remind me to call mom at 6"]);
    expect(lastCard(w, "reservation").state).toBe("booked");
    expect(time(w.nudges.find((n) => n.title === "Call Mom")?.at)).toBe("6 PM");
  });

  it("doesn't take the first half for a yes when the second half changes it", () => {
    const w = chat([play("dinner"), "yes, but make it 9"]);
    expect(lastCard(w, "reservation").state).toBe("held");
    expect(fmtSpoken(lastCard(w, "reservation").start)).toBe("9");
  });
});

describe("a question they walked away from", () => {
  it("still hears a change", () => {
    const w = chat([play("dinner"), "tell sam I'm running late", "make it 8 people"]);
    expect(lastCard(w, "reservation")).toMatchObject({ party: 8, state: "held" });
  });

  it("comes back when it's pointed at, without acting on it", () => {
    const w = chat([play("flight"), "tell sam I'm coming to new york", "book it"]);
    expect(lastCard(w, "fare").state).toBe("dropped");
    expect(w.ask?.id).toBe("fare");
    expect(lastReply(w)).toMatch(/flight/i);
  });

  it("asks again before spending money on a stray yes", () => {
    const after = [play("flight"), "tell sam I'm coming to new york", "send it", "yes"];
    expect(lastCard(chat(after), "fare").state).toBe("dropped");
    expect(lastCard(chat([...after, "yes"]), "fare").state).toBe("booked");
  });
});

describe("the receipt, line by line", () => {
  it("moves one dish to Jake", () => {
    const w = chat([play("receipt"), "jake had the churros"]);
    const line = RECEIPT.lines.findIndex((x) => x.name === "Churros");
    const totals = receiptTotals({ [line]: "Jake" });
    expect(totals.jake).toBeGreaterThan(receiptTotals().jake);
    expect(totals.you + totals.jake).toBe(totals.total);
    expect(lastCard(w, "split").shares.find((x) => x.who === "Jake")?.cents).toBe(totals.jake);
  });
});

describe("the flight, once it's booked", () => {
  it("changes the seat they asked for", () => {
    expect(lastCard(chat([play("flight"), "aisle please", "Grab it"]), "fare").seat).toBe("21C");
  });
  it("can be cancelled", () => {
    const w = chat([play("flight"), "Grab it", "cancel it"]);
    expect(event(w, "flight-ny")).toBeUndefined();
  });
});

describe("a text waiting for a yes", () => {
  it("changes who it's for", () => {
    const w = chat([play("dinner"), "Book it", "Text the group", "not Jake"]);
    expect(lastCard(w, "outbound").to).toBe("Sam and Ana");
    expect(states(w, "outbound").at(-1)).toBe("draft");
  });

  it("rewrites the time to move a call to", () => {
    const w = chat(["push my 3pm back 30 minutes", "make it 4 instead"]);
    expect(lastCard(w, "outbound").body).toMatch(/\b4\b/);
    expect(event(w, "marlow") && time(event(w, "marlow")!.start)).toBe("3 PM");
  });

  it("goes out when the clock gets there, and not once it's been stopped", () => {
    const scheduled = chat([play("call"), "Draft the follow-up", "Send it after the call"]);
    expect(lastCard(scheduled, "outbound").state).toBe("scheduled");
    const m = (nudge(scheduled, "followup")!.at! - scheduled.base) / 60_000;
    expect(lastCard(step(scheduled, { t: "fire", key: "followup", m }), "outbound").state).toBe("sent");
    // Stopped from the drawer, it's a draft again, and the time coming round doesn't send it.
    const stopped = step(scheduled, { t: "nudge", key: "followup" });
    expect(lastCard(stopped, "outbound").state).toBe("draft");
    expect(lastCard(step(stopped, { t: "fire", key: "followup", m }), "outbound").state).toBe("draft");
  });
});

describe("a reminder that's already set", () => {
  const set = (...next: string[]) => nudge(chat(["remind me to call mom at 6", ...next]), "r-call-mom");

  it("moves by the amount they say, from the time it had", () => {
    expect(time(set("an hour later")?.at)).toBe("7 PM");
    expect(time(set("15 minutes earlier")?.at)).toBe("5:45 PM");
    expect(time(set("push it back half an hour")?.at)).toBe("6:30 PM");
  });

  it("takes a new time, day or repeat", () => {
    expect(time(set("make it 7")?.at)).toBe("7 PM");
    expect(set("every day")?.repeat).toBe("daily");
    const base = chat([]).now;
    expect(dayDiff(set("tomorrow")!.at!, base)).toBe(1);
    expect(time(set("tomorrow")?.at)).toBe("6 PM");
  });

  it("comes off, and goes back on", () => {
    expect(set("cancel it")?.status).toBe("cancelled");
    expect(set("cancel it", "undo")?.status).toBe("scheduled");
  });

  it("knows ten minutes from ten o'clock", () => {
    const w = chat(["set a timer for 5 minutes", "make it 10"]);
    expect(nudge(w, "timer")!.at! - w.now).toBe(10 * 60_000);
  });

  it("can hang on something in the calendar", () => {
    const w = chat(["remind me 10 minutes before my 3pm"]);
    expect(time(w.nudges.find((n) => n.status === "scheduled" && !n.seeded)?.at)).toBe("2:50 PM");
  });
});

describe("an event that's just been added", () => {
  const added = (...next: string[]) => chat(["lunch with ana tomorrow at 1", ...next]);
  const lunch = (w: World) => w.events.find((e) => /^lunch/i.test(e.title))!;

  it("moves, grows and gets renamed", () => {
    expect(time(lunch(added("make it 2")).start)).toBe("2 PM");
    expect(time(lunch(added("an hour later")).start)).toBe("2 PM");
    const long = lunch(added("make it 2 hours"));
    expect(long.end - long.start).toBe(2 * 3_600_000);
    expect(added("call it catching up").events.some((e) => e.title === "Catching up")).toBe(true);
  });

  it("goes and comes back", () => {
    expect(lunch(added("cancel it")).status).toBe("cancelled");
    const back = lunch(added("cancel it", "actually keep it"));
    expect(back.status).toBe("confirmed");
    expect(time(back.start)).toBe("1 PM");
  });

  it("keeps a morning run in the morning", () => {
    const w = chat(["move my run", "9"]);
    expect(time(event(w, "run")!.start)).toBe("9 AM");
  });

  it("books the day they named", () => {
    const w = chat(["dentist friday", "10"]);
    const dentist = w.events.filter((e) => /dentist/i.test(e.title) && !e.seeded);
    expect(dentist).toHaveLength(1);
    expect(dentist[0].start).toBeLessThan(addDays(w.base, 7));
    expect(weekday(dentist[0].start)).toBe(5);
  });
});

describe("the list", () => {
  const titles = (w: World) => w.tasks.filter((t) => !t.done && !t.seeded).map((t) => t.title);

  it("takes another, a correction and a change of mind", () => {
    expect(titles(chat(["add milk to my list", "and eggs"]))).toEqual(expect.arrayContaining(["Milk", "Eggs"]));
    expect(titles(chat(["add milk to my list", "make it oat milk"]))).toEqual(["Oat milk"]);
    expect(titles(chat(["add milk to my list", "undo"]))).toEqual([]);
  });

  it("doesn't put the same thing on twice", () => {
    expect(titles(chat(["i need to renew my passport"]))).toEqual([]);
  });

  it("won't take “it” for a thing to buy", () => {
    expect(titles(chat(["get it"]))).toEqual([]);
    expect(titles(chat(["add it to my list"]))).toEqual([]);
  });
});

describe("things that aren't about TextPilot", () => {
  it("doesn't offer the waitlist to someone going to the airport", () => {
    expect(chat(["how do i get to the airport"]).ask?.id).not.toBe("waitlist");
    expect(chat(["how do i get this"]).ask?.id).toBe("waitlist");
  });

  it("doesn't file a bad day under to-dos", () => {
    for (const text of ["rough day", "ugh", "so annoyed right now", "i can't sleep"]) expect(chat([text]).ask, text).toBeNull();
  });
});

describe("a second table", () => {
  it("isn't taken for the one already booked", () => {
    const w = chat([play("dinner"), "Book it", "Book dinner for 2 tomorrow at 7"]);
    expect(lastCard(w, "reservation")).toMatchObject({ party: 2, state: "held" });
    expect(dayDiff(lastCard(w, "reservation").start, w.base)).toBe(1);
    expect(states(w, "reservation")).toEqual(["booked", "held"]);
  });

  it("is still the same one for “make it 8” and “cancel dinner”", () => {
    const moved = chat([play("dinner"), "Book it", "make it 8"]);
    expect(states(moved, "reservation")).toEqual(["booked"]);
    expect(fmtSpoken(lastCard(moved, "reservation").start)).toBe("8");
    expect(states(chat([play("dinner"), "Book it", "cancel dinner"]), "reservation")).toEqual(["released"]);
  });
});

describe("a message that goes later", () => {
  it("says which day when it isn't today", () => {
    expect(lastCard(chat(["tell priya thanks for today", "send it at 5"]), "outbound").sendDay).toBeUndefined();
    const friday = lastCard(chat(["tell priya thanks for today", "send it friday at 9"]), "outbound");
    expect(sendsLine(friday.sendAt, friday.sendDay)).toBe("Sends Friday at 9:00 AM");
  });
});
