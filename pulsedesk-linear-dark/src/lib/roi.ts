import type { RoiInputs } from "@/lib/types";
import { clamp } from "@/lib/utils";

/*
 * What answering missed leads is worth, from the owner's own numbers.
 * Three rules keep it honest: it counts gross profit, never revenue; the plan is paid
 * at the start of each month while the profit comes in day by day; and where the money
 * arrives long after the work is won, or a month at a time, it is counted when it arrives.
 */

const YEAR = 12;
const DAYS_PER_MONTH = 365 / 12;

export interface RoiTerms {
  /** Paid once, before the first month. */
  setup?: number;
  /** Months between winning the work and being paid for it. */
  lagMonths?: number;
  /** Months a win is paid over, a bit each month, as with a contract. */
  spreadMonths?: number;
}

/** Where things stand at the end of a month. */
export interface RoiMonth {
  /** 1 is the first. */
  month: number;
  /** Gross profit so far. */
  grossProfit: number;
  /** Paid for the plan so far, setup included. */
  cost: number;
}

export interface RoiResult {
  /** Leads a month nobody answers in time. */
  missed: number;
  /** Of those, back in a conversation. */
  recovered: number;
  /** Of those, paying work. */
  wins: number;
  revenue: number;
  grossProfit: number;
  /** Gross profit minus the plan, each month. Can be negative. */
  net: number;
  /** Gross profit for every dollar of plan. Null when there is no plan to pay for. */
  multiple: number | null;
  /** Months until the profit has covered everything paid so far. Null when it never does. */
  paybackMonths: number | null;
  /** The same in days, rounded up. */
  paybackDays: number | null;
  /** Extra wins a month that pay for the plan. Null when a win earns nothing. */
  breakEvenWins: number | null;
  /** A year, or two when the first year is spent waiting to be paid. */
  months: RoiMonth[];
}

/** Anything typed that is not a sensible amount counts as nothing. */
const amount = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);
const share = (of: number, pct: number) => (of * clamp(amount(pct), 0, 100)) / 100;

/**
 * How many months' worth of profit is in, this long after the first win. Work paid over
 * a spread fills up slowly: a year of contracts has billed half of its worth.
 */
function moneyIn(months: number, spread: number): number {
  if (months <= 0) return 0;
  return months < spread ? months ** 2 / (2 * spread) : months - spread / 2;
}

/** The other way around: how long until that much is in. */
function timeFor(worth: number, spread: number): number {
  return worth < spread / 2 ? Math.sqrt(2 * spread * worth) : worth + spread / 2;
}

/**
 * The fee for month n is due before month n has earned anything, so profit has to
 * catch up with n payments by the end of it. Never, if a month earns less than it costs.
 */
function paybackTime(
  grossProfit: number,
  plan: number,
  { setup, lagMonths, spreadMonths }: Required<RoiTerms>,
): number | null {
  if (plan + setup === 0) return 0;
  if (grossProfit <= plan) return null;
  /* Past the lag and the spread it is a straight line. Before that, look month by month. */
  const late = (lagMonths + spreadMonths / 2) * grossProfit;
  const straight = Math.max(1, Math.ceil((late + setup) / (grossProfit - plan)));
  const early = Array.from({ length: Math.ceil(lagMonths + spreadMonths) }, (_, i) => i + 1).find(
    (n) => grossProfit * moneyIn(n - lagMonths, spreadMonths) >= setup + plan * n,
  );
  return lagMonths + timeFor((setup + plan * (early ?? straight)) / grossProfit, spreadMonths);
}

