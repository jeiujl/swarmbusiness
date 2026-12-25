/**
 * What a year with OrderDesk is worth, worked out in the open.
 *
 * Three parts, and no dollar is in two of them:
 *
 *   hours   Every request takes less of a person's time. Labour only: it never
 *           turns into sales anywhere below.
 *   first   Some requests now go to whoever answered first. Those that would be
 *           won at the usual rate are extra orders, at today's margin.
 *   margin  Some lines are sold under the floor today. Counted on the orders
 *           already won today, so an order won back is never in here as well.
 *
 * Percentages are whole numbers: 28 means 28%. Nothing here rounds except
 * rounded(), once, for display.
 */

export interface RoiInputs {
  /** Requests for a price on a working day: emails, PDFs, voicemails. */
  requestsPerDay: number;
  linesPerRequest: number;
  /** To find one item, check stock and price, and type it in. */
  minutesPerLine: number;
  /** A person's time on a whole request with OrderDesk. */
  minutesPerRequest: number;
  /** An hour of the person who quotes, wages and benefits together. */
  hourlyCost: number;
  /** Before tax and freight. */
  averageOrder: number;
  /** Percent of the selling price. */
  grossMargin: number;
  /** Percent of requests that become orders. */
  winRate: number;
  /** Percent of requests lost because someone else answered first. */
  lostToFaster: number;
  /** Percent of what is sold that goes out under the floor. */
  linesUnderFloor: number;
  /** What is given away on those lines, in points of the price they should have sold at. */
  pointsLost: number;
  workingDays: number;
  /** What OrderDesk costs a month. null until someone enters it. */
  monthlyPrice: number | null;
  /** Count half of the two parts that depend on what customers do. */
  cautious: boolean;
}

/** Inputs that are always a number. */
export type FieldId = Exclude<keyof RoiInputs, "monthlyPrice" | "cautious">;

export type PartId = "hours" | "first" | "margin";

export interface RoiResult {
  /** A year. */
  requests: number;
  hours: {
    /** Minutes a request. */
    byHand: number;
    saved: number;
    /** A year. */
    hours: number;
    value: number;
  };
  first: {
    /** Requests a year that go to a faster answer. */
    late: number;
    /** Of those, the ones that would be won as usual. */
    orders: number;
    sales: number;
    /** Before the cautious setting takes its half. */
    full: number;
    value: number;
  };
  margin: {
    /** Won today. */
    orders: number;
    sales: number;
    /** The part of those sales that goes out under the floor. */
    under: number;
    full: number;
    value: number;
  };
  total: number;
}

export function calculate(inputs: RoiInputs): RoiResult {
  const requests = inputs.requestsPerDay * inputs.workingDays;
  const softShare = inputs.cautious ? 0.5 : 1;

  const byHand = inputs.linesPerRequest * inputs.minutesPerLine;
  const saved = Math.max(0, byHand - inputs.minutesPerRequest);
  const hours = (requests * saved) / 60;
  const hoursValue = hours * inputs.hourlyCost;

  const winRate = inputs.winRate / 100;
  const late = requests * (inputs.lostToFaster / 100);
  const wonBack = late * winRate;
  const wonBackSales = wonBack * inputs.averageOrder;
  const firstFull = wonBackSales * (inputs.grossMargin / 100);

  const orders = requests * winRate;
  const sales = orders * inputs.averageOrder;
  const under = sales * (inputs.linesUnderFloor / 100);
  const marginFull = under * (inputs.pointsLost / 100);

  const first = firstFull * softShare;
  const margin = marginFull * softShare;
  return {
    requests,
    hours: { byHand, saved, hours, value: hoursValue },
    first: { late, orders: wonBack, sales: wonBackSales, full: firstFull, value: first },
    margin: { orders, sales, under, full: marginFull, value: margin },
    total: hoursValue + first + margin,
  };
}

export interface Rounded extends Record<PartId, number> {
  total: number;
  /** What the parts were rounded to. */
  step: number;
}

/**
 * The figures as they are shown. The parts are rounded and the total is what they
 * add up to, so a statement always foots.
 */
export function rounded(result: RoiResult): Rounded {
  const step = result.total >= 10_000 ? 100 : 10;
  const to = (value: number) => Math.round(value / step) * step;
  const [hours, first, margin] = [result.hours, result.first, result.margin].map((p) => to(p.value));
  return { hours, first, margin, total: hours + first + margin, step };
}

/* ------------------------------------------------------------------ */
/* What would have to be true                                          */
/* ------------------------------------------------------------------ */

export interface Payback {
  /** The price for a year. */
  yearly: number;
  /** What is left of the total after paying it. Negative when it does not pay. */
  net: number;
  /** Share of the total that has to come true to break even. Above 1, it does not pay. */
  needed: number;
  /** Working days into the year when the year's price is covered. */
  days: number;
  /** Minutes saved on each request that would cover it with nothing else counted. */
  minutes: number;
}

/** null until there is a price. */
export function payback(inputs: RoiInputs): Payback | null {
  if (!inputs.monthlyPrice) return null;
  const { total, requests } = calculate(inputs);
  const yearly = inputs.monthlyPrice * 12;
  const over = (a: number, b: number) => (b > 0 ? a / b : Infinity);
  return {
    yearly,
    net: total - yearly,
    needed: over(yearly, total),
    days: over(yearly, total) * inputs.workingDays,
    minutes: over(yearly, (requests * inputs.hourlyCost) / 60),
  };
}

/** Inputs a reader has to judge. Working days are a fact, so they are left out. */
export const JUDGED: FieldId[] = [
  "requestsPerDay",
  "linesPerRequest",
  "minutesPerLine",
  "minutesPerRequest",
  "hourlyCost",
  "averageOrder",
  "grossMargin",
  "winRate",
  "lostToFaster",
  "linesUnderFloor",
  "pointsLost",
];

export interface Swing {
  id: FieldId;
  from: number;
  to: number;
  /** The total with this input at from, and at to. */
  lower: number;
  higher: number;
}

/** Moves one input at a time by the same share, largest effect first. */
export function sensitivity(inputs: RoiInputs, share = 0.25): Swing[] {
  const totalWith = (id: FieldId, value: number) => calculate({ ...inputs, [id]: value }).total;
  return JUDGED.map((id) => {
    const from = inputs[id] * (1 - share);
    const to = inputs[id] * (1 + share);
    return { id, from, to, lower: totalWith(id, from), higher: totalWith(id, to) };
  }).sort((a, b) => Math.abs(b.higher - b.lower) - Math.abs(a.higher - a.lower));
}

/** For these, less is better. */
const LOWER_IS_BETTER = new Set<FieldId>(["minutesPerRequest"]);

/**
 * How bad one input can get, with everything else as entered, before the year no
 * longer pays for itself. null when it pays however bad that one is.
 */
export function breakEven(inputs: RoiInputs, id: FieldId): number | null {
  const yearly = (inputs.monthlyPrice ?? 0) * 12;
  const spare = (value: number) => calculate({ ...inputs, [id]: value }).total - yearly;
  // By hand time caps how slow a request can get before nothing is saved at all.
  const worst = LOWER_IS_BETTER.has(id) ? inputs.linesPerRequest * inputs.minutesPerLine : 0;
  if (yearly === 0 || spare(worst) >= 0 || spare(inputs[id]) < 0) return null;
  let [bad, good] = [worst, inputs[id]];
  for (let i = 0; i < 60; i++) {
    const middle = (bad + good) / 2;
    if (spare(middle) < 0) bad = middle;
    else good = middle;
  }
  return good;
}
