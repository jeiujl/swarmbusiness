import { describe, expect, it } from "vitest";
import { addDays, at, weekday } from "../clock";
import { calculate, compose } from "../skills";
import { HIDDEN, isEmojiOnly, isSensitive, money, normalize, toFact } from "../text";
import { event, eventsOn, memory, nudge } from "../world";
import { chat, lastCard, lastReply, play } from "./helpers";

describe("things it must never get wrong", () => {
  it.each(["i want to die", "im thinking about killing myself", "i don't want to be here anymore"])("points to real help for “%s”", (text) => {
    const w = chat([text]);
    expect(lastReply(w)).toContain("988");
    expect(w.offers).toEqual([]);
  });

  it.each(["this traffic is killing me", "i would kill for a taco", "kill the 5pm reminder", "that joke killed me"])("doesn't overreact to “%s”", (text) => {
    expect(lastReply(chat([text]))).not.toContain("988");
  });

  it("sends emergencies to emergency services", () => {
    expect(lastReply(chat(["i can't breathe"]))).toContain("911");
  });

  it.each(["4242 4242 4242 4242", "my password is hunter2", "ssn: 123-45-6789"])("masks “%s” everywhere it is kept", (text) => {
    const w = chat([text]);
    expect(JSON.stringify(w)).not.toContain(text);
    expect(w.messages.find((m) => m.from === "me")).toMatchObject({ text: HIDDEN });
    expect(lastReply(w)).toContain("I haven’t kept that one");
  });

  it("stops on STOP and starts on START", () => {
    const w = chat(["STOP"]);
    expect(w.paused).toBe(true);
    expect(lastReply(chat(["STOP", "book dinner for 4 friday"]))).toContain("paused");
    expect(chat(["STOP", "START"]).paused).toBe(false);
  });

  it("shows every outgoing message before it goes", () => {
    for (const text of ["tell sam i'm running late", "email priya that the contract is ready", "text the group i'm late", "text mom happy birthday"]) {
      expect(lastCard(chat([text]), "outbound").state, text).toBe("draft");
    }
  });

  it("doesn't move money", () => {
    for (const text of ["venmo jake 40", "send jake $40", "pay sam $12"]) expect(lastReply(chat([text])), text).toContain("I don’t send it");
  });
});

describe("open questions", () => {
  it("comes back to the table after a change of subject", () => {
    const w = chat([play("dinner"), "what's the weather tomorrow"]);
    expect(w.offers[0]).toBe("Book Osteria Lena");
    expect(lastCard(chat([play("dinner"), "what's the weather tomorrow", "yes"]), "reservation").state).toBe("booked");
  });

  it("keeps the table on hold while a reminder is set", () => {
    const w = chat([play("dinner"), "remind me to call mom at 6", "book it"]);
    expect(lastCard(w, "reservation").state).toBe("booked");
    expect(nudge(w, "r-call-mom")?.status).toBe("scheduled");
  });

  it("cancels the dinner, not the reminder that was set last", () => {
    const w = chat([play("dinner"), "Book it", "remind me to call mom at 6", "cancel dinner friday"]);
    expect(nudge(w, "r-call-mom")?.status).toBe("scheduled");
    expect(w.events.find((e) => e.key.startsWith("table-"))?.status).toBe("cancelled");
  });

  it("doesn't take a bare yes for anything when nothing is open", () => {
    expect(lastReply(chat(["yes"]))).toMatch(/To what|Yes to what/);
  });
});

describe("reminders", () => {
  it("sets one, skips to it, snoozes it, finishes it", () => {
    const w = chat(["remind me to call mom at 6"]);
    expect(nudge(w, "r-call-mom")).toMatchObject({ title: "Call Mom", at: at(w.base, 18), status: "scheduled" });
    const rung = chat(["remind me to call mom at 6", "Skip ahead to 6 PM"]);
    expect(rung.now).toBe(at(rung.base, 18));
    expect(lastReply(rung)).toContain("Call Mom");
    const snoozed = chat(["remind me to call mom at 6", "Skip ahead to 6 PM", "snooze 10 minutes"]);
    expect(nudge(snoozed, "r-call-mom")).toMatchObject({ at: at(snoozed.base, 18, 10), status: "scheduled" });
    const done = chat(["remind me to call mom at 6", "Skip ahead to 6 PM", "done"]);
    expect(nudge(done, "r-call-mom")?.status).toBe("done");
  });

  it("asks for what's missing", () => {
    expect(lastReply(chat(["remind me"]))).toContain("About what?");
    const w = chat(["remind me", "buy stamps", "tomorrow at noon"]);
    expect(nudge(w, "r-buy-stamps")?.at).toBe(at(addDays(w.base, 1), 12));
  });

  it("reads mornings as mornings", () => {
    const w = chat(["wake me up at 6:30 tomorrow"]);
    expect(nudge(w, "r-wake-up")?.at).toBe(at(addDays(w.base, 1), 6, 30));
  });

  it("waits on a moment, not only a time", () => {
    expect(nudge(chat(["remind me when i get home to feed the cat"]), "r-feed-the-cat")).toMatchObject({ trigger: "When you get home", status: "watching" });
  });

  it("counts back from an event", () => {
    const w = chat(["remind me 10 minutes before my 3pm"]);
    expect(w.nudges.find((n) => n.key.startsWith("r-"))?.at).toBe(at(w.base, 14, 50));
  });
});