export function computeRoi(inputs: RoiInputs, terms: RoiTerms = {}): RoiResult {
  const { lagMonths = 0, spreadMonths = 0 } = terms;
  const plan = amount(inputs.planMonthly);
  const setup = amount(terms.setup ?? 0);
  const ticket = amount(inputs.avgTicket);

  const missed = share(amount(inputs.monthlyLeads), inputs.missedPct);
  const recovered = share(missed, inputs.recoveryPct);
  const wins = share(recovered, inputs.closePct);
  const revenue = wins * ticket;
  const grossProfit = share(revenue, inputs.marginPct);
  const profitPerWin = share(ticket, inputs.marginPct);
  const paybackMonths = paybackTime(grossProfit, plan, { setup, lagMonths, spreadMonths });

  return {
    missed,
    recovered,
    wins,
    revenue,
    grossProfit,
    net: grossProfit - plan,
    multiple: plan > 0 ? grossProfit / plan : null,
    paybackMonths,
    paybackDays: paybackMonths === null ? null : Math.ceil(paybackMonths * DAYS_PER_MONTH),
    breakEvenWins: profitPerWin > 0 ? plan / profitPerWin : null,
    months: Array.from({ length: lagMonths > 0 ? 2 * YEAR : YEAR }, (_, i) => ({
      month: i + 1,
      grossProfit: grossProfit * moneyIn(i + 1 - lagMonths, spreadMonths),
      cost: setup + plan * (i + 1),
    })),
  };
}

/** Gains go down and costs go up, so nothing is ever rounded in our favour. */
export type Rounding = "down" | "up";

/** Rates people say out loud, below two a month. Ties go to the first one. */
const SPOKEN_RATES: readonly { perMonth: number; count: number; months: number }[] = [
  ...[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2].map((months) => ({
    perMonth: 1 / months,
    count: 1,
    months,
  })),
  ...[4, 5, 7, 8, 9, 10, 11].map((count) => ({ perMonth: count / 12, count, months: 12 })),
  { perMonth: 1, count: 1, months: 1 },
  { perMonth: 4 / 3, count: 4, months: 3 },
  { perMonth: 3 / 2, count: 3, months: 2 },
  { perMonth: 5 / 3, count: 5, months: 3 },
  { perMonth: 2, count: 2, months: 1 },
];

const SMALL = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const inWords = (n: number) => SMALL[n] ?? n.toLocaleString("en-US");

/** Close enough to the next whole number to say so. */
const NEARLY = 0.85;
const EPSILON = 1e-9;

function every(months: number): string {
  if (months === 1) return "a month";
  if (months === 12) return "a year";
  return `every ${inWords(months)} months`;
}

/**
 * How often, the way a person would say it: "about six jobs a month",
 * "about one job every five months". Nobody has ever won 0.2 jobs.
 */
export function sayRate(
  perMonth: number,
  one: string,
  many: string,
  rounding: Rounding = "down",
): string {
  const rate = amount(perMonth);
  const noun = (count: number) => (count === 1 ? one : many);
  if (rate === 0) return `no ${many}`;

  if (rate < 2 - (1 - NEARLY)) {
    if (rounding === "down" && rate < 1 && rate >= NEARLY) return `just under one ${one} a month`;
    const found =
      rounding === "down"
        ? SPOKEN_RATES.filter((r) => r.perMonth <= rate + EPSILON).reduce<
            (typeof SPOKEN_RATES)[number] | null
          >((best, r) => (!best || r.perMonth > best.perMonth + EPSILON ? r : best), null)
        : SPOKEN_RATES.filter((r) => r.perMonth >= rate - EPSILON).reduce((best, r) =>
            r.perMonth < best.perMonth - EPSILON ? r : best,
          );
    if (!found) return `less than one ${one} a year`;
    return `about ${inWords(found.count)} ${noun(found.count)} ${every(found.months)}`;
  }

  const whole = Math.floor(rate + EPSILON);
  if (rounding === "up") return `about ${inWords(Math.ceil(rate - EPSILON))} ${many} a month`;
  if (whole < 20 && rate - whole >= NEARLY) return `just under ${inWords(whole + 1)} ${many} a month`;
  return `about ${inWords(whole)} ${noun(whole)} a month`;
}
