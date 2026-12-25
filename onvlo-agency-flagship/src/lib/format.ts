/**
 * Every figure on the site goes through here. The locale is fixed so the server and
 * the visitor's browser always print the same characters.
 */
const LOCALE = "en-US";

const whole = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const dollars = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatNumber(value: number): string {
  return whole.format(value);
}

/** Whole dollars, for monthly and yearly amounts: $8,550 */
export function formatDollars(value: number): string {
  return dollars.format(value);
}

/** Dollars and cents, for the price of one job: $9.50 */
export function formatPrice(value: number): string {
  return cents.format(value);
}

/** Minutes and seconds, for review time: 0:52, 12:05 */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}
