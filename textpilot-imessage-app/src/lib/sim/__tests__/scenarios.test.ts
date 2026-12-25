import { describe, expect, it } from "vitest";
import { at, dayDiff, fmtSpoken, weekday } from "../clock";
import { receiptTotals, RESTAURANTS } from "../data";
import { event, memory, nudge, task } from "../world";
import { chat, lastCard, lastReply, play, WEEK } from "./helpers";

describe("dinner", () => {
  it("holds a table and waits for a yes", () => {
    const w = chat([play("dinner")]);
    expect(lastCard(w, "reservation")).toMatchObject({ party: 4, state: "held", place: "Osteria Lena" });
    expect(w.offers).toEqual(["Book it", "Something earlier", "Somewhere cheaper"]);
    expect(w.events.some((e) => e.key.startsWith("table-"))).toBe(false);
  });

  it("only books, adds the event and sets the nudge once told to", () => {
    const w = chat([play("dinner"), "Book it"]);
    const card = lastCard(w, "reservation");
    expect(card.state).toBe("booked");
    const ev = w.events.find((e) => e.key.startsWith("table-"))!;
    expect(ev).toMatchObject({ start: card.start, status: "confirmed" });
    expect(nudge(w, `leave-${ev.key}`)?.at).toBe(card.start - 25 * 60_000);
  });

  it("lands on a Friday evening whichever day the visitor arrives", () => {
    for (const base of WEEK) {
      const w = chat([play("dinner"), "Book it"], base);
      const start = lastCard(w, "reservation").start;
      expect(weekday(start)).toBe(5);
      expect(start).toBeGreaterThan(w.base);
      expect(dayDiff(start, base)).toBeLessThan(7);
    }
  });

  it("uses what it remembers, and stops when that is forgotten", () => {
    const kept = lastCard(chat([play("dinner")]), "reservation").place;
    const forgot = lastCard(chat(["forget that jake can't eat shellfish", play("dinner")]), "reservation").place;
    expect(RESTAURANTS.find((r) => r.name === kept)?.shellfish).toBe(false);
    expect(RESTAURANTS.find((r) => r.name === forgot)?.shellfish).toBe(true);
  });

  it("learns from being asked for earlier or cheaper", () => {
    const w = chat([play("dinner"), "Something earlier", "Somewhere cheaper"]);
    expect(memory(w, "dinner-time")).toBeDefined();
    expect(memory(w, "dinner-budget")?.text).toContain("$25");
    const card = lastCard(w, "reservation");
    expect(card.price).toBeLessThanOrEqual(25);
    expect(fmtSpoken(card.start)).toBe("6:15");
  });

  it("tells times and party sizes apart", () => {
    expect(fmtSpoken(lastCard(chat([play("dinner"), "what about 9?"]), "reservation").start)).toBe("9");
    expect(lastCard(chat([play("dinner"), "make it 6 people"]), "reservation").party).toBe(6);
    expect(lastCard(chat([play("dinner"), "make it 3"]), "reservation").party).toBe(3);
    expect(fmtSpoken(lastCard(chat([play("dinner"), "make it 8"]), "reservation").start)).toBe("8");
  });

  it("asks about Jake before a shellfish place, and never invites him to one", () => {
    const asked = chat([play("dinner"), "sushi"]);
    expect(lastReply(asked)).toContain("Is Jake coming?");
    const w = chat([play("dinner"), "sushi", "book it", "Text the group"]);
    const out = lastCard(w, "outbound");
    expect(out.to).toBe("Sam and Ana");
    expect(out.body).not.toMatch(/shrimp|shellfish/);
  });

  it("lets go when told no, and cancels cleanly after booking", () => {
    expect(lastCard(chat([play("dinner"), "no"]), "reservation").state).toBe("released");
    const w = chat([play("dinner"), "Book it", "cancel dinner friday"]);
    expect(lastCard(w, "reservation").state).toBe("released");
    expect(w.events.find((e) => e.key.startsWith("table-"))?.status).toBe("cancelled");
    expect(w.nudges.filter((n) => n.key.startsWith("leave-")).every((n) => n.status === "cancelled")).toBe(true);
  });

  it("doesn't double-book the same night", () => {
    const w = chat([play("dinner"), "Book it", play("dinner")]);
    expect(lastReply(w)).toContain("You already have");
    expect(w.events.filter((e) => e.key.startsWith("table-"))).toHaveLength(1);
  });

  it("turns down parties it can't hold and times that have passed", () => {
    expect(lastReply(chat(["dinner for 20 on saturday"]))).toContain("private room");
    expect(lastReply(chat(["book dinner yesterday"]))).toContain("already happened");
  });
});

