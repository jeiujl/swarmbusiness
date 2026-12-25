import { describe, expect, it } from "vitest";
import type { RoiInputs } from "@/lib/types";
import { computeRoi, sayRate } from "./roi";

const roofer: RoiInputs = {
  monthlyLeads: 320,
  missedPct: 27,
  recoveryPct: 15,
  closePct: 48,
  avgTicket: 3100,
  marginPct: 35,
  planMonthly: 497,
};

describe("computeRoi", () => {
  it("follows the arithmetic an owner can check line by line", () => {
    const roi = computeRoi(roofer);
    expect(roi.missed).toBeCloseTo(86.4, 9);
    expect(roi.recovered).toBeCloseTo(12.96, 9);
    expect(roi.wins).toBeCloseTo(6.2208, 9);
    expect(roi.revenue).toBeCloseTo(19284.48, 6);
    expect(roi.grossProfit).toBeCloseTo(6749.568, 6);
    expect(roi.net).toBeCloseTo(6252.568, 6);
    expect(roi.multiple).toBeCloseTo(13.5806, 4);
  });

  it("counts gross profit against the plan, not revenue", () => {
    const thin = computeRoi({ ...roofer, marginPct: 2 });
    expect(thin.revenue).toBeGreaterThan(thin.grossProfit);
    expect(thin.net).toBeLessThan(0);
    expect(thin.multiple).toBeLessThan(1);
  });

  it("says how many extra wins pay for the plan", () => {
    // $3,100 at 35% leaves $1,085 a job.
    expect(computeRoi(roofer).breakEvenWins).toBeCloseTo(497 / 1085, 9);
  });

  it.each(["monthlyLeads", "missedPct", "recoveryPct", "closePct", "avgTicket", "marginPct"] as const)(
    "survives %s at zero",
    (field) => {
      const roi = computeRoi({ ...roofer, [field]: 0 });
      expect(roi.grossProfit).toBe(0);
      expect(roi.net).toBe(-497);
      expect(roi.multiple).toBe(0);
      expect(roi.paybackDays).toBeNull();
      expect(roi.months.every((m) => Number.isFinite(m.cost))).toBe(true);
    },
  );

  it("has no break-even when a win earns nothing", () => {
    expect(computeRoi({ ...roofer, avgTicket: 0 }).breakEvenWins).toBeNull();
    expect(computeRoi({ ...roofer, marginPct: 0 }).breakEvenWins).toBeNull();
  });

  it("has no multiple and nothing to pay back when the plan is free", () => {
    const free = computeRoi({ ...roofer, planMonthly: 0 });
    expect(free.multiple).toBeNull();
    expect(free.paybackDays).toBe(0);
    expect(free.breakEvenWins).toBe(0);
  });

  it("treats negative, missing and impossible input as nothing", () => {
    const odd = computeRoi({
      ...roofer,
      monthlyLeads: -50,
      avgTicket: Number.NaN,
      planMonthly: Number.POSITIVE_INFINITY,
    });
    expect(odd.missed).toBe(0);
    expect(odd.net).toBe(0);
  });

  it("never lets a share go over the whole", () => {
    expect(computeRoi({ ...roofer, missedPct: 250 }).missed).toBe(320);
  });

  it("stays finite with huge numbers", () => {
    const roi = computeRoi({ ...roofer, monthlyLeads: 1e6, avgTicket: 1e8, planMonthly: 1 });
    expect(Number.isFinite(roi.months[11].grossProfit)).toBe(true);
    expect(roi.paybackDays).toBe(1);
  });
});

