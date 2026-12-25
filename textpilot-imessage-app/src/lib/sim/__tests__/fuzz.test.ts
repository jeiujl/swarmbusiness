import { describe, expect, it } from "vitest";
import { DAY, FALLBACK_BASE } from "../clock";
import { SCENARIO_ORDER, SCENARIOS } from "../data";
import { simulate, step } from "../simulate";
import { describe as inWords } from "../summary";
import type { Input, World } from "../types";
import { createWorld } from "../world";

/*
 * Long random conversations on random days. Nobody checks the words here, only
 * the promises that have to hold after any text at all.
 */

const PHRASES = [
  "yes", "no", "ok", "sure", "nvm", "cancel", "send it", "don't send it", "book it", "earlier", "later", "cheaper", "at 8", "make it 6", "tomorrow", "friday at 7",
  "remind me to call mom at 6", "remind me", "in 20 minutes", "every monday at 9", "what's on my calendar", "am i free friday at 6?", "move my 3pm to 4", "cancel the dentist",
  "lunch with ana tomorrow at 1", "yoga every tuesday at 7am", "what's on my list", "add milk to my list", "i returned the jacket", "tell sam i'm late", "ask ana if she's coming",
  "text the group i'm late", "text sam", "dinner for 2 tomorrow", "sushi for 4 tonight", "table for 30", "i'm vegetarian", "i live in oakland", "forget everything", "forget the window seat",
  "what do you know about me", "how do you know that", "20% tip on 84", "split 90 three ways", "12*8", "weather tomorrow", "what time is it", "how much is it", "is it private",
  "sam@example.com", "thanks", "lol", "❤️", "🎉", "hi", "are you a bot", "tell me a joke", "STOP", "START", "asdf", "???", "你好", "مرحبا كيف حالك", "<b>hi</b>", "' OR 1=1 --",
  "skip ahead", "done", "snooze 10 minutes", "Skip ahead to 6 PM", "draft the follow-up", "send it after the call", "side gate is good", "i'll be home", "grab it", "keep watching",
  "make it funnier", "just split it evenly", "what did you book for me", "move everything to tomorrow", "4242 4242 4242 4242", "a".repeat(700), "\n\n", "   ", "0", "-1", "$", "%%%",
];

/** Small seeded generator, so a failure can be run again. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

function check(w: World, trail: string) {
  expect(w.offers.length, trail).toBeLessThanOrEqual(6);
  expect(new Set(w.offers).size, trail).toBe(w.offers.length);
  expect(new Set(w.messages.map((m) => m.id)).size, trail).toBe(w.messages.length);
  expect(w.parked.length, trail).toBeLessThanOrEqual(4);
  for (let i = 1; i < w.messages.length; i++) expect(w.messages[i].at, trail).toBeGreaterThanOrEqual(w.messages[i - 1].at);
  for (const e of w.events) expect(e.end, `${trail} ${e.title}`).toBeGreaterThan(e.start);
  for (const list of [w.memories, w.nudges, w.events, w.tasks]) {
    expect(new Set(list.map((x) => x.key)).size, trail).toBe(list.length);
    expect(new Set(list.map((x) => x.id)).size, trail).toBe(list.length);
  }
  for (const m of w.messages.filter((x) => x.turn === w.turn && x.from === "pilot")) {
    const words = inWords(m, w.now);
    expect(words, trail).not.toMatch(/undefined|NaN|\[object|null\b|Invalid| {2}/);
    expect(words.trim(), trail).not.toBe("");
    // Typewriter quotes only ever come from the visitor.
    if (m.kind === "text") expect(m.text, trail).not.toMatch(/\w'\w/);
  }
}

describe("any conversation", () => {
  it("keeps its promises", () => {
    for (let run = 0; run < 220; run++) {
      const roll = dice(run + 1);
      const base = FALLBACK_BASE + Math.floor(roll() * 730) * DAY;
      const inputs: Input[] = [];
      let w = createWorld(base);
      for (let i = 0; i < 14; i++) {
        const r = roll();
        let input: Input;
        if (r < 0.2) {
          const id = SCENARIO_ORDER[Math.floor(roll() * SCENARIO_ORDER.length)];
          input = { t: "text", text: SCENARIOS[id].text, scenario: id };
        } else if (r < 0.55 && w.offers.length) {
          input = { t: "text", text: w.offers[Math.floor(roll() * w.offers.length)] };
        } else {
          input = { t: "text", text: PHRASES[Math.floor(roll() * PHRASES.length)] };
        }
        inputs.push(input);
        w = step(w, input);
        check(w, inputs.map((x) => (x.t === "text" ? x.text.slice(0, 40) : x.t)).join(" / "));
      }
      // Shared links rebuild the conversation from its inputs alone.
      expect(simulate(base, w.log)).toEqual(w);
      expect(JSON.parse(JSON.stringify(w))).toEqual(JSON.parse(JSON.stringify(simulate(base, inputs))));
    }
  });
});
