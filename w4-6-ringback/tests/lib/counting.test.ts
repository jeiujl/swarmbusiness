import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { COUNTING_RULES, describeHours, hoursSentence } from "@/lib/counting";
import type { DayHours, OpeningTimes, WeekHours } from "@/lib/types";

const shut: DayHours = { open: false, from: "09:00", to: "17:00" };
const day = (from: string, to: string): DayHours => ({ open: true, from, to }) as DayHours;
/** Sunday first, the way settings keep them. */
const week = (...days: DayHours[]): OpeningTimes => ({
  hours: days as unknown as WeekHours,
  holidays: null,
});

describe("describeHours", () => {
  it("says the shipped hours the way they are on the door", () => {
    expect(SHOPS.map((shop) => describeHours(defaultSettings(shop)))).toEqual([
      "Monday to Friday 8:00 AM to 6:00 PM, closed on public holidays",
      "Monday to Friday 7:30 AM to 5:30 PM, Saturday 9:00 AM to 2:00 PM, closed on public holidays",
      expect.stringMatching(/^Monday to Friday .+ to .+ PM, closed on public holidays$/) as string,
    ]);
  });

  it("joins neighbours with the same hours and nothing else", () => {
    const long = day("08:00", "18:00");
    const short = day("10:00", "14:00");
    expect(describeHours(week(shut, long, long, short, long, shut, shut))).toBe(
      "Monday and Tuesday 8:00 AM to 6:00 PM, Wednesday 10:00 AM to 2:00 PM, Thursday 8:00 AM to 6:00 PM",
    );
    expect(describeHours(week(long, long, long, long, long, long, long))).toBe(
      "every day 8:00 AM to 6:00 PM",
    );
  });

  it("knows a shop that never opens, also one whose day ends before it starts", () => {
    const backwards = day("18:00", "08:00");
    for (const closed of [shut, backwards]) {
      const all = week(closed, closed, closed, closed, closed, closed, closed);
      expect(describeHours(all)).toBe("closed all week");
      expect(hoursSentence(all)).toBe("Closed all week.");
    }
    const once = week(shut, day("08:00", "12:00"), shut, shut, shut, shut, shut);
    expect(hoursSentence(once)).toBe("Open Monday 8:00 AM to 12:00 PM.");
  });
});

describe("COUNTING_RULES", () => {
  it("explains every word the headline uses, in whole sentences", () => {
    expect(COUNTING_RULES.map((rule) => rule.term)).toEqual([
      "Missed call",
      "After hours",
      "Conversation",
      "Booked job",
      "Recovered revenue",
      "Open quote",
    ]);
    for (const { rule } of COUNTING_RULES) expect(rule).toMatch(/^[A-Z].+\.$/);
  });
});
