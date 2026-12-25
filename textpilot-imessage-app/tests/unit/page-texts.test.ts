import { describe, expect, it } from "vitest";
import { MESSY_TEXTS, QUESTIONS } from "@/content/landing";
import { PLANS } from "@/content/pricing";
import { plan } from "@/lib/sim/brain";
import { baseFor } from "@/lib/sim/clock";
import { SCENARIO_ORDER, SCENARIOS } from "@/lib/sim/data";
import { step } from "@/lib/sim/simulate";
import type { World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";

/*
 * Every text the page holds out to be tapped. One that gets “That one got past
 * me” would make the whole page look like a trick.
 */

const week = Array.from({ length: 7 }, (_, i) => baseFor(new Date(2026, 2, 9 + i, 12)));

const said = (w: World) =>
  w.messages
    .filter((m) => m.turn === w.turn && m.from === "pilot")
    .map((m) => (m.kind === "text" || m.kind === "marker" ? m.text : m.kind === "card" ? JSON.stringify(m.card) : m.alt))
    .join("\n");

const offered = [
  ...SCENARIO_ORDER.map((id) => ({ text: SCENARIOS[id].text, from: "a preset" })),
  ...MESSY_TEXTS.map((text) => ({ text, from: "How it works" })),
  ...QUESTIONS.map(({ ask }) => ({ text: ask, from: "Questions" })),
];

describe("texts the page offers", () => {
  for (const { text, from } of offered) {
    it(`“${text}” (${from}) gets a real answer, any day of the week`, () => {
      for (const base of week) {
        const w = createWorld(base);
        expect(plan(w, text).some((s) => s.do === "unsure"), "understood").toBe(false);
        expect(said(step(w, { t: "text", text }))).toMatch(/\S/);
      }
    });
  }

  it("work in the middle of something else too", () => {
    const middle = step(createWorld(week[2]), { t: "text", text: SCENARIOS.dinner.text, scenario: "dinner" });
    for (const { text } of offered.slice(1)) {
      expect(plan(middle, text).some((s) => s.do === "unsure"), text).toBe(false);
    }
  });
});

describe("the page and the thread agree", () => {
  const answer = (text: string) => said(step(createWorld(week[2]), { t: "text", text }));
  const about = (topic: RegExp) => {
    const found = QUESTIONS.find((x) => topic.test(x.q));
    if (!found) throw new Error(`No question about ${topic}`);
    return found;
  };

  it("on what it costs", () => {
    const { a, ask } = about(/cost/);
    const thread = answer(ask);
    for (const { monthly } of PLANS.filter((p) => p.monthly > 0)) {
      expect(a).toContain(`$${monthly}`);
      expect(thread).toContain(`$${monthly}`);
    }
  });

  it("on asking before anything goes out", () => {
    expect(answer(about(/by itself/).ask)).toMatch(/\byes\b|\bask\b|\bokay\b|\bsay so\b/i);
  });

  it("on being a demo", () => {
    expect(answer(about(/real thing/).ask)).toMatch(/demo|pretend/i);
  });
});