describe("payback", () => {
  /** Every lead becomes work at full margin, so gross profit is whatever we ask for. */
  const earning = (
    grossProfit: number,
    planMonthly: number,
    setup = 0,
    lagMonths = 0,
    spreadMonths = 0,
  ) =>
    computeRoi(
      {
        monthlyLeads: 1,
        missedPct: 100,
        recoveryPct: 100,
        closePct: 100,
        avgTicket: grossProfit,
        marginPct: 100,
        planMonthly,
      },
      { setup, lagMonths, spreadMonths },
    );

  it("covers the first month's fee out of the first month's profit", () => {
    // Half the month pays for it: 15.2 days, rounded up.
    expect(earning(1000, 500).paybackDays).toBe(16);
  });

  it("counts the setup fee", () => {
    expect(earning(1000, 500).paybackDays).toBeLessThan(earning(1000, 500, 400).paybackDays ?? 0);
  });

  it("counts every fee that falls due while setup is still being paid off", () => {
    // $500 a month to spare, $1,200 setup: covered during month three, after three payments.
    // (1200 + 3 x 500) / 1000 = 2.7 months.
    expect(earning(1000, 500, 1200).paybackDays).toBe(Math.ceil(2.7 * (365 / 12)));
  });

  it("agrees with the month-by-month table", () => {
    for (const [profit, plan, setup, lag, spread] of [
      [1000, 500, 1200],
      [700, 497, 500],
      [5000, 897, 0],
      [498, 497, 5],
      [10_000, 1497, 1500, 14],
      [1330, 297, 300, 0, 12],
      [1330, 397, 500, 0, 12],
      [9000, 297, 0, 0, 12],
      [4000, 297, 300, 2, 6],
    ]) {
      const roi = earning(profit, plan, setup, lag, spread);
      const caughtUp = roi.months.find((m) => m.grossProfit >= m.cost);
      // Days are rounded up, so the last full day before payback is in the same month.
      const lastFullDay = (roi.paybackDays ?? 0) - 1;
      expect(Math.ceil(lastFullDay / (365 / 12))).toBe(caughtUp?.month);
    }
  });

  it("keeps paying while a case waits to settle", () => {
    // Nothing for 14 months. By then 17 fees of $1,497 and $1,500 setup are due: 2.69 months more.
    const roi = earning(10_000, 1497, 1500, 14);
    expect(roi.paybackMonths).toBeCloseTo(14 + (1500 + 1497 * 17) / 10_000, 9);
    expect(roi.months).toHaveLength(24);
    expect(roi.months[13].grossProfit).toBe(0);
    expect(roi.months[14].grossProfit).toBe(10_000);
  });

  it("fills up slowly where a win is billed a month at a time", () => {
    const { months, paybackMonths } = earning(1200, 100, 0, 0, 12);
    // A twelfth of the first month's wins, half of them in: 1200 x 1/24.
    expect(months[0].grossProfit).toBeCloseTo(50, 9);
    expect(months[11].grossProfit).toBeCloseTo(6 * 1200, 9);
    // $50 for every month squared, against $100 a month: even at the end of month two.
    expect(paybackMonths).toBeCloseTo(2, 9);
  });

  it("finds a payback that lies past the year it takes to fill up", () => {
    const roi = earning(1000, 700, 0, 0, 12);
    // From month 12 on: 1000 x (n - 6) against 700 x n, so 20 payments.
    expect(roi.paybackMonths).toBeCloseTo((700 * 20) / 1000 + 6, 9);
  });

  it("never pays back when a month earns no more than it costs", () => {
    expect(earning(500, 500).paybackDays).toBeNull();
    expect(earning(499, 500).paybackDays).toBeNull();
    expect(earning(499, 500, 0, 0, 12).paybackDays).toBeNull();
  });
});

describe("the twelve months", () => {
  it("add up by month, setup paid once", () => {
    const { months } = computeRoi(roofer, { setup: 500 });
    expect(months).toHaveLength(12);
    expect(months[0].cost).toBe(997);
    expect(months[11].cost).toBe(500 + 12 * 497);
    expect(months[11].grossProfit).toBeCloseTo(12 * 6749.568, 4);
  });
});

describe("sayRate", () => {
  const jobs = (rate: number, rounding?: "down" | "up") => sayRate(rate, "job", "jobs", rounding);

  it.each([
    [0, "no jobs"],
    [0.05, "less than one job a year"],
    [0.2, "about one job every five months"],
    [0.42, "about five jobs a year"],
    [0.5, "about one job every two months"],
    [0.7, "about eight jobs a year"],
    [0.9, "just under one job a month"],
    [1, "about one job a month"],
    [1.2, "about one job a month"],
    [1.5, "about three jobs every two months"],
    [1.95, "just under two jobs a month"],
    [2.2, "about two jobs a month"],
    [5.97, "just under six jobs a month"],
    [6.22, "about six jobs a month"],
    [43.9, "about 43 jobs a month"],
    [1234.5, "about 1,234 jobs a month"],
  ])("says %d a month as %s", (rate, words) => {
    expect(jobs(rate)).toBe(words);
  });

  it("rounds what the owner needs up, never down", () => {
    expect(jobs(0.458, "up")).toBe("about one job every two months");
    expect(jobs(0.02, "up")).toBe("about one job a year");
    expect(jobs(1.01, "up")).toBe("about four jobs every three months");
    expect(jobs(2.1, "up")).toBe("about three jobs a month");
    expect(jobs(1.95, "up")).toBe("about two jobs a month");
  });

  it("never claims more than the rate it was given", () => {
    const spoken = /about (\w+) jobs? (?:a (month|year)|every (\w+) months)/;
    const digits = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const value = (word: string) => (digits.includes(word) ? digits.indexOf(word) : Number(word));
    for (let rate = 0.084; rate < 12; rate += 0.013) {
      const match = spoken.exec(jobs(rate));
      if (!match) continue;
      const months = match[2] === "month" ? 1 : match[2] === "year" ? 12 : value(match[3]);
      expect(value(match[1]) / months).toBeLessThanOrEqual(rate + 1e-6);
    }
  });
});