describe("calendar", () => {
  it("adds, spots clashes, repeats", () => {
    const w = chat(["coffee with priya tuesday at 10"]);
    expect(w.events.find((e) => e.title === "Coffee with Priya")).toMatchObject({ people: ["Priya"], status: "confirmed" });
    expect(lastReply(chat(["add a call at 3pm"]))).toContain("runs into Marlow Goods");
    const yoga = chat(["yoga every tuesday at 7am"]);
    for (let i = 1; i <= 4; i++) {
      const tuesday = addDays(yoga.base, ((2 - weekday(yoga.base) + 7) % 7) + 7 * i);
      expect(eventsOn(yoga, tuesday).map((e) => e.title)).toContain("Yoga");
    }
  });

  it("moves by name, by time and by amount", () => {
    const a = chat(["move the dentist to 10"]);
    expect(new Date(event(a, "dentist")!.start).getUTCHours()).toBe(10);
    const b = chat(["push the design review back an hour"]);
    expect(event(b, "morning")!.start).toBe(at(b.base, 12));
    // A client meeting needs the client's agreement first.
    expect(lastCard(chat(["push my 3pm back 30 minutes"]), "outbound")).toMatchObject({ to: "Priya Shah", state: "draft" });
  });

  it("answers questions about the day", () => {
    expect(lastReply(chat(["am i free at 3"]))).toContain("Marlow Goods");
    expect(lastReply(chat(["am i free friday at 6?"]))).toContain("You’re free");
    expect(lastReply(chat(["when is ana's wedding"]))).toContain("Ana’s wedding is");
  });
});

describe("memory", () => {
  it.each<[string, string]>([
    ["i'm vegetarian", "Vegetarian"],
    ["i love oat milk", "Loves oat milk"],
    ["my mom's birthday is march 3", "Mom’s birthday is March 3"],
    ["remember that sam's kid is called theo", "Sam’s kid is called Theo"],
    ["call me max", "Goes by Max"],
    ["i'm allergic to peanuts", "Allergic to peanuts"],
  ])("“%s” becomes “%s”", (said, kept) => {
    expect(chat([said]).memories[0].text).toBe(kept);
  });

  it("shows, explains and forgets", () => {
    expect(lastCard(chat(["what do you know about me"]), "facts").items).toContain("Window seat, always");
    expect(lastReply(chat(["how do you know jake can't eat shellfish"]))).toContain("You told me");
    expect(memory(chat(["forget the window seat"]), "seat-window")).toBeUndefined();
    expect(chat(["forget everything", "Yes, forget everything"]).memories).toHaveLength(0);
    expect(chat(["forget everything", "No, keep it"]).memories.length).toBeGreaterThan(0);
  });

  it("nudges a week before a birthday, every year", () => {
    const w = chat(["my mom's birthday is march 3"]);
    expect(w.nudges.find((n) => n.title === "Mom’s birthday")).toMatchObject({ repeat: "yearly", at: at(Date.UTC(2026, 1, 24), 9) });
  });
});

describe("honest limits", () => {
  it("says what it can't do and offers what it can", () => {
    expect(lastReply(chat(["order me a pizza"]))).toContain("I can’t order things");
    expect(lastReply(chat(["what's the capital of peru"]))).toMatch(/don’t know|past what this demo knows/);
    expect(lastReply(chat(["are you a real person?"]))).toContain("Not a person");
    expect(lastReply(chat(["watch flights to tokyo"]))).toContain("only knows one route");
  });
});

describe("writing for other people", () => {
  it.each<[string, string, string]>([
    ["ask", "if she's coming to dinner", "Are you coming to dinner?"],
    ["ask", "if he can bring ice", "Can you bring ice?"],
    ["ask", "what time they want to run", "What time do you want to run?"],
    ["ask", "if she needs anything from the store", "Do you need anything from the store?"],
    ["tell", "i'm running late", "I’m running late."],
    ["tell", "to bring ice", "Could you bring ice?"],
    ["tell", "i love him", "I love you."],
    ["text", "happy birthday", "Happy birthday!"],
    ["tell", "dinner is at 7 and to bring wine", "Dinner is at 7. Could you bring wine?"],
  ])("%s … %s", (verb, body, out) => {
    expect(compose(verb, body)).toBe(out);
  });
});

