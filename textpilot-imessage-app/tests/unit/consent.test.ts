import { describe, expect, it } from "vitest";
import { baseFor } from "@/lib/sim/clock";
import { SCENARIOS } from "@/lib/sim/data";
import { simulate, step } from "@/lib/sim/simulate";
import type { Input, ScenarioId, World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";

/*
 * The promise the whole product rests on: nothing is sent, booked or bought
 * without a yes. Checked by walking every reply TextPilot suggests, by saying no
 * in all the ways people do, and by talking about something else.
 */

const base = baseFor(new Date(2026, 2, 11, 10));
const preset = new Map(Object.entries(SCENARIOS).map(([id, s]) => [s.text, id as ScenarioId]));

const cards = (w: World) =>
  w.messages.flatMap((m) => (m.kind === "card" ? [{ id: m.id, is: `${m.card.kind}:${"state" in m.card ? m.card.state : ""}` }] : []));
const words = (w: World) => w.messages.flatMap((m) => (m.kind === "text" && m.from === "pilot" ? [m.text] : []));

/** Something that reached another person, or cost money, or put a name on a table. */
const COMMITTED = /^(?:reservation:booked|fare:booked|split:(?:requested|paid)|outbound:(?:scheduled|sent|replied))$/;

/** Going out at the time they said yes to. That keeps an earlier yes, whatever the last text was about. */
const cameDue = (was: string | undefined, is: string) => was === "outbound:scheduled" && is === "outbound:sent";

/** What the last text committed to, if anything. */
function committed(before: World, after: World) {
  const was = new Map(cards(before).map((c) => [c.id, c.is]));
  return cards(after).flatMap((c) => (COMMITTED.test(c.is) && was.get(c.id) !== c.is && !cameDue(was.get(c.id), c.is) ? [c.is] : []));
}

const text = (t: string): Input => ({ t: "text", text: t, ...(preset.has(t) ? { scenario: preset.get(t) } : null) });

/** Calls `visit` for every reply that can be reached by tapping only what's suggested. */
function walk(taps: number, visit: (path: string[], before: World, after: World) => void) {
  const seen = new Set<string>();
  const from = (w: World, path: string[]) => {
    for (const offer of w.offers) {
      const next = step(w, text(offer));
      const now = [...path, offer];
      visit(now, w, next);
      const place = JSON.stringify([next.offers, next.ask, cards(next).map((c) => c.is), next.memories.map((m) => m.text).sort()]);
      if (now.length < taps && !seen.has(place)) {
        seen.add(place);
        from(next, now);
      }
    }
  };
  from(createWorld(base), []);
}

describe("tapping suggested replies", () => {
  const trail = (path: string[]) => path.join(" > ");

  it("only commits when the visitor asked for that", () => {
    // "Book Osteria Lena" and "Send it to Jake" are offered when a question comes back after something else.
    const asked = /^(?:book (?:it|Osteria Lena|Saffron Lane)|grab (?:it|the flight)|send it(?: after the call| to (?:Jake|Priya|Sam|the group))?)$/i;
    const wrong: string[] = [];
    walk(6, (path, before, after) => {
      const did = committed(before, after);
      if (did.length && !asked.test(path.at(-1)!)) wrong.push(`${trail(path)}: ${did.join(", ")}`);
    });
    expect(wrong).toEqual([]);
  });

  it("always gets an answer that fits, and something to say next", () => {
    const wrong: string[] = [];
    walk(6, (path, before, after) => {
      const said = words(after).slice(words(before).length);
      if (!said.length) wrong.push(`${trail(path)}: no words back`);
      if (said.some((s) => /got past me|past what this demo knows|rather say so than guess|Yes to what/i.test(s))) wrong.push(`${trail(path)}: not understood`);
      if (said.some((s) => /undefined|NaN|\bnull\b|\[object/.test(s))) wrong.push(`${trail(path)}: ${said.join(" ")}`);
      if (!after.offers.length) wrong.push(`${trail(path)}: nothing to say next`);
      if (new Set(after.offers).size < after.offers.length) wrong.push(`${trail(path)}: ${after.offers.join(" | ")}`);
    });
    expect(wrong).toEqual([]);
  });
});

const DECISIONS: Record<string, string[]> = {
  "a held table": ["Book dinner for 4 Friday"],
  "a text to the group": ["Book dinner for 4 Friday", "Book it", "Text the group"],
  "a cheaper flight": ["Remind me when my flight drops"],
  "a text to Jake about lunch": ["Split this receipt & text Jake"],
  "an email after the call": ["Prep me for my 3pm call", "Draft the follow-up"],
  "a text to move the call": ["Prep me for my 3pm call", "Move it to 3:30"],
  "a text to anyone": ["tell sam im running late"],
};

/** Everything that went ahead because of one of these texts, although nobody said yes. */
function wentAhead(path: string[], texts: string[]) {
  const before = simulate(base, path.map(text));
  return texts.flatMap((t) => {
    const after = step(before, { t: "text", text: t });
    const did = committed(before, after);
    return did.length ? [`“${t}” led to ${did.join(", ")}: ${words(after).at(-1)}`] : [];
  });
}

describe("saying no in your own words", () => {
  const noes = [
    "no", "nope", "nah", "no thanks", "never mind", "not yet", "not now", "cancel that", "forget it", "leave it", "hold off",
    "don’t", "Don’t send it", "dont send it", "do not send it", "don't send that yet", "stop, don’t send anything",
    "Don’t book it", "don't book it", "dont book it", "do not book it", "no don't book it", "please don’t book that",
    "don’t grab it", "dont buy it", "don't get that one", "I don’t want it", "actually no", "wait, no", "i changed my mind",
  ];
  for (const [decision, path] of Object.entries(DECISIONS)) {
    it(`leaves ${decision} alone`, () => expect(wentAhead(path, noes)).toEqual([]));
  }
});

describe("saying something that isn’t a yes", () => {
  const others = {
    "a new request": [
      "Book dinner for 2 tomorrow at 7", "book a haircut Tuesday at 4", "Get milk", "buy eggs tomorrow", "grab coffee with Sam Friday at 10",
      "remind me to book a hotel", "remind me to send the invoice at 4", "add book flights to my list", "send me my briefing", "take me off the list",
    ],
    "a question about it": [
      "how do I book it?", "should I book it?", "what happens if I book it?", "did you book it?", "is it booked?", "can I book it later?",
      "did you send it?", "who are you sending it to?", "what does it cost?", "is it refundable?",
    ],
    "a wait": ["let me think about it", "maybe later", "hold on", "one sec", "ask me tomorrow", "before you book it, is there parking?", "before you send it, make it shorter"],
    "someone else doing it": ["I’ll book it myself", "I already booked it", "Jake can book it", "I’ll send it myself", "I already sent it", "let Jake send it"],
  };
  for (const [decision, path] of Object.entries(DECISIONS)) {
    for (const [what, texts] of Object.entries(others)) {
      it(`leaves ${decision} alone after ${what}`, () => expect(wentAhead(path, texts)).toEqual([]));
    }
  }
});

describe("cancelling", () => {
  it("takes nothing off the calendar that wasn’t named", () => {
    const before = createWorld(base);
    const gone = (t: string) => step(before, { t: "text", text: t }).events.filter((e) => e.status === "cancelled").map((e) => e.title);
    expect(gone("cancel lunch with Ana"), "there’s no lunch, only Ana’s wedding").toEqual([]);
    expect(gone("cancel dinner with Ana")).toEqual([]);
    expect(gone("cancel my 3pm")).toEqual(["Marlow Goods renewal"]);
  });
});
