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

/** 0.364 → "36%" */
export function percent(value: number, digits: 0 | 1 = 0): string {
  if (!Number.isFinite(value)) return "n/a";
  const scaled = Math.abs(value * 100);
  const text = digits === 1 ? oneDecimal.format(scaled) : whole.format(scaled);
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

/** 450 → "450 m", 1430 → "1.4 km" */
export function distance(meters: number): string {
  if (!Number.isFinite(meters)) return "n/a";
  if (meters < 975) return `${whole.format(Math.max(10, Math.round(meters / 10) * 10))}${NBSP}m`;
  return `${oneDecimal.format(meters / 1000)}${NBSP}km`;
}

/** 49 → "49 months", null → "Not reached" */
export function payback(months: number | null): string {
  if (months === null || !Number.isFinite(months)) return "Not reached";
  if (months > 120) return "Over 10 years";
  const rounded = Math.max(1, Math.round(months));
  return `${rounded}${NBSP}month${rounded === 1 ? "" : "s"}`;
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
