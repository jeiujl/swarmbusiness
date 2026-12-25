import { describe, expect, it } from "vitest";
import * as words from "./headline";

/* Numbers hold on to their units with a space that cannot break. Here it is like any other. */
const plain = (text: string) => text.replaceAll("\u00a0", " ");
const headline = (...args: Parameters<typeof words.headline>) => plain(words.headline(...args));
const hourLabel = (hour: number) => plain(words.hourLabel(hour));

const HOURS = { openHour: 8, closeHour: 17 };
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 0, day, hour, minute).getTime();
const lead = (createdAt: number, firstResponseMs: number | null = 3900) => ({
  kind: "lead" as const,
  createdAt,
  firstResponseMs,
});

describe("headline", () => {
  const now = at(14, 15);

  it("counts from opening time once the day has got going", () => {
    const leads = [at(14, 9), at(14, 11), at(14, 14)].map((t) => lead(t));
    expect(headline([...leads, lead(at(14, 7)), lead(at(13, 20))], HOURS, now)).toBe(
      "3 leads since 8 AM. Every one got an answer in under 4 seconds.",
    );
  });

  it("counts from last night's closing time early in the morning", () => {
    const leads = [at(13, 18), at(14, 2), at(14, 8)].map((t) => lead(t, 4100));
    for (const early of [at(14, 6), at(14, 9, 59)]) {
      expect(headline(leads, HOURS, early)).toBe(
        "3 leads since 5 PM yesterday. Every one got an answer in under 5 seconds.",
      );
    }
  });

  it("never says under a number that somebody reached", () => {
    expect(headline([lead(at(14, 9), 5000), lead(at(14, 9), 2000)], HOURS, now)).toContain(
      "Both got an answer in under 6 seconds",
    );
  });

  it("talks about one lead like one lead", () => {
    expect(headline([lead(at(14, 9), 3140)], HOURS, now)).toBe(
      "1 lead since 8 AM. It got an answer in 3.1 seconds.",
    );
  });

  it("owns up to the ones nobody has answered", () => {
    const leads = [lead(at(14, 9)), lead(at(14, 10)), lead(at(14, 11), null)];
    expect(headline(leads, HOURS, now)).toBe(
      "3 leads since 8 AM. 2 got an answer in under 4 seconds and 1 still has none.",
    );
    expect(headline([...leads, lead(at(14, 12), 41 * 60_000)], HOURS, now)).toBe(
      "4 leads since 8 AM. 2 got an answer in under 4 seconds, 1 had to wait longer and 1 still has none.",
    );
    expect(headline([lead(at(14, 9), null), lead(at(14, 9), null)], HOURS, now)).toBe(
      "2 leads since 8 AM. They have had no answer yet.",
    );
  });

  it("leaves out people who are not leads", () => {
    expect(headline([{ ...lead(at(14, 9)), kind: "other" }], HOURS, now)).toBe(
      "No new leads since 8 AM.",
    );
  });

  it("falls back on the last lead on a quiet day", () => {
    expect(headline([lead(at(12, 9), 9000), lead(at(13, 9), 3700)], HOURS, now)).toBe(
      "No new leads since 8 AM. The last one got an answer in 3.7 seconds.",
    );
    expect(headline([], HOURS, now)).toBe("No new leads since 8 AM.");
  });
});

describe("comparison", () => {
  it("sets then against now", () => {
    expect(words.comparison(207 * 60_000, 3300)).toBe(
      "Leads typically waited 3h\u00a027m for an answer. Now it takes 3.3\u00a0seconds.",
    );
  });

  it("says nothing when one side is missing", () => {
    expect(words.comparison(NaN, 3300)).toBeNull();
    expect(words.comparison(207 * 60_000, 0)).toBeNull();
  });
});

describe("hourLabel", () => {
  it("reads like a sign on a door", () => {
    expect([0, 8, 8.5, 12, 17, 24].map(hourLabel)).toEqual([
      "12 AM",
      "8 AM",
      "8:30 AM",
      "12 PM",
      "5 PM",
      "12 AM",
    ]);
  });
});
