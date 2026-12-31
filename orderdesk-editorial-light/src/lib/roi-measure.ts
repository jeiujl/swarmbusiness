import { marginPct, priceForMargin } from "@/lib/pricing";
import { quoteStatus } from "@/lib/quotes";
import { answerTo } from "@/lib/sent";
import type { Quote, QuoteLine } from "@/lib/types";

/** What the quotes on file say about the desk. Nothing here is assumed. */

export interface Held {
  lines: number;
  value: number;
}

export interface DeskMeasure {
  quotes: number;
  lines: number;
  /** Minutes from the request arriving to its quote being sent: half took less. null when none was sent. */
  turnaround: number | null;
  /** How many quotes that was measured on, and for how many of them only the approval is on record. */
  answered: number;
  untimed: number;
  /** Attention on a request, in seconds: half took less, and the average. */
  secondsMiddle: number;
  secondsAverage: number;
  linesPerQuote: number;
  /** Before tax and freight: the middle quote, the average, and all of them together. */
  valueMiddle: number;
  valueAverage: number;
  sales: number;
  /** Fraction of the selling price. */
  marginPct: number;
  won: number;
  /** What the won ones came to, before tax and freight. */
  wonSales: number;
  lost: number;
  /**
   * Margin added on lines whose price would otherwise have gone out under the
   * floor. A price the customer named goes up to the floor, one that was only out
   * of date goes up to today's.
   */
  held: Held & {
    /** Against a price the customer named. */
    requested: Held;
    /** Against what the account paid last time. */
    lastPaid: Held;
    /**
     * The part on quotes that have been won, and what those lines sold for. The rest is
     * not money yet. toFloor leaves out what an out-of-date price gained beyond the floor.
     */
    onWon: Held & { sales: number; toFloor: number };
  };
  /** Lines let out under the floor by a manager, and what that gave up. */
  exceptions: Held;
  /** Lines quoted with an item in stock because the one asked for was short. */
  standIns: Held;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const average = (values: number[]) => (values.length ? sum(values) / values.length : 0);

const tally = (lines: QuoteLine[], value: (line: QuoteLine) => number): Held => ({
  lines: lines.length,
  value: sum(lines.map(value)),
});

/** What a line would have come to at the floor in force when it was filed. */
const atFloor = ({ cost, floorPct = 0, qty }: QuoteLine) => priceForMargin(cost, floorPct) * qty;

/** What a line sold under the floor gave up. */
const givenUp = (line: QuoteLine) => Math.max(0, atFloor(line) - line.unitPrice * line.qty);

/** The part of a held price that brought it up to the floor, and no further. */
const toFloor = (line: QuoteLine) =>
  Math.min(line.recovered, Math.max(0, atFloor(line) - (line.extended - line.recovered)));

/** Won and lost do not depend on the date, only expiry does, so any date will do. */
const outcome = (quote: Quote) => quoteStatus(quote, new Date(0));

export const isWon = (quote: Quote): boolean => outcome(quote) === "won";

/** null when there is nothing to measure. */
export function measureDesk(quotes: Quote[]): DeskMeasure | null {
  if (quotes.length === 0) return null;
  const lines = quotes.flatMap((quote) => quote.lines);
  const answers = quotes.flatMap((quote) => answerTo(quote) ?? []);
  const seconds = quotes.map((quote) => quote.approval.seconds);
  const values = quotes.map((quote) => quote.totals.subtotal);
  const held = lines.filter((line) => line.recovered > 0);
  const from = (basis: QuoteLine["recoveredFrom"]) =>
    tally(held.filter((line) => line.recoveredFrom === basis), (line) => line.recovered);
  const won = quotes.filter(isWon);
  const heldOnWon = won.flatMap((quote) => quote.lines).filter((line) => line.recovered > 0);

  return {
    quotes: quotes.length,
    lines: lines.length,
    turnaround: answers.length > 0 ? median(answers.map(({ minutes }) => minutes)) : null,
    answered: answers.length,
    untimed: answers.filter(({ isTimed }) => !isTimed).length,
    secondsMiddle: median(seconds),
    secondsAverage: average(seconds),
    linesPerQuote: average(quotes.map((quote) => quote.lines.length)),
    valueMiddle: median(values),
    valueAverage: average(values),
    sales: sum(values),
    marginPct: marginPct(sum(values), sum(quotes.map((quote) => quote.totals.cost))),
    won: won.length,
    wonSales: sum(won.map((quote) => quote.totals.subtotal)),
    lost: quotes.filter((quote) => outcome(quote) === "lost").length,
    held: {
      ...tally(held, (line) => line.recovered),
      requested: from("requested"),
      lastPaid: from("last-paid"),
      onWon: {
        ...tally(heldOnWon, (line) => line.recovered),
        sales: sum(heldOnWon.map((line) => line.extended)),
        toFloor: sum(heldOnWon.map(toFloor)),
      },
    },
    exceptions: tally(lines.filter((line) => line.exception), givenUp),
    standIns: tally(
      lines.filter((line) => line.substitution?.kind === "stand-in"),
      (line) => line.extended,
    ),
  };
}

/**
 * The desk as it stood when today began: no quote filed since, no answer to one
 * counted, and an earlier quote revised today as it was before. A figure for a
 * year must not move while somebody clicks through the app in front of a buyer.
 */
export function wholeDays(quotes: Quote[], seeds: Quote[], now: Date): Quote[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const earlier = quotes.filter(({ createdAt }) => createdAt < midnight);
  const known = new Set(earlier.map(({ id }) => id));
  return [...earlier, ...seeds.filter(({ id, createdAt }) => createdAt < midnight && !known.has(id))].map((quote) => {
    const events = quote.events.filter(({ at }) => at < midnight);
    return events.length === quote.events.length ? quote : { ...quote, events };
  });
}

export interface Group {
  id: string;
  label: string;
  /** null when nothing was quoted, so a quiet week shows as a gap and not as zero. */
  measure: DeskMeasure | null;
}

export function byRep(quotes: Quote[]): Group[] {
  return Object.entries(Object.groupBy(quotes, (quote) => quote.approval.by))
    .map(([name, own]) => ({ id: name, label: name, measure: measureDesk(own ?? []) }))
    .sort((a, b) => b.measure!.quotes - a.measure!.quotes);
}

/** Monday of the week a moment falls in, at midnight. */
export function mondayOf(value: Date): Date {
  const day = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

/** The weeks up to now, oldest first, quiet ones included. */
export function byWeek(quotes: Quote[], now: Date, label: (monday: Date) => string, weeks = 7): Group[] {
  const thisWeek = mondayOf(now);
  return Array.from({ length: weeks }, (_, i) => {
    const monday = new Date(thisWeek);
    monday.setDate(monday.getDate() - 7 * (weeks - 1 - i));
    const next = new Date(monday);
    next.setDate(next.getDate() + 7);
    const own = quotes.filter((quote) => {
      const at = new Date(quote.createdAt);
      return at >= monday && at < next;
    });
    return { id: String(monday.getTime()), label: label(monday), measure: measureDesk(own) };
  });
}
