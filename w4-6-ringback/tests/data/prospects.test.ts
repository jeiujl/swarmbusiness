import { describe, expect, it } from "vitest";
import { buildProspects } from "@/data/prospects";
import { DEMO_CLOCK } from "@/lib/demo-day";
import { addDays, at, dayOf, daysBetween } from "@/lib/time";
import { TRADES } from "@/lib/types";

const DAY = "2026-12-25";
const prospects = buildProspects(DAY);
const testCalls = prospects.flatMap(({ id, testCalls: calls }) =>
  calls.map((call) => ({ ...call, id })),
);
const newest = prospects.map(({ testCalls: [latest] }) => latest?.result);

const NUMBERS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
];
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth"];

describe("the prospect list", () => {
  it("is thirty different shops across all five trades", () => {
    expect(prospects).toHaveLength(30);
    for (const pick of ["id", "name"] as const) {
      expect(new Set(prospects.map((shop) => shop[pick])).size, pick).toBe(30);
    }
    for (const trade of TRADES) {
      expect(prospects.filter((shop) => shop.trade === trade).length, trade).toBeGreaterThan(3);
    }
    expect(new Set(prospects.map(({ area }) => area)).size).toBeGreaterThan(12);
    expect(new Set(prospects.map(({ city }) => city))).toEqual(new Set(["Hamilton"]));
  });

  it("has ids that work in a link", () => {
    for (const { id } of prospects) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("only links to addresses that cannot belong to anybody", () => {
    const sites = prospects.flatMap(({ website }) => (website === null ? [] : [website]));
    for (const site of sites) expect(site).toMatch(/^[a-z0-9]+\.example$/);
    expect(new Set(sites).size).toBe(sites.length);
    // Some small shops have no site at all, and they cannot take bookings on it.
    expect(sites.length).toBeLessThan(30);
    for (const { website, onlineBooking, name } of prospects) {
      if (website === null) expect(onlineBooking, name).toBe(false);
    }
  });

  it("has ratings and review counts a listing could show", () => {
    for (const { rating, reviewCount, name } of prospects) {
      expect(rating, name).toBeGreaterThanOrEqual(3);
      expect(rating, name).toBeLessThanOrEqual(5);
      expect(Math.round(rating * 10) / 10, name).toBe(rating);
      expect(Number.isInteger(reviewCount) && reviewCount > 0, name).toBe(true);
    }
    expect(new Set(prospects.map(({ reviewCount }) => reviewCount)).size).toBe(30);
  });

  it("gives the pitch something to say", () => {
    const count = (result: string) => newest.filter((value) => value === result).length;
    expect([count("voicemail"), count("no_answer"), count("answered")]).toEqual([12, 11, 7]);
    // Advertising 24 hour service and not answering at night is the strongest opening line.
    const broken = prospects.filter(
      ({ claims247, testCalls: [latest] }) => claims247 && latest?.result !== "answered",
    );
    expect(broken.length).toBeGreaterThanOrEqual(5);
    expect(prospects.some(({ claims247 }) => !claims247)).toBe(true);
  });
});

describe("the test calls", () => {
  it("were made after 6 PM, newest first", () => {
    for (const { testCalls: calls, name } of prospects) {
      expect(calls.length, name).toBeGreaterThanOrEqual(1);
      const times = calls.map((call) => call.at);
      expect(times, name).toEqual(times.toSorted().toReversed());
      expect(new Set(times).size, name).toBe(times.length);
    }
    for (const call of testCalls) {
      expect(call.at.slice(11) >= "18:00:00", call.at).toBe(true);
      expect(call.at.slice(11) <= "22:00:00", call.at).toBe(true);
    }
  });

  it("are recent on any demo day, and never still to come", () => {
    for (let offset = 0; offset < 400; offset += 1) {
      const day = addDays("2026-12-01", offset);
      for (const { testCalls: calls, name } of buildProspects(day)) {
        for (const call of calls) {
          const age = daysBetween(dayOf(call.at), day);
          expect(age >= 0 && age <= 10, `${name} ${call.at} on ${day}`).toBe(true);
          expect(call.at < at(day, DEMO_CLOCK), `${name} ${call.at} on ${day}`).toBe(true);
        }
      }
    }
  });

  it("each have their own note, in plain sentences", () => {
    expect(new Set(testCalls.map(({ note }) => note)).size).toBe(testCalls.length);
    for (const { note } of testCalls) {
      expect(note.length, note).toBeGreaterThan(15);
      expect(note.length, note).toBeLessThanOrEqual(90);
      expect(note).toMatch(/^\p{Lu}.*\.$/u);
    }
  });

  it("count the rings the note says they counted", () => {
    let checked = 0;
    for (const { note, rings, id } of testCalls) {
      expect(rings, id).toBeGreaterThanOrEqual(1);
      expect(rings, id).toBeLessThanOrEqual(15);
      const [, word = ""] = /\b(\w+) rings?\b/i.exec(note) ?? [];
      const said = [NUMBERS, ORDINALS.map((_, i) => ORDINALS[i - 1])]
        .map((words) => words.indexOf(word.toLowerCase()))
        .find((index) => index > 0);
      if (said === undefined) continue;
      expect(rings, `${id}: ${note}`).toBe(said);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(8);
  });
});
