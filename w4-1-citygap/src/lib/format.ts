import type { Vacancy, ValueUnit } from "./types";

/** Number formatting. Every figure in the product goes through here so units stay consistent. */

const LOCALE = "en-CA";

const whole = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const twoDecimals = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const upToOneDecimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const upToTwoDecimals = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const upToFourDecimals = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 });

const MINUS = "\u2212";
const NBSP = "\u00a0";

function sign(value: number): string {
  return value < 0 ? MINUS : "";
}

/** 12410 → "12,410" */
export function integer(value: number): string {
  if (!Number.isFinite(value)) return "n/a";
  return sign(Math.round(value)) + whole.format(Math.abs(Math.round(value)));
}

/** 8_912_000 → "$8.9M", 412_300 → "$412K", 940 → "$940" */
export function money(value: number): string {
  if (!Number.isFinite(value)) return "n/a";
  const size = Math.abs(value);
  const prefix = `${sign(value)}$`;
  if (size >= 999_500_000) return `${prefix}${oneDecimal.format(size / 1e9)}B`;
  if (size >= 99_950_000) return `${prefix}${whole.format(size / 1e6)}M`;
  if (size >= 999_500) return `${prefix}${oneDecimal.format(size / 1e6)}M`;
  if (size >= 9_950) return `${prefix}${whole.format(size / 1e3)}K`;
  if (Math.round(size) === 0) return "$0";
  return `${prefix}${whole.format(size)}`;
}

/** 8_912_345 → "$8,912,345" */
export function moneyExact(value: number): string {
  if (!Number.isFinite(value)) return "n/a";
  const rounded = Math.round(value);
  return `${sign(rounded)}$${whole.format(Math.abs(rounded))}`;
}

/** 7.4M and 10.2M → "$7.4M to $10.2M" */
export function moneyRange(low: number, high: number): string {
  const a = money(low);
  const b = money(high);
  return a === b ? a : `${a} to ${b}`;
}

/** 58 → "$58.00" */
export function moneyPsf(value: number): string {
  if (!Number.isFinite(value)) return "n/a";
  return `${sign(value)}$${twoDecimals.format(Math.abs(value))}`;
}

/** The same inside a sentence: 58 → "$58", 46.99 → "$46.99" */
export function rate(value: number): string {
  return moneyPsf(value).replace(/\.00$/, "");
}

/** 0.364 → "36%" */
export function percent(value: number, digits: 0 | 1 | 2 = 0): string {
  if (!Number.isFinite(value)) return "n/a";
  const scaled = Math.abs(value * 100);
  const text = [whole, oneDecimal, twoDecimals][digits].format(scaled);
  const isZero = Number(text.replace(/,/g, "")) === 0;
  return `${isZero ? "" : sign(value)}${text}%`;
}

/** 0.064 → "+6%", −0.031 → "−3%" */
export function percentChange(value: number, digits: 0 | 1 = 0): string {
  const text = percent(value, digits);
  return value > 0 && !/^0(\.0)?%$/.test(text) ? `+${text}` : text;
}

/** +1.2M → "+$1.2M" */
export function moneyChange(value: number): string {
  const text = money(value);
  return value > 0 && text !== "$0" ? `+${text}` : text;
}

/** 9600 → "9,600 sq ft" */
export function sqft(value: number): string {
  return `${integer(value)}${NBSP}sq${NBSP}ft`;
}

/** "728 Scarborough Golf Club Rd, Unit 2" */
export function address(vacancy: Pick<Vacancy, "address" | "unit">): string {
  return vacancy.unit ? `${vacancy.address}, ${vacancy.unit}` : vacancy.address;
}

/** A width, such as the frontage of a unit. */
export function feet(value: number): string {
  return `${integer(value)}${NBSP}ft`;
}

