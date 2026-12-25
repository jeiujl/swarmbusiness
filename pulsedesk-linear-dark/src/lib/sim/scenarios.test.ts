/** What plays when nobody types anything: the right cases in the right order, all year. */

import { describe, expect, it } from "vitest";
import { INDUSTRIES, buildWorkspace } from "@/lib/data";
import { VERTICAL_IDS } from "@/lib/types";
import { understand } from "./parse";
import { EXAMPLES, SCENARIOS, scenarioFor } from "./scenarios";

const KINDS = ["missed_call", "web_lead"] as const;
const MONTHS = Array.from({ length: 12 }, (_, month) => new Date(2027, month, 12, 11).getTime());
const EACH = VERTICAL_IDS.flatMap((id) => KINDS.map((kind) => ({ id, kind })));

describe.each(EACH)("$id, $kind", ({ id, kind }) => {
  const read = (text: string) => understand(text, id, INDUSTRIES[id].config.business.city);

  it("starts with a booking, then somebody for a person, then a no, in every month", () => {
    for (const month of MONTHS) {
      const outcomes = [0, 1, 2].map((turn) => read(scenarioFor(id, kind, turn, month).text).outcome);
      expect(outcomes, new Date(month).toDateString()).toEqual(["booked", "handoff", "declined"]);
    }
  });

  it("shows at least four different people before anything comes back", () => {
    for (const month of MONTHS) {
      const texts = Array.from({ length: 12 }, (_, turn) => scenarioFor(id, kind, turn, month).text);
      const isBackAt = texts.indexOf(texts[0], 1);
      expect(isBackAt).toBeGreaterThanOrEqual(4);
      expect(new Set(texts).size).toBe(isBackAt);
    }
  });

  it("names no town, so it still fits after the prospect's city is filled in", () => {
    for (const { text } of SCENARIOS[id][kind]) {
      expect(read(text).city, text).toBeUndefined();
    }
  });
});

describe.each(VERTICAL_IDS)("%s", (id) => {
  const read = (text: string) => understand(text, id, INDUSTRIES[id].config.business.city);

  it("offers one example to book, one for a person, one to turn down and one in Spanish", () => {
    const examples = EXAMPLES[id].map(read);
    expect(examples.map(({ outcome }) => outcome).slice(0, 3)).toEqual(["booked", "handoff", "declined"]);
    expect(examples.map(({ language }) => language)).toEqual(["en", "en", "en", "es"]);
  });

  it("has something new to say: none of these texts is already in the sample inbox", () => {
    const { events } = buildWorkspace(id, MONTHS[0]);
    const inbox = new Set(
      Object.values(events)
        .flat()
        .flatMap((event) => (event.kind === "message" ? [event.body] : [])),
    );
    const ours = [...KINDS.flatMap((kind) => SCENARIOS[id][kind].map(({ text }) => text)), ...EXAMPLES[id]];
    expect(ours.filter((text) => inbox.has(text))).toEqual([]);
    expect(new Set(ours).size).toBe(ours.length);
  });
});
