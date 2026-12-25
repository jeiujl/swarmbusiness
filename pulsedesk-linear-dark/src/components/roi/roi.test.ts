import { describe, expect, it } from "vitest";
import { VERTICAL_LIST } from "@/lib/data";
import { computeRoi } from "@/lib/roi";
import type { RoiInputs } from "@/lib/types";
import { moneyTicks, tickLabel } from "./payback-geometry";
import {
  PRESETS,
  matchingPreset,
  niceCeil,
  parseAmount,
  presetRates,
  sliderRange,
} from "./roi-fields";
import {
  TRADE_WORDS,
  answerSentence,
  breakEvenText,
  gain,
  paybackText,
  recapText,
  tapeCount,
} from "./roi-words";

const inputs: RoiInputs = {
  monthlyLeads: 320,
  missedPct: 27,
  recoveryPct: 15,
  closePct: 48,
  avgTicket: 3100,
  marginPct: 35,
  planMonthly: 497,
};
const jobs = { win: "job", winPlural: "jobs" };

describe("typed numbers", () => {
  it.each([
    ["3,100", 3100],
    ["$3,100", 3100],
    ["$3.1k", 3100],
    ["1.5M", 1_500_000],
    [" 27 ", 27],
    ["99999999999", 10_000_000],
    ["12.60", 13],
  ])("reads %s as money", (text, value) => {
    expect(parseAmount("avgTicket", text)).toBe(value);
  });

  it("keeps one decimal of a percentage and stops at 100", () => {
    expect(parseAmount("missedPct", "27.45%")).toBe(27.5);
    expect(parseAmount("missedPct", ".5")).toBe(0.5);
    expect(parseAmount("missedPct", "140")).toBe(100);
  });

  it.each(["", "abc", "-5", "12 34", "1e9", "$", "3.1.2"])("does not guess at %j", (text) => {
    expect(parseAmount("avgTicket", text)).toBeNull();
  });
});

describe("sliders", () => {
  it("rounds a scale up to a number somebody would choose", () => {
    expect([960, 1000, 1001, 7, 0.3, 0].map(niceCeil)).toEqual([1000, 1000, 1200, 8, 0.3, 1]);
  });

  it("suits the size of the business", () => {
    expect(sliderRange("monthlyLeads", 24, 24)).toEqual({ min: 0, max: 80, step: 1 });
    expect(sliderRange("monthlyLeads", 320, 320)).toEqual({ min: 0, max: 1000, step: 10 });
  });

  it("stretches to what was typed, and stays there while the thumb moves inside it", () => {
    const { max } = sliderRange("avgTicket", 3100, 47_000);
    expect(max).toBeGreaterThanOrEqual(47_000);
    expect(sliderRange("avgTicket", 3100, max).max).toBe(max);
  });

  it("moves small percentages in halves and never passes 100", () => {
    expect(sliderRange("recoveryPct", 5, 5)).toEqual({ min: 0, max: 20, step: 0.5 });
    expect(sliderRange("closePct", 62, 62).max).toBe(100);
  });
});

describe.each(VERTICAL_LIST.map((vertical) => [vertical.id, vertical] as const))(
  "starting numbers for %s",
  (id, { roiDefaults, lexicon, pricing }) => {
    const roiOf = (rates: Partial<RoiInputs>) => {
      const all = { ...roiDefaults, ...rates };
      const setup = pricing.plans.find((plan) => plan.monthly === all.planMonthly)?.setup;
      return computeRoi(all, { setup, ...TRADE_WORDS[id].pace });
    };

    it("go from cautious to strong", () => {
      const nets = PRESETS.map(({ value }) => roiOf(presetRates(value, roiDefaults)).net);
      expect(nets).toEqual([...nets].sort((a, b) => a - b));
      expect(new Set(nets).size).toBe(3);
    });

    it("start on the typical case, and leave it when a rate is changed", () => {
      expect(matchingPreset(roiDefaults, roiDefaults)).toBe("typical");
      expect(matchingPreset({ ...roiDefaults, closePct: 3 }, roiDefaults)).toBe("");
    });

    it("make a sentence without a hole in it", () => {
      const sentence = answerSentence(roiOf({}), { id, words: lexicon });
      expect(sentence).toMatch(/^[A-Z].*\.$/);
      expect(sentence).not.toMatch(/undefined|NaN|null|\{/);
    });
  },
);

describe("a cleaning company's first year", () => {
  it("bills about half, as its accounts start one at a time", () => {
    const { roiDefaults } = VERTICAL_LIST.find(({ id }) => id === "cleaning")!;
    const { months, grossProfit, paybackDays } = computeRoi(roiDefaults, {
      setup: 300,
      ...TRADE_WORDS.cleaning.pace,
    });
    // Our research puts it near $8,500, on some five extra wins a year.
    expect(months[11].grossProfit).toBeCloseTo(6 * grossProfit, 6);
    expect(months[11].grossProfit).toBeGreaterThan(7000);
    expect(months[11].grossProfit).toBeLessThan(8500);
    expect(paybackText(paybackDays!)).toBe("7 months");
  });
});

describe("words", () => {
  const trade = { id: "roofing", words: jobs } as const;
  const recap = (patch: Partial<RoiInputs>, contact = "") => {
    const all = { ...inputs, ...patch };
    return recapText({
      inputs: all,
      roi: computeRoi(all, { setup: 500 }),
      setup: 500,
      trade,
      prospect: { contact, callerName: "" },
    });
  };

  it("never rounds a gain up or a loss down", () => {
    expect(gain(6749.99)).toBe("$6,749");
    expect(gain(-210.2)).toBe("-$211");
    expect(gain(12_459_999)).toBe("$12.45 million");
    expect(tapeCount(86.499)).toBe("86.49");
  });

  it("does not make a monthly average sound like the price of one job", () => {
    const slow = computeRoi({ ...inputs, monthlyLeads: 12, avgTicket: 900 });
    expect(answerSentence(slow, trade)).toBe(
      "About one more job every five months. That averages $73 a month in gross profit. It does not cover the plan.",
    );
  });

  it("says what the plan has to bring in", () => {
    expect(breakEvenText(computeRoi(inputs), trade)).toBe("one job every two months");
    expect(breakEvenText(computeRoi({ ...inputs, avgTicket: 0 }), trade)).toBeNull();
  });

  it("writes a recap a person could have typed", () => {
    expect(recap({}, "Clay Harmon")).toBe(
      "Hi Clay, here's the math we did. You get about 320 leads a month and miss 27% of them. If we win back 15% of those and you close 48%, that's about six more jobs a month, roughly $6,700 a month in gross profit. The plan is $497 a month, plus $500 once to set up. It's an estimate from your numbers, not a promise, so change anything that looks off.",
    );
  });

  it("does not sell when the numbers say no", () => {
    expect(recap({ monthlyLeads: 12, avgTicket: 900 })).toContain(
      "it doesn't cover the plan, which is $497 a month, plus $500 once to set up. You'd need five jobs every three months for that.",
    );
  });
});

describe("chart scale", () => {
  it("uses a handful of round numbers that reach past the data", () => {
    for (const max of [1, 37, 497, 6464, 80_994, 1.3e9]) {
      const ticks = moneyTicks(max);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.length).toBeGreaterThanOrEqual(4);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
    expect(moneyTicks(80_994)).toEqual([0, 25_000, 50_000, 75_000, 100_000]);
  });

  it("labels them briefly", () => {
    expect([0, 8000, 25_000, 1_500_000, 5e12].map(tickLabel)).toEqual([
      "$0",
      "$8,000",
      "$25K",
      "$1.5M",
      "$5T",
    ]);
  });
});
