import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "@/lib/data";
import { smsLength } from "@/components/messages/segments";
import { VERTICAL_IDS } from "@/lib/types";
import { CRISIS, JOB_SEEKER, MAY_BE_HURT, OPT_OUT, QUICK_QUESTIONS, TRICK, VENDOR, WRONG_NUMBER } from "@/lib/sim/understand/everyone";
import type { Facts, Say, Topic } from "@/lib/sim/understand/types";
import { TRADES } from "./index";

const FOR_EVERYONE = [...CRISIS, JOB_SEEKER, MAY_BE_HURT, OPT_OUT, ...QUICK_QUESTIONS, TRICK, VENDOR, WRONG_NUMBER];
const TOKENS = new Set(
  "agent business city expert expertFull first hours offer phone place when who whoFull".split(" "),
);
const NOTHING_KNOWN: Facts = new Map();

const both = (text: Say) => [text.en, text.es];

describe.each(VERTICAL_IDS)("%s rules", (id) => {
  const trade = TRADES[id];
  const { config } = INDUSTRIES[id];
  const topics: Topic[] = [...trade.topics, trade.unclear, trade.tooFar, ...FOR_EVERYONE];

  it("point at services and people this business has", () => {
    for (const { id: topic, service, person } of topics) {
      if (service) {
        const found = config.services.some((offered) => service.test(`${offered.id} ${offered.name}`));
        expect(found, `${topic}: service ${service}`).toBe(true);
      }
      if (person) {
        const found = config.team.some(({ role }) => person.test(role));
        expect(found, `${topic}: person ${person}`).toBe(true);
      }
    }
  });

  it("point at visits somebody on the team can do", () => {
    for (const [key, visit] of Object.entries(trade.visits)) {
      expect(config.team.some(({ role }) => visit.who.test(role)), key).toBe(true);
      expect(both(visit.offer).every((text) => /\{offer\}.*\{which\}$/.test(text)), key).toBe(true);
    }
    for (const { id: topic, outcome, visit } of topics) {
      if (outcome !== "booked") continue;
      const key = typeof visit === "function" ? visit(NOTHING_KNOWN) : visit;
      expect(Object.keys(trade.visits), topic).toContain(key);
    }
  });

  it("only ask questions that have an answer to play", () => {
    for (const { id: topic, asks = [] } of topics) {
      for (const key of asks) {
        expect(trade.details[key]?.ask, `${topic} asks ${key}`).toBeDefined();
        expect(trade.details[key]?.answer, `${topic} asks ${key}`).toBeDefined();
      }
    }
  });

  it("say something, in plain words, whenever nothing is booked", () => {
    for (const { id: topic, outcome, reply, reason, danger } of topics) {
      if (outcome === "booked") {
        expect(danger, topic).toBeUndefined();
        continue;
      }
      expect(reason, topic).toBeTruthy();
      expect(reply, topic).toBeDefined();
      if (!reply) continue;
      for (const text of both(reply)) {
        for (const [, token] of text.matchAll(/\{(\w+)\}/g)) expect(TOKENS, `${topic}: {${token}}`).toContain(token);
        expect(text, topic).not.toMatch(/[!\u2013\u2014\u2192]|\p{Extended_Pictographic}/u);
        // Written out it gets a little longer. Three segments is the most anybody reads.
        expect(smsLength(text).segments, `${topic}: ${text}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it("have a name for the request in the first text to a web lead", () => {
    for (const { id: topic, outcome, about } of topics) {
      if (outcome === "booked") expect(about, topic).toBeDefined();
    }
  });
});
