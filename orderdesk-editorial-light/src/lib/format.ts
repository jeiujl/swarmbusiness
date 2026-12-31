/**
 * All number and date formatting goes through here, with the locale pinned, so
 * the server and the browser always agree and columns always line up.
 */

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdFine = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const upToTwo = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const oneDecimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** $1,284.50 */
export const money = (value: number) => usd.format(value);
/** What one of something costs: $18.40, and $1.565 or $0.0745 where the fractions of a cent count */
export const unitMoney = (value: number) => usdFine.format(value);
/** The same without the sign, as on an order form: 18.40, 1.565 */
export const unitAmount = (value: number) => usdFine.format(value).replace("$", "");
/** The same for a file: 1565.125, with as many decimals as asked for and up to four where they count */
export const unitPlain = (value: number, least = 2) =>
  value.toFixed(Math.max(least, unitAmount(value).split(".")[1].length));
/** $1,285 */
export const moneyWhole = (value: number) => usdWhole.format(value);
/** $84.2K */
export const moneyCompact = (value: number) => usdCompact.format(value);
/** 1,284 */
export const count = (value: number) => whole.format(value);
/** How many of an item: 1,284, and 12.5 of what can be cut */
export const quantity = (value: number) => upToTwo.format(value);
/** 12.4 */
export const decimal = (value: number) => oneDecimal.format(value);
/** 27.4% from 0.274 */
export const percent = (fraction: number) =>
  Number.isFinite(fraction) ? `${oneDecimal.format(fraction * 100)}%` : "n/a";
/** 27% from 0.274 */
export const percentWhole = (fraction: number) =>
  Number.isFinite(fraction) ? `${whole.format(fraction * 100)}%` : "n/a";

/** "1 line", "8 lines" */
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${whole.format(n)} ${n === 1 ? one : many}`;

/** "both", "all 8", and with a word for them "both lines", "all 8 lines" */
export const allOf = (n: number, many?: string) => `${n === 2 ? "both" : `all ${upToTwo.format(n)}`}${many ? ` ${many}` : ""}`;

const dayMonth = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const weekdayDayMonth = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const dayMonthYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const fullDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

const asDate = (value: Date | string) => {
  if (value instanceof Date) return value;
  // A bare yyyy-mm-dd is a calendar day, not midnight UTC.
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return day ? new Date(+day[1], +day[2] - 1, +day[3]) : new Date(value);
};

/** Jan 12 */
export const shortDate = (value: Date | string) => dayMonth.format(asDate(value));
/** Tue, Jan 12 */
export const weekdayDate = (value: Date | string) => weekdayDayMonth.format(asDate(value));
/** January 12, 2027 */
export const longDate = (value: Date | string) => fullDate.format(asDate(value));
/** 7:42 AM */
export const clockTime = (value: Date | string) => clock.format(asDate(value));

/** yyyy-mm-dd in local time. */
export function isoDay(value: Date): string {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Whole calendar days from one moment to another, ignoring the time of day. */
export function daysBetween(from: Date | string, to: Date | string): number {
  const a = asDate(from);
  const b = asDate(to);
  const midnight = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  return Math.round((midnight(b) - midnight(a)) / 86_400_000);
}

/** Without a year a day is taken for the nearest one of its name. Past half a year away it has to say which. */
const needsYear = (value: Date | string, now: Date): boolean => Math.abs(daysBetween(value, now)) > 182;

/** "Tue, Jan 12", and "Mar 3, 2025" for a day that is not near. */
export const dayLabel = (value: Date | string, now: Date): string =>
  needsYear(value, now) ? dayMonthYear.format(asDate(value)) : weekdayDate(value);

/** "Jan 12", and "Mar 3, 2025" for a day that is not near. */
export const dateLabel = (value: Date | string, now: Date): string =>
  needsYear(value, now) ? dayMonthYear.format(asDate(value)) : shortDate(value);

/** "7:42 AM" today, "Yesterday" then "Tue, Jan 12". */
export function receivedLabel(value: Date | string, now: Date): string {
  const days = daysBetween(value, now);
  if (days <= 0) return clockTime(value);
  if (days === 1) return "Yesterday";
  return dayLabel(value, now);
}

/** "48 seconds", "3 min 12 s", "2 h 5 min" */
export function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return plural(s, "second");
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const rest = s % 60;
    return rest ? `${m} min ${rest} s` : `${m} min`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** The same for a wait: "26 min", "5 h 12 min", "19 h", "3 days". Nobody needs the minutes of a wait over a weekend. */
export function waited(minutes: number): string {
  if (minutes >= 2880) return plural(Math.round(minutes / 1440), "day");
  if (minutes >= 600) return `${Math.round(minutes / 60)} h`;
  return minutes < 1 ? "under 1 min" : duration(Math.round(minutes) * 60);
}
