import { describe, expect, it } from "vitest";
import { historyOf } from "@/data/history";
import { ISSUES } from "@/data/issues";
import { buildProspects } from "@/data/prospects";
import { scenariosFor } from "@/data/scenarios";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import * as labels from "@/lib/labels";

/*
 * docs/DESIGN.md sets the house style. These rows get read out loud on a live call, so it is checked
 * at the source, on every string anybody wrote by hand.
 */

interface Line {
  where: string;
  text: string;
}

function linesIn(value: unknown, where: string): Line[] {
  if (typeof value === "string") return [{ where, text: value }];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => linesIn(child, `${where}.${key}`));
}

const lines: Line[] = [
  ...SHOPS.flatMap((shop) => [
    ...["2026-12-16", "2027-07-14"].flatMap((day) =>
      scenariosFor(shop, day).flatMap((scenario) => linesIn(scenario, `${shop.id}/${scenario.id}`)),
    ),
    ...linesIn(historyOf(shop.id), `${shop.id}/history`),
    ...linesIn(defaultSettings(shop), `${shop.id}/settings`),
  ]),
  ...linesIn(buildProspects("2026-12-16"), "prospects"),
  ...linesIn(ISSUES, "issues"),
  ...linesIn(SHOPS, "shops"),
  // The client chose the wording of the disclaimer, dash included.
  ...linesIn({ ...labels, SIMULATION_LABEL: "" }, "labels"),
];

const offending = (pattern: RegExp, list: readonly Line[] = lines) =>
  list.filter(({ text }) => pattern.test(text)).map(({ where, text }) => `${where}: ${text}`);

/** Callers write the way people do, so rules about polish are not for them. */
const isCaller = ({ where }: Line) =>
  /\.(reply|callerReply|demoReply|said|told\.\w+|yes)$/.test(where) ||
  /\.then\.\d*[13579]$/.test(where) ||
  /\.steps\.\d+\.text$/.test(where);

describe("everything written by hand", () => {
  it("was all found", () => {
    expect(lines.length).toBeGreaterThan(4000);
    expect(lines.filter(isCaller).length).toBeGreaterThan(400);
  });

  it.each<[rule: string, pattern: RegExp]>([
    ["dashes that stand in for a sentence", /[—–]/],
    ["middle dots and arrows", /[·→←]/],
    ["emoji", /\p{Extended_Pictographic}/u],
    ["placeholders", /lorem|ipsum|\bacme\b|\btodo\b|placeholder|coming soon/i],
    ["stray spaces", / {2}|^\s|\s$/],
    ["straight quotes", /["']/],
    ["whole phone numbers", /\d{3}[-. ]\d{4}/],
  ])("has no %s", (_, pattern) => {
    expect(offending(pattern)).toEqual([]);
  });

  it("does not shout, except where the trade does", () => {
    const known = /\b(HVAC|WSIB|STOP|RCMP)\b/g;
    const loud = lines
      .filter((line) => !isCaller(line))
      .filter(({ text }) => /\b\p{Lu}{4,}\b/u.test(text.replace(known, "")));
    expect(loud).toEqual([]);
  });

  it("never guesses whether somebody is a he or a she", () => {
    const pronoun = /\b(he|she|his|her|hers|him|himself|herself)\b/i;
    expect(
      offending(
        pronoun,
        lines.filter((line) => !isCaller(line)),
      ),
    ).toEqual([]);
  });

  it("never claims a text went to a real phone", () => {
    expect(offending(/really sent|was delivered|live (call|text)s?\b/i)).toEqual([]);
  });
});

it("says plainly that conversations are simulated", () => {
  expect(labels.SIMULATION_LABEL).toBe("Simulated conversations — demo.");
});