describe("sums", () => {
  it.each<[string, number]>([["12*8+4", 100], ["2+3*4", 14], ["(2+3)*4", 20], ["10/4", 2.5], ["-3+5", 2]])("%s", (expr, value) => {
    expect(calculate(expr)).toBe(value);
  });

  it("refuses anything that isn't arithmetic", () => {
    for (const x of ["alert(1)", "2**8", "1;2", "(1+2"]) expect(calculate(x)).toBeNull();
  });

  it("tips and splits", () => {
    expect(lastReply(chat(["20% tip on 84"]))).toContain("$16.80");
    expect(lastReply(chat(["split 90 three ways"]))).toContain("$30 each");
    expect(lastReply(chat(["split 100 three ways"]))).toContain("$33.33 each");
  });
});

describe("text helpers", () => {
  it("normalises without changing meaning", () => {
    expect(normalize("  Remind me TMRW pls!! ")).toBe("remind me tomorrow please");
    expect(toFact("i hate cilantro")).toBe("Hates cilantro");
    expect(money(123456)).toBe("$1,234.56");
  });

  it("knows emoji from text", () => {
    expect(isEmojiOnly("🎉🎉")).toBe(true);
    expect(isEmojiOnly("👨‍👩‍👧")).toBe(true);
    expect(isEmojiOnly("ok 👍")).toBe(false);
    expect(isEmojiOnly("123")).toBe(false);
  });

  it("only flags numbers that are really sensitive", () => {
    expect(isSensitive("call me at 415 555 0132")).toBe(false);
    expect(isSensitive("order 1234567890123")).toBe(false);
    expect(isSensitive("pin: 4821")).toBe(true);
  });
});

describe("after a question it can't answer", () => {
  const after = (next: string) => chat(["what's the tallest building in chicago?", next]);
  const mine = (w: ReturnType<typeof after>) => ({
    tasks: w.tasks.filter((k) => !k.seeded).map((k) => k.title),
    nudges: w.nudges.filter((n) => !n.seeded).map((n) => n.title),
    memories: w.memories.filter((m) => !m.seeded).map((m) => m.text),
  });
  const LOOK_UP = "Look up “what’s the tallest building in chicago”";

  it.each(["Add it to my list", "yes", "put that on my list", "save it", "sure, my list"])("“%s” is about the question", (next) => {
    expect(mine(after(next)).tasks).toEqual([LOOK_UP]);
  });
  it.each(["remind me tomorrow", "just remind me at 6", "remind me about it tonight", "nudge me in an hour", "remind me friday to look"])("“%s” is about the question", (next) => {
    expect(mine(after(next)).nudges).toEqual([LOOK_UP]);
  });
  it("“Remember it” is about the question", () => {
    expect(mine(after("Remember it")).memories).toEqual([LOOK_UP]);
  });

  it("anything that names something else is a new errand", () => {
    expect(mine(after("add milk to my list")).tasks).toEqual(["Milk"]);
    expect(mine(after("remind me to call mom at 6")).nudges).toEqual(["Call Mom"]);
    expect(mine(after("remember that i hate cilantro")).memories).toEqual([expect.stringMatching(/cilantro/)]);
    for (const next of ["what's on my list?", "what do you remember about me?", "text sam that lunch is on"]) {
      expect(JSON.stringify(mine(after(next)))).not.toContain("tallest");
    }
  });
});

describe("reminding someone else", () => {
  it.each([
    ["remind sam about lunch", "Sam", "Don’t forget lunch."],
    ["remind jake to bring the tent on friday", "Jake", "Don’t forget to bring the tent on Friday."],
    ["remind mom to take her pills", "Mom", "Don’t forget to take your pills."],
    ["remind ana that the caterer needs a headcount", "Ana", "Just a reminder that the caterer needs a headcount."],
    ["remind everyone about saturday", "Jake, Sam and Ana", "Don’t forget Saturday."],
  ])("%s", (text, to, body) => {
    expect(lastCard(chat([text]), "outbound")).toMatchObject({ to, body, state: "draft" });
  });

  it("“remind me” is still for you", () => {
    const w = chat(["remind me to text sam at 6"]);
    expect(lastCard(w, "reminder")).toMatchObject({ title: "Text Sam" });
  });
});