describe("flight", () => {
  it("watches, drops, and books only on a yes", () => {
    const w = chat([play("flight")]);
    expect(lastCard(w, "fare")).toMatchObject({ state: "dropped", price: 318 });
    expect(event(w, "flight-ny")).toBeUndefined();
    const booked = chat([play("flight"), "Grab it"]);
    expect(lastCard(booked, "fare")).toMatchObject({ state: "booked", seat: "14A" });
    expect(event(booked, "flight-ny")).toBeDefined();
  });

  it("gets there the day before the wedding", () => {
    for (const base of WEEK) {
      const w = chat([play("flight"), "Grab it"], base);
      expect(dayDiff(event(w, "wedding")!.start, event(w, "flight-ny")!.start)).toBe(1);
    }
  });

  it("follows the seat preference", () => {
    const w = chat(["i prefer aisle seats", play("flight"), "Grab it"]);
    expect(lastCard(w, "fare").seat).toBe("21C");
    expect(lastCard(chat(["i prefer aisle seats", play("flight"), "Grab it", "I always want the window"]), "fare").seat).toBe("14A");
  });

  it("never skips past the 3 o'clock call while it's still to try", () => {
    const w = chat([play("flight"), play("package"), "yes"]);
    expect(w.now).toBeLessThan(at(w.base, 15));
  });
});

describe("receipt", () => {
  it("adds up to the cent", () => {
    const r = receiptTotals();
    expect(r.subtotal + r.tax + r.tip).toBe(r.total);
    expect(r.you + r.jake).toBe(r.total);
    expect(r).toMatchObject({ total: 8168, you: 3730, jake: 4438 });
  });

  it("splits evenly without losing a cent", () => {
    const card = lastCard(chat([play("receipt"), "Just split it evenly"]), "split");
    expect(card.shares.reduce((s, x) => s + x.cents, 0)).toBe(card.totalCents);
  });

  it.each(["don't send it", "no", "do not send that", "never mind"])("does not text Jake after “%s”", (no) => {
    const w = chat([play("receipt"), no]);
    expect(lastCard(w, "outbound").state).toBe("discarded");
    expect(lastCard(w, "split").state).toBe("draft");
    expect(nudge(w, "jake-pays")).toBeUndefined();
  });

  it("keeps the draft after “not yet”, and still waits for a yes", () => {
    const w = chat([play("receipt"), "not yet"]);
    expect(lastCard(w, "outbound").state).toBe("draft");
    expect(lastCard(chat([play("receipt"), "not yet", "ok send it"]), "outbound").state).toBe("replied");
  });

  it("sends, then hears back and marks it paid", () => {
    const w = chat([play("receipt"), "Send it"]);
    expect(lastCard(w, "outbound")).toMatchObject({ state: "replied", to: "Jake" });
    expect(lastCard(w, "split").state).toBe("paid");
  });

  it("remembers an even split for next time", () => {
    const w = chat([play("receipt"), "Just split it evenly", "Send it"]);
    expect(memory(w, "split-style")?.text).toMatch(/evenly/);
  });
});

describe("briefing", () => {
  it("leads with the call that matters", () => {
    expect(lastReply(chat([play("briefing")]))).toContain("Your 3 o’clock is the one that matters");
  });

  it("schedules itself for the morning, not the evening", () => {
    const w = chat([play("briefing"), "Send this every weekday at 7"]);
    const n = nudge(w, "briefing")!;
    expect(n.repeat).toBe("weekdays");
    expect(new Date(n.at!).getUTCHours()).toBe(7);
  });

  it("has something true to say every day of the week", () => {
    for (const base of WEEK) expect(lastCard(chat([play("briefing")], base), "briefing").items.length).toBeGreaterThan(0);
  });
});

describe("package", () => {
  it("asks before leaving a note for the driver", () => {
    const w = chat([play("package")]);
    expect(lastCard(w, "tracking").note).toBeUndefined();
    const yes = chat([play("package"), "Side gate is good"]);
    expect(lastCard(yes, "tracking")).toMatchObject({ state: "delivered", note: "Leave by the side gate" });
    expect(memory(yes, "side-gate")).toBeDefined();
    const no = chat([play("package"), "I’ll be home"]);
    expect(lastCard(no, "tracking").note).toBeUndefined();
    expect(memory(no, "side-gate")).toBeUndefined();
  });
});

describe("call", () => {
  it("adds what's owed to the list", () => {
    expect(task(chat([play("call")]), "marlow-terms")).toBeDefined();
  });

  it("moves the call only after Priya agrees", () => {
    const asked = chat([play("call"), "Move it to 3:30"]);
    expect(event(asked, "marlow")!.start).toBe(at(asked.base, 15));
    const w = chat([play("call"), "Move it to 3:30", "Send it"]);
    expect(event(w, "marlow")!.start).toBe(at(w.base, 15, 30));
    expect(nudge(w, "marlow")!.at).toBe(at(w.base, 15, 20));
    expect(lastCard(w, "prep").start).toBe(at(w.base, 15, 30));
  });

  it("schedules the follow-up for after the call", () => {
    const w = chat([play("call"), "Draft the follow-up", "Send it after the call"]);
    expect(lastCard(w, "outbound")).toMatchObject({ state: "scheduled", via: "email", sendAt: at(w.base, 15, 35) });
  });
});

describe("all six in a row", () => {
  it("never repeats a preset it has already done", () => {
    const w = chat([play("dinner"), "Book it", play("flight"), "Grab it", play("receipt"), "Send it", play("briefing"), play("package"), "yes", play("call")]);
    expect(w.played).toHaveLength(6);
    expect(w.offers.length).toBeGreaterThan(0);
  });
});
