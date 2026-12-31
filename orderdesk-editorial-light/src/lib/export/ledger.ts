import { BRANCH_BY_ID, PERSON_BY_ID } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { toCsv, UTF8_BOM, type Column } from "@/lib/csv";
import { orderPo } from "@/lib/export/acceptance";
import { inSpan, spanOf } from "@/lib/export/period";
import { isoDay } from "@/lib/format";
import { marginPct } from "@/lib/pricing";
import { isReleased, QUOTE_STATUS_LABEL, quoteStatus, stepsNow } from "@/lib/quotes";
import { answerTo } from "@/lib/sent";
import type { Quote, QuoteStatus } from "@/lib/types";

/** Filtering, sorting and adding up the quotes. Pure: the screen keeps the filters in its address. */

/** Every filter as it stands in the address bar. An empty string does not narrow anything. */
export const LEDGER_DEFAULTS = {
  q: "",
  status: "",
  account: "",
  rep: "",
  branch: "",
  tier: "",
  period: "",
  rush: "",
  kept: "",
  exceptions: "",
  /** "none" for orders won that no ERP file has been made for. */
  erp: "",
  sort: "-approved",
};
export type LedgerFilters = typeof LEDGER_DEFAULTS;
export type LedgerKey = Exclude<keyof LedgerFilters, "q" | "sort">;

/** Quotes to no account on file count as one, and this is its id. */
export const NO_ACCOUNT = "none";

const exceptionsOn = (quote: Quote) => quote.lines.filter((line) => line.exception).length;

/** One test per filter: does this quote pass with this value? */
const TESTS: Record<LedgerKey, (quote: Quote, value: string, now: Date) => boolean> = {
  status: (quote, value, now) => quoteStatus(quote, now) === value,
  account: (quote, value) => (quote.customer.id ?? NO_ACCOUNT) === value,
  rep: (quote, value) => quote.approval.by === (PERSON_BY_ID[value]?.name ?? value),
  branch: (quote, value) => quote.branch === value,
  tier: (quote, value) => quote.customer.tier === value,
  period: (quote, value, now) => inSpan(quote.createdAt, spanOf(value, now)),
  rush: (quote) => quote.rush,
  kept: (quote) => quote.totals.recovered > 0,
  exceptions: (quote) => exceptionsOn(quote) > 0,
  erp: (quote, _, now) => quoteStatus(quote, now) === "won" && !isReleased(quote),
};
const KEYS = Object.keys(TESTS) as LedgerKey[];

/** Upper case, letters and digits only, so "QO-120" finds "QO120". */
const bare = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

interface Words {
  text: string;
  parts: string[];
}
const words = new WeakMap<Quote, Words>();

/** Everything on a quote someone might look for. */
function wordsIn(quote: Quote): Words {
  const known = words.get(quote);
  if (known) return known;
  const found: Words = {
    text: [
      quote.id,
      quote.customer.name,
      quote.customer.id,
      quote.contact,
      quote.job,
      quote.po,
      orderPo(quote),
      quote.sourceTitle,
      quote.rfqId,
      ...quote.lines.flatMap((line) => [line.description, line.brand]),
    ]
      .filter(Boolean)
      .join("\n")
      .toLowerCase(),
    parts: quote.lines.map((line) => bare(line.mpn)),
  };
  words.set(quote, found);
  return found;
}

function matchesSearch(quote: Quote, query: string): boolean {
  const looked = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (looked.length === 0) return true;
  const { text, parts } = wordsIn(quote);
  const hasPart = (number: string) => number.length >= 3 && parts.some((part) => part.includes(number));
  return hasPart(bare(query)) || looked.every((word) => text.includes(word) || hasPart(bare(word)));
}

const passes = (quote: Quote, filters: LedgerFilters, now: Date, except?: LedgerKey) =>
  KEYS.every((key) => key === except || filters[key] === "" || TESTS[key](quote, filters[key], now)) &&
  matchesSearch(quote, filters.q);

/* ------------------------------------------------------------------ */
/* Order                                                               */
/* ------------------------------------------------------------------ */

const STATUS_ORDER: QuoteStatus[] = ["open", "expired", "sent", "won", "lost"];

type Compare = (a: Quote, b: Quote) => number;

/** What each sortable column compares, smallest first. */
const COLUMNS: Record<string, (now: Date) => Compare> = {
  number: () => (a, b) => a.id.localeCompare(b.id, "en", { numeric: true }),
  account: () => (a, b) => a.customer.name.localeCompare(b.customer.name),
  status: (now) => (a, b) =>
    STATUS_ORDER.indexOf(quoteStatus(a, now)) - STATUS_ORDER.indexOf(quoteStatus(b, now)),
  approved: () => (a, b) => a.createdAt.localeCompare(b.createdAt),
  total: () => (a, b) => a.totals.total - b.totals.total,
  margin: () => (a, b) => a.totals.marginPct - b.totals.marginPct,
  kept: () => (a, b) => a.totals.recovered - b.totals.recovered,
  // Only a quote still waiting for its answer can run out.
  until: (now) => (a, b) => runsOut(a, now).localeCompare(runsOut(b, now)),
};

const runsOut = (quote: Quote, now: Date) =>
  ["open", "sent"].includes(quoteStatus(quote, now)) ? quote.validUntil : "9999";

