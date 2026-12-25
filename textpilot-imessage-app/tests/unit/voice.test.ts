import { describe, expect, it } from "vitest";
import * as landing from "@/content/landing";
import { PLANS } from "@/content/pricing";
import { SITE } from "@/content/site";
import { baseFor } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import { step } from "@/lib/sim/simulate";
import type { Card, World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";
import { invented, PHONE, PRETEND_PHONE, unlike } from "../support/voice";

/* What TextPilot says and what the page says about it, held to the rules in docs/design.md. */

const base = baseFor(new Date(2026, 2, 11, 10));

/** Every bit of text in a value, however deep. */
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

/** Everything on a card but what a friend wrote back, which is up to them. */
const ours = (card: Card) => strings(card.kind === "outbound" ? { ...card, reply: undefined } : card);

/** Things people ask, on top of everything TextPilot itself suggests. */
const ASKED = [
  "hi", "thanks", "who are you", "are you a real person", "what can you do?", "is it private?", "how much is it?", "asdfghjkl", "who won the 1987 world series?",
  "remind me to call mom at 6", "lunch with Ana tomorrow at 1", "cancel lunch", "add oat milk to my list", "what’s on my list?", "20% tip on 84", "tell sam im running late",
  "whats the weather tmrw", "i’m vegetarian", "what do you know about me?", "forget that i’m vegetarian", "STOP", "START", "sign me up", "nadia@example.com", "how do i cancel?",
  ...Object.values(SCENARIOS).map((s) => s.text),
  ...landing.QUESTIONS.map((q) => q.ask),
  ...landing.MESSY_TEXTS,
];

/** Everything TextPilot says or offers on the way through its own suggestions, and in answer to what people ask. */
function everythingSaid(): string[] {
  const said = new Set<string>();
  const note = (w: World) => {
    for (const m of w.messages) if (m.from === "pilot") for (const s of m.kind === "card" ? ours(m.card) : [m.kind === "photo" ? m.alt : m.text]) said.add(s);
    for (const o of w.offers) said.add(o);
    for (const list of [w.memories, w.nudges, w.events, w.tasks]) for (const s of strings(list)) said.add(s);
  };
  const seen = new Set<string>();
  const from = (w: World, taps: number) => {
    note(w);
    const place = JSON.stringify([w.offers, w.messages.filter((m) => m.turn === w.turn).map((m) => (m.kind === "text" ? m.text : m.kind))]);
    if (!taps || seen.has(place)) return;
    seen.add(place);
    for (const text of w.offers) from(step(w, { t: "text", text }), taps - 1);
  };
  from(createWorld(base), 4);
  for (const text of ASKED) from(step(createWorld(base), { t: "text", text }), 1);
  return [...said];
}

describe("the voice", () => {
  const said = everythingSaid();

  it("sounds the same whatever TextPilot is saying", () => {
    expect(said.length).toBeGreaterThan(200);
    expect(said.flatMap(unlike)).toEqual([]);
  });

  it("sounds the same on the page", () => {
    // Texts and quotes are written the way people write.
    const { VOICES, MESSY_TEXTS, ...page } = landing;
    expect(VOICES.length + MESSY_TEXTS.length).toBeGreaterThan(0);
    expect(strings([page, PLANS, SITE]).flatMap(unlike)).toEqual([]);
  });

  it("claims no crowds, and gives out no real phone number", () => {
    const all = [...said, ...strings([landing, PLANS, SITE])];
    expect(all.flatMap(invented)).toEqual([]);
    for (const number of all.flatMap((s) => s.match(PHONE) ?? [])) expect(number).toMatch(PRETEND_PHONE);
  });
});
