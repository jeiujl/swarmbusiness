import { describe, expect, it } from "vitest";
import { plan } from "@/lib/sim/brain";
import { addDays, at, baseFor } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import { simulate, step } from "@/lib/sim/simulate";
import type { Input, ScenarioId, World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";

/*
 * People change the subject. A question TextPilot has left open must not turn
 * the next request into an answer to it: “Lunch with Sam tomorrow at 1” is a
 * lunch, even when it was just asked when to nudge you about the milk.
 */

const base = baseFor(new Date(2026, 2, 11, 10));
const preset = new Map(Object.entries(SCENARIOS).map(([id, s]) => [s.text, id as ScenarioId]));
const text = (t: string): Input => ({ t: "text", text: t, ...(preset.has(t) ? { scenario: preset.get(t) } : null) });

/** What the last text added to the thread: its words, and the kinds of card. */
function added(before: World, after: World) {
  const news = after.messages.slice(before.messages.length).filter((m) => m.from === "pilot");
  return {
    cards: news.flatMap((m) => (m.kind === "card" ? [m.card.kind] : [])),
    words: news.map((m) => (m.kind === "text" || m.kind === "marker" ? m.text : m.kind === "card" ? `[${m.card.kind}]` : "")).join(" "),
  };
}

const tables = (w: World) => w.messages.flatMap((m) => (m.kind === "card" && m.card.kind === "reservation" ? [m.card] : []));

/** Whole requests, and how to tell that they were understood. */
const REQUESTS: Record<string, (before: World, after: World) => boolean> = {
  "Book dinner for 2 tomorrow at 7": (_, a) => tables(a).some((r) => r.party === 2 && r.start === at(addDays(base, 1), 19)),
  "Remind me to call the bank at 5": (_, a) => a.nudges.some((n) => /call the bank/i.test(n.title)),
  "Lunch with Sam tomorrow at 1": (_, a) => a.events.some((e) => /lunch with sam/i.test(e.title)),
  "What’s on my calendar Friday?": (b, a) => /friday/i.test(added(b, a).words) && a.nudges.length === b.nudges.length,
  "Add eggs to my list": (_, a) => a.tasks.some((t) => /eggs/i.test(t.title)),
  "tell Mom I’m on my way": (b, a) => added(b, a).cards.includes("outbound"),
  "My mom’s birthday is March 3": (_, a) => [...a.memories.map((m) => m.text), ...a.events.map((e) => e.title)].some((x) => /birthday/i.test(x)),
  "What do you know about me?": (b, a) => added(b, a).cards.includes("facts"),
  "How much does it cost?": (b, a) => /\$\d/.test(added(b, a).words),
  "I’m allergic to peanuts": (_, a) => a.memories.some((m) => /peanut/i.test(m.text)),
};

/** Questions with a definite kind of answer. “What should I say to Mom?” isn’t here: anything could be the answer. */
const OPEN: Record<string, string[]> = {
  "Want it? (a table)": ["Book dinner for 4 Friday"],
  "Want it? (a flight)": ["Remind me when my flight drops"],
  "Want me to text Jake? (a bill)": ["Split this receipt & text Jake"],
  "Send it? (a text)": ["tell sam im running late"],
  "When should I remind you?": ["remind me to call the vet"],
  "Want a nudge too?": ["Add oat milk to my list"],
  "When is it?": ["schedule a haircut"],
  "Want me to hold it?": ["am I free tomorrow at 3?"],
  "Text me your email": ["how do I sign up?"],
  "Forget everything?": ["forget everything"],
};

describe("changing the subject", () => {
  it("each request works on its own", () => {
    const before = createWorld(base);
    const wrong = Object.entries(REQUESTS).flatMap(([request, understood]) => (understood(before, step(before, { t: "text", text: request })) ? [] : [request]));
    expect(wrong).toEqual([]);
  });

  for (const [question, path] of Object.entries(OPEN)) {
    it(`works while “${question}” is open`, () => {
      const before = simulate(base, path.map(text));
      const wrong = Object.entries(REQUESTS).flatMap(([request, understood]) => {
        const after = step(before, { t: "text", text: request });
        return understood(before, after) ? [] : [`“${request}” got: ${added(before, after).words}`];
      });
      expect(wrong).toEqual([]);
    });
  }
});

describe("asking about nudges", () => {
  // The companion lists them, so the thread has to know about them too.
  for (const question of ["what reminders do I have?", "show me my reminders", "what are you going to remind me about?"]) {
    it(`“${question}” is understood`, () => {
      const before = step(createWorld(base), { t: "text", text: "Remind me to call Mom at 6" });
      expect(plan(before, question).some((s) => s.do === "unsure")).toBe(false);
      expect(added(before, step(before, { t: "text", text: question })).words).toMatch(/call mom|\[facts\]|\[reminder\]|\[agenda\]/i);
    });
  }
});