/** "total" sorts smallest first, "-total" largest first. */
function sorter(sort: string, now: Date): Compare {
  const newest: Compare = (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
  const column = COLUMNS[sort.replace(/^-/, "")]?.(now);
  if (!column) return newest;
  const sign = sort.startsWith("-") ? -1 : 1;
  return (a, b) => sign * column(a, b) || newest(a, b);
}

/** The quotes to show, in the order to show them. */
export const ledgerRows = (quotes: Quote[], filters: LedgerFilters, now: Date): Quote[] =>
  quotes.filter((quote) => passes(quote, filters, now)).sort(sorter(filters.sort, now));

/** How many quotes each value of one filter would show, with all the other filters as they are. */
export function ledgerCounts(
  quotes: Quote[],
  filters: LedgerFilters,
  key: LedgerKey,
  values: string[],
  now: Date,
): Record<string, number> {
  const others = quotes.filter((quote) => passes(quote, filters, now, key));
  return Object.fromEntries(
    values.map((value) => [value, value === "" ? others.length : others.filter((quote) => TESTS[key](quote, value, now)).length]),
  );
}

/** Something narrows the list beyond the status it shows. */
export const isNarrowed = (filters: LedgerFilters): boolean =>
  filters.q !== "" || KEYS.some((key) => key !== "status" && filters[key] !== "");

/* ------------------------------------------------------------------ */
/* Adding up                                                           */
/* ------------------------------------------------------------------ */

export interface LedgerTotals {
  quotes: number;
  lines: number;
  /** With freight and tax, as the customers see it. */
  total: number;
  /** Before freight and tax. Margin is a share of this. */
  subtotal: number;
  cost: number;
  margin: number;
  marginPct: number;
  kept: number;
  exceptions: number;
}

/** Adds money in whole cents, so a thousand quotes still come out to the cent. */
export const sumMoney = (values: number[]): number =>
  values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;

export function ledgerTotals(quotes: Quote[]): LedgerTotals {
  const of = (pick: (quote: Quote) => number) => sumMoney(quotes.map(pick));
  const subtotal = of((quote) => quote.totals.subtotal);
  const cost = of((quote) => quote.totals.cost);
  return {
    quotes: quotes.length,
    lines: quotes.reduce((sum, quote) => sum + quote.lines.length, 0),
    total: of((quote) => quote.totals.total),
    subtotal,
    cost,
    margin: sumMoney([subtotal, -cost]),
    marginPct: quotes.length > 0 ? marginPct(subtotal, cost) : 0,
    kept: of((quote) => quote.totals.recovered),
    exceptions: quotes.reduce((sum, quote) => sum + exceptionsOn(quote), 0),
  };
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

const day = (moment: string) => isoDay(new Date(moment));
/** When the quote as it is now was sent, where that is on record. */
const sentOn = (quote: Quote) => stepsNow(quote).find(({ kind }) => kind === "sent")?.at;
const lastNote = (quote: Quote, kind: "lost") => quote.events.findLast((event) => event.kind === kind)?.note;

/** Empty where it is not sent, or where nobody wrote down when. */
function minutesToAnswer(quote: Quote): number | null {
  const answer = answerTo(quote);
  return answer?.isTimed ? Math.round(answer.minutes) : null;
}

const CSV_COLUMNS = (now: Date): Column<Quote>[] => [
  { header: "Quote", value: (q) => q.id },
  { header: "Revision", value: (q) => q.revision },
  { header: "Status", value: (q) => QUOTE_STATUS_LABEL[quoteStatus(q, now)] },
  { header: "Account no.", value: (q) => q.customer.id },
  { header: "Account", value: (q) => q.customer.name },
  { header: "Tier", value: (q) => TIER_LABEL[q.customer.tier] },
  { header: "Contact", value: (q) => q.contact },
  { header: "Job", value: (q) => q.job },
  { header: "PO", value: orderPo },
  { header: "Rep", value: (q) => q.approval.by },
  { header: "Branch", value: (q) => BRANCH_BY_ID[q.branch].city },
  { header: "Request", value: (q) => q.rfqId },
  { header: "Received", value: (q) => day(q.receivedAt) },
  { header: "Approved", value: (q) => day(q.createdAt) },
  { header: "Sent", value: (q) => (sentOn(q) ? day(sentOn(q)!) : null) },
  { header: "Good through", value: (q) => day(q.validUntil) },
  { header: "Rush", value: (q) => (q.rush ? "Yes" : "No") },
  { header: "Lines", value: (q) => q.lines.length },
  { header: "Not quoted", value: (q) => q.notQuoted.length },
  { header: "Subtotal", value: (q) => q.totals.subtotal.toFixed(2) },
  { header: "Freight", value: (q) => q.totals.freight.toFixed(2) },
  { header: "Tax", value: (q) => q.totals.tax.toFixed(2) },
  { header: "Total", value: (q) => q.totals.total.toFixed(2) },
  { header: "Cost", value: (q) => q.totals.cost.toFixed(2) },
  { header: "Margin", value: (q) => (q.totals.subtotal - q.totals.cost).toFixed(2) },
  { header: "Margin %", value: (q) => (q.totals.marginPct * 100).toFixed(1) },
  { header: "Margin kept", value: (q) => q.totals.recovered.toFixed(2) },
  { header: "Exceptions", value: exceptionsOn },
  { header: "Minutes to answer", value: minutesToAnswer },
  { header: "Seconds of work", value: (q) => q.approval.seconds },
  { header: "In the ERP", value: (q) => (isReleased(q) ? "Yes" : "No") },
  { header: "Why lost", value: (q) => (quoteStatus(q, now) === "lost" ? lastNote(q, "lost") : null) },
];

/** The rows as they are shown, with everything there is no room for on screen. */
export const ledgerCsv = (quotes: Quote[], now: Date): { filename: string; text: string } => ({
  filename: `Quotes ${isoDay(now)}.csv`,
  text: UTF8_BOM + toCsv(quotes, CSV_COLUMNS(now)),
});
