import { describe, expect, it } from "vitest";
import { checkTurn, type IntakeMove, type IntakeRequest, type IntakeTurn } from "@/adapters";

const request: IntakeRequest = {
  turnId: "NL-C2042:3",
  shop: { name: "Northline Plumbing & Drain", trade: "plumbing" },
  ownerName: "Dave",
  thread: [
    { from: "ringback", text: "Sorry we missed you. The office opens at 8:00 AM tomorrow." },
    { from: "caller", text: "can you come at 5:00? the last guy only charged $90" },
  ],
  known: { firstName: null, issueId: null, area: null, answers: {} },
  questions: [
    { id: "address", text: "What’s the address?" },
    { id: "fee", text: "There’s a $45 fee after 6 PM. Is that okay?" },
  ],
  issues: [{ id: "burst_pipe", label: "Burst pipe" }],
  slots: [
    { id: "a", label: "8:30 PM tonight" },
    { id: "b", label: "9:15 PM tonight" },
  ],
  priceRange: "$1,575 to $2,130",
};

const check = (move: IntakeMove, learned: IntakeTurn["learned"] = {}, over = {}) =>
  checkTurn({ ...request, ...over }, { learned, urgency: null, move });
const say = (text: string) => check({ do: "say", text });

describe("checkTurn", () => {
  it.each([
    "I have 8:30 PM or 9:15 PM tonight. Which works?",
    "8:30 it is.",
    "I can do 8:30pm.",
    "The office opens at 8 AM tomorrow.",
    "There’s a $45 fee after 6 PM. Is that okay?",
    "That runs $1,575 to $2,130 installed.",
    "Is it unit 12 or 14?",
    "8 o’clock tomorrow is when the office opens.",
    "It was $45 dollars even after 6 PM.",
  ])("lets through what it was told: %s", (text) => {
    expect(say(text)).toBeNull();
  });

  it.each([
    ["a time only the caller named", "Sure, 5:00 works.", "Nobody gave it the time 5:00."],
    ["a time it made up", "See you at 7pm.", "Nobody gave it the time 7:00 PM."],
    ["the wrong half of the day", "See you at 8:30 AM.", "Nobody gave it the time 8:30 AM."],
    ["a price only the caller named", "We can match $90.", "Nobody gave it the price $90."],
    ["a price it made up", "That’s $1,500 all in.", "Nobody gave it the price $1500."],
    ["a price in words", "Call it 1,500 dollars.", "Nobody gave it the price $1500."],
    ["a time in words", "We’ll be there at 5 o’clock.", "Nobody gave it the time 5:00."],
    ["noon", "Someone will be there by noon.", "Nobody gave it the time 12:00 PM."],
    ["an unfilled blank", "Hi {name}, what’s up?", "The text still has a blank to fill in."],
    ["nothing at all", "  ", "The text is empty."],
    ["an essay", "a ".repeat(200), "The text is too long."],
  ])("stops %s", (_, text, problem) => {
    expect(say(text)).toBe(problem);
  });

  it("leaves an owner’s own long question alone, but not what is wrapped around it", () => {
    const text = `Tell us everything about the pipes. ${"And the drains. ".repeat(25)}`.trim();
    const questions = [{ id: "all", text }];
    const ask = (words: string) => check({ do: "say", text: words }, {}, { questions });
    expect(text.length).toBeGreaterThan(400);
    expect(ask(text)).toBeNull();
    expect(ask(`Got it. ${text}`)).toBeNull();
    expect(ask(`${"Got it. ".repeat(41)}${text}`)).toBe("The text is too long.");
  });

  it("checks the parting words too, and takes silence for an answer", () => {
    expect(check({ do: "close", result: "lost", text: "Call back at 5:00." })).toContain("5:00");
    expect(check({ do: "close", result: "opted_out", text: null })).toBeNull();
    expect(check({ do: "find_slots" })).toBeNull();
  });

  it("only books a time that was on offer", () => {
    expect(check({ do: "book", slotId: "b" })).toBeNull();
    expect(check({ do: "book", slotId: "c" })).toBe("That time was never offered.");
    expect(check({ do: "book", slotId: "a" }, {}, { slots: [] })).not.toBeNull();
  });

  it("quotes nothing when there is no price to give", () => {
    const quote: IntakeMove = { do: "quote", text: "Dave will send you a price." };
    expect(check(quote)).toBeNull();
    expect(check(quote, {}, { priceRange: null })).toBe("There is no price to give.");
  });

  it("only files answers to questions the shop asks, and issues from the catalogue", () => {
    const move: IntakeMove = { do: "find_slots" };
    expect(
      check(move, { issueId: "burst_pipe", answers: { address: "42 Fairholt Cres" } }),
    ).toBeNull();
    expect(check(move, { issueId: "haunted_house" })).toBe(
      '"haunted_house" is not in the catalogue.',
    );
    expect(check(move, { answers: { card_number: "4111" } })).toBe('Nobody asked "card_number".');
  });
});
