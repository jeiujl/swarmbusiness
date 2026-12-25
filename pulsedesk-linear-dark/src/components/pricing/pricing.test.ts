import { describe, expect, it } from "vitest";
import { VERTICAL_LIST, VERTICALS } from "@/lib/data";
import { EMPTY_PROSPECT } from "@/lib/store/formats";
import type { VerticalId } from "@/lib/types";
import { coverLine, coverOf, sayMonths } from "./cover";
import { offerText } from "./offer";
import { everythingIn, limitOf, offeredIn, recommendedIn, sheetRows } from "./plans";

const NUMBER_WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");

/** What the recommended plan costs against one average win, on the numbers we ship. */
function offer(id: VerticalId) {
  const { pricing, roiDefaults, lexicon, scripts } = VERTICALS[id];
  const plan = recommendedIn(pricing.plans);
  const cover = coverOf(plan.monthly, roiDefaults);
  const [spoken] = scripts.pitch.find((beat) => beat.key === "ask")!.say;
  return { plan, plans: pricing.plans, terms: pricing.terms, cover, lexicon, spoken };
}

describe("how long one win pays for a plan", () => {
  it("is said the way a person would, and rounded against us", () => {
    const said = [
      [0, "nothing"],
      [0.02, "less than a day"],
      [0.034, "one day"],
      [0.657, "19 days"],
      [0.999, "30 days"],
      [1, "a month"],
      [1.49, "a month"],
      [1.99, "a month and a half"],
      [2.18, "two months"],
      [3.65, "three and a half months"],
      [10.67, "ten and a half months"],
      [12.99, "twelve and a half months"],
      [21.6, "21 months"],
    ] as const;
    for (const [months, words] of said) expect(sayMonths(months), String(months)).toBe(words);
  });

  it.each([
    ["roofing", "One average job pays for two months of the Front desk plan."],
    ["medspa", "Two new patients a month pay for the Front desk plan."],
    [
      "injury-law",
      "One average case pays for five and a half months of the Full intake plan, once it settles.",
    ],
    ["auto-body", "One average repair pays for four months of the Front desk plan."],
    ["cleaning", "One average contract pays for ten and a half months of the Front office plan."],
  ] as const)("comes to a figure an owner in %s would believe", (id, line) => {
    const { cover, lexicon, plan } = offer(id);
    expect(coverLine(cover, id, lexicon, plan.name)).toBe(line);
  });

  it("does not promise anything when a job leaves nothing", () => {
    const { lexicon } = VERTICALS.roofing;
    for (const numbers of [
      { avgTicket: 0, marginPct: 35 },
      { avgTicket: 3100, marginPct: 0 },
    ]) {
      const cover = coverOf(497, numbers);
      expect(cover).toEqual({ profit: 0, months: 0, winsAMonth: null });
      expect(coverLine(cover, "roofing", lexicon)).toBe(
        "On these numbers one average job leaves nothing to pay for it with.",
      );
    }
  });

  it("asks for one more win rather than one too few", () => {
    const wins = (monthly: number, avgTicket: number) =>
      coverOf(monthly, { avgTicket, marginPct: 100 }).winsAMonth;
    expect([wins(500, 500), wins(501, 500), wins(1000, 500), wins(1001, 500)]).toEqual([1, 2, 2, 3]);
  });
});

describe.each(VERTICAL_LIST.map(({ id }) => id))("%s plans", (id) => {
  const { pricing, roiDefaults } = VERTICALS[id];
  const { plans } = pricing;

  it("are three, and each costs more and does more than the one before", () => {
    expect(plans).toHaveLength(3);
    const most = plans.map((plan) => Number(limitOf(plan)!.most.replace(",", "")));
    for (const [i, plan] of plans.entries()) {
      expect(limitOf(plan)!.of).toBe(limitOf(plans[0])!.of);
      expect(plan.features.filter((line) => line.startsWith("Up to "))).toHaveLength(1);
      if (i === 0) continue;
      expect(plan.features[0]).toBe(`Everything in ${plans[i - 1].name}`);
      expect(plan.monthly).toBeGreaterThan(plans[i - 1].monthly);
      expect(most[i]).toBeGreaterThan(most[i - 1]);
    }
  });

  it("fit the leads this business gets, and the ROI page starts from the same one", () => {
    expect(plans.filter((plan) => plan.recommended)).toHaveLength(1);
    const plan = recommendedIn(plans);
    expect(plan.monthly).toBe(roiDefaults.planMonthly);
    expect(Number(limitOf(plan)!.most.replace(",", ""))).toBeGreaterThan(roiDefaults.monthlyLeads);
  });

  it("put every line on the sheet once", () => {
    const rows = sheetRows(plans);
    const lines = rows.map((row) => row.does);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.some((line) => /^(Everything in|Up to) /.test(line))).toBe(false);
    for (const [i, plan] of plans.entries()) {
      const whole = everythingIn(plan, plans);
      expect(whole.slice(0, -1)).toEqual(rows.filter((row) => row.from <= i).map((row) => row.does));
      expect(whole.at(-1)).toMatch(/^Up to /);
    }
  });

  it("cost what the caller says they cost", () => {
    const { plan, cover, spoken } = offer(id);
    expect(spoken).toContain(`${plan.monthly} a month`);
    const claim = /\b(?:covers|and) (\w+) (?:of them|months|new patients)/.exec(spoken)?.[1];
    if (id === "injury-law") return expect(claim).toBeUndefined();
    const words = cover.months < 1 ? cover.winsAMonth! : Math.floor(cover.months);
    expect(claim).toBe(NUMBER_WORDS[words]);
  });
});

describe("the offer on the table", () => {
  const { plans } = VERTICALS.roofing.pricing;

  it("is the plan picked on the ROI page, or the recommended one", () => {
    expect(offeredIn(plans, 297).id).toBe("answer");
    expect(offeredIn(plans, 497).id).toBe("front-desk");
    expect(offeredIn(plans, 450).id).toBe("front-desk");
  });

  it("goes out in writing with their name on it, and stands on its own", () => {
    const { plan, terms, cover, lexicon } = offer("roofing");
    const text = offerText({
      plan,
      plans,
      terms,
      coverage: coverLine(cover, "roofing", lexicon, plan.name),
      prospect: {
        business: "Summit Ridge Roofing",
        contact: "Dana Whitfield",
        city: "Tulsa, OK",
        callerName: "Sam Reyes",
        callerCompany: "PulseDesk",
      },
    });
    expect(text).toMatch(/^Hi Dana, here's the plan for Summit Ridge Roofing\.\n/);
    expect(text).toContain("Front desk: $497 a month. $500 once to set it up.");
    expect(text).toContain("- Texts back every missed call and web form\n");
    expect(text).not.toContain("Everything in");
    expect(text).toContain("One average job pays for two months of the Front desk plan. That's an estimate");
    expect(text).toMatch(/Sam Reyes\nPulseDesk$/);
  });

  it("reads fine before anybody has typed a name", () => {
    const { plan, terms } = offer("medspa");
    const { plans: medspa } = VERTICALS.medspa.pricing;
    const text = offerText({ plan, plans: medspa, terms, coverage: "", prospect: EMPTY_PROSPECT });
    expect(text).toMatch(/^Here's the plan we talked about\.\n/);
    expect(text.endsWith(terms)).toBe(true);
    expect(text).not.toMatch(/undefined|\[|\{|\n{3}/);
  });
});