/** 450 → "450 m", 1430 → "1.4 km" */
export function distance(meters: number): string {
  if (!Number.isFinite(meters)) return "n/a";
  if (meters < 975) return `${whole.format(Math.max(10, Math.round(meters / 10) * 10))}${NBSP}m`;
  return `${oneDecimal.format(meters / 1000)}${NBSP}km`;
}

/** A round length on a scale bar: 500 → "500 m", 2000 → "2 km" */
export function mapDistance(meters: number): string {
  if (!Number.isFinite(meters)) return "n/a";
  return meters < 1000
    ? `${whole.format(meters)}${NBSP}m`
    : `${Number((meters / 1000).toFixed(1))}${NBSP}km`;
}

/** 49 → "49 months", null → "Not reached" */
export function payback(months: number | null): string {
  if (months === null || !Number.isFinite(months)) return "Not reached";
  if (months > 120) return "Over 10 years";
  const rounded = Math.max(1, Math.round(months));
  return `${rounded}${NBSP}month${rounded === 1 ? "" : "s"}`;
}

/** For a column headed "months": 49 → "49", 240 → "120+", null → "Never" */
export function paybackMonths(months: number | null): string {
  if (months === null || !Number.isFinite(months)) return "Never";
  return months > 120 ? "120+" : integer(Math.max(1, months));
}

/** 0 to 100 → "72" */
export function score(value: number): string {
  return Number.isFinite(value) ? whole.format(Math.round(value)) : "n/a";
}

/** 412 → "412 days" */
export function days(value: number): string {
  const rounded = Math.round(value);
  return `${integer(rounded)}${NBSP}day${rounded === 1 ? "" : "s"}`;
}

/** 1 → "1st", 22 → "22nd" */
export function ordinal(value: number): string {
  const n = Math.abs(Math.round(value));
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${integer(value)}${suffix}`;
}

/** ("gym", 2) → "2 gyms" */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${integer(count)} ${count === 1 ? singular : pluralForm}`;
}

/** ["a", "b", "c"] → "a, b and c" */
export function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** [742.3, 14.2, 0.5] → [742, 14, 1]: whole numbers that still add up to the rounded total. */
export function wholeParts(parts: number[]): number[] {
  const rounded = parts.map(Math.floor);
  const total = Math.round(parts.reduce((sum, part) => sum + part, 0));
  const short = total - rounded.reduce((sum, part) => sum + part, 0);
  parts
    .map((part, i) => ({ i, rest: part - rounded[i] }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, short)
    .forEach(({ i }) => (rounded[i] += 1));
  return rounded;
}

/** A figure at the precision someone needs to redo the arithmetic, for "How this was calculated". */
export function quantity(value: number, unit: ValueUnit): string {
  if (!Number.isFinite(value)) return "n/a";
  switch (unit) {
    case "money":
      return moneyExact(value);
    case "price":
    case "money-psf":
      return moneyPsf(value);
    case "percent":
      return `${sign(value)}${upToTwoDecimals.format(Math.abs(value * 100))}%`;
    case "ratio":
      return `${sign(value)}${upToFourDecimals.format(Math.abs(value))}`;
    case "sqft":
      return sqft(value);
    case "meters":
      return `${integer(value)}${NBSP}m`;
    case "months":
      return `${upToOneDecimal.format(value)}${NBSP}months`;
    case "score":
      return oneDecimal.format(value);
    case "count":
      return Math.abs(value) < 100 && !Number.isInteger(value)
        ? `${sign(value)}${oneDecimal.format(Math.abs(value))}`
        : integer(value);
    case "text":
      return integer(value);
  }
}

/** An input or an answer in an explanation. Some are words, and some do not exist. */
export function explained({ value, unit }: { value: number | string | null; unit: ValueUnit }): string {
  if (value === null) return unit === "months" ? "Never" : "None";
  return typeof value === "number" ? quantity(value, unit) : value;
}

const dayInWords = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long" });

/** The local calendar day: "December 25, 2026" */
export function longDate(date: Date): string {
  return dayInWords.format(date);
}
