import { CATEGORY_BY_ID } from "@/data/categories";
import { BRANCH_BY_ID } from "@/data/company";
import { ledgerTotals, NO_ACCOUNT, sumMoney } from "@/lib/export/ledger";
import { spanWords, type Span } from "@/lib/export/period";
import {
  day,
  dollars,
  listed,
  number,
  quoteList,
  table,
  words,
  type Column,
  type Report,
  type Section,
} from "@/lib/export/report-model";
import { accountKey, grouped, inLedger, type AskRecord, type Scope } from "@/lib/export/report-records";
import { count, isoDay, longDate, money, moneyWhole, plural, shortDate } from "@/lib/format";
import { priceForMargin, roundCents } from "@/lib/pricing";
import { isWon, mondayOf } from "@/lib/roi-measure";
import type { Quote, QuoteLine } from "@/lib/types";

/** Margin protection: what the floor stopped, what that kept, and what went out lower anyway. */

/** A line whose price would have gone out under the floor if nobody had stepped in. */
interface Stop {
  quote: Quote;
  line: QuoteLine;
  /** The price they named, or paid last time. */
  before: number;
  floor: number;
  /** A manager let it go out under the floor. */
  allowed: boolean;
  givenUp: number;
}

/** The lowest price that clears the floor in force when the quote was filed. */
export const floorPriceOf = ({ cost, floorPct = 0 }: QuoteLine): number => priceForMargin(cost, floorPct);

export function stopsOn(quotes: Quote[]): Stop[] {
  return quotes.flatMap((quote) =>
    quote.lines
      .filter((line) => line.recovered > 0 || line.exception)
      .map((line) => {
        const floor = floorPriceOf(line);
        return {
          quote,
          line,
          before: roundCents(line.unitPrice - line.recovered / line.qty),
          floor,
          allowed: line.exception !== undefined,
          givenUp: line.exception ? roundCents(Math.max(0, floor - line.unitPrice) * line.qty) : 0,
        };
      }),
  );
}

interface Tally {
  stopped: number;
  allowed: number;
  quotedAt: number;
  kept: number;
  givenUp: number;
}

const tally = (stops: Stop[]): Tally => ({
  stopped: stops.length,
  allowed: stops.filter(({ allowed }) => allowed).length,
  quotedAt: sumMoney(stops.map(({ line }) => line.extended)),
  kept: sumMoney(stops.map(({ line }) => line.recovered)),
  givenUp: sumMoney(stops.map(({ givenUp }) => givenUp)),
});

interface Part extends Tally {
  id: string;
  label: string;
  href?: string;
  quotes: string[];
}

const parts = (groups: { id: string; label: string; href?: string; stops: Stop[] }[]): Part[] =>
  groups
    .map(({ id, label, href, stops }) => ({
      ...tally(stops),
      id,
      label,
      href,
      quotes: [...new Set(stops.map(({ quote }) => quote.id))],
    }))
    .sort((a, b) => b.kept - a.kept || b.stopped - a.stopped || a.label.localeCompare(b.label));

const partColumns = (header: string, all: Tally): Column<Part>[] => [
  { header, share: 2.1, cell: (p) => words(p.label, { href: p.href }) },
  { header: "Stopped", share: 0.8, right: true, cell: (p) => number(p.stopped), total: number(all.stopped) },
  { header: "Let through", share: 0.9, right: true, cell: (p) => number(p.allowed), total: number(all.allowed) },
  { header: "Quoted at", share: 1.1, right: true, cell: (p) => dollars(p.quotedAt), total: dollars(all.quotedAt) },
  { header: "Kept", share: 1, right: true, cell: (p) => dollars(p.kept), total: dollars(all.kept) },
  { header: "Given up", share: 1, right: true, cell: (p) => dollars(p.givenUp), total: dollars(all.givenUp) },
  { header: "Quotes", share: 1.7, cell: (p) => quoteList(p.quotes) },
];

/* ------------------------------------------------------------------ */
/* Line by line                                                        */
/* ------------------------------------------------------------------ */

const categoryName = ({ category }: Pick<QuoteLine, "category">): string =>
  (category && CATEGORY_BY_ID[category]?.label) || "Not in a category";

const basis = ({ recoveredFrom }: QuoteLine): string => (recoveredFrom === "last-paid" ? "Paid last time" : "Asked for");
const amount = ({ qty, uom }: Pick<QuoteLine, "qty" | "uom">): string => `${count(qty)} ${uom}`;

const quoteColumns: Column<Stop>[] = [
  {
    header: "Quote",
    share: 0.85,
    cell: ({ quote }) => words(quote.id, { href: `/quotes/${quote.id}` }),
    csv: [
      { header: "Quote", value: ({ quote }) => quote.id },
      { header: "Approved", value: ({ quote }) => isoDay(new Date(quote.createdAt)) },
      { header: "Rep", value: ({ quote }) => quote.approval.by },
      { header: "Branch", value: ({ quote }) => BRANCH_BY_ID[quote.branch].city },
    ],
  },
  {
    header: "Account",
    share: 1.7,
    cell: ({ quote }) => words(quote.customer.name),
    csv: [
      { header: "Account no.", value: ({ quote }) => quote.customer.id },
      { header: "Account", value: ({ quote }) => quote.customer.name },
    ],
  },
  {
    header: "Item",
    share: 1.3,
    cell: ({ line }) => words(line.mpn, { under: amount(line) }),
    csv: [
      { header: "Item", value: ({ line }) => line.mpn },
      { header: "Description", value: ({ line }) => line.description },
      { header: "Category", value: ({ line }) => categoryName(line) },
      { header: "Quantity", value: ({ line }) => line.qty },
      { header: "Unit", value: ({ line }) => line.uom },
    ],
  },
];

/** Everything that kept some margin, so that it adds up to the figure at the top. */
const heldSection = (held: Stop[]): Section => ({
  title: "Every price that was held",
  note: held.some(({ allowed }) => allowed)
    ? "Some of them were raised only part of the way, with a manager's approval."
    : undefined,
  table: table({
    name: "Every price that was held",
    rows: [...held].sort((a, b) => b.line.recovered - a.line.recovered),
    empty: "No price had to be held in these days.",
    columns: [
      ...quoteColumns,
      {
        header: "Would have been",
        share: 1.2,
        right: true,
        cell: ({ before, line }) => dollars(before, { under: basis(line) }),
        csv: [
          { header: "Would have been", value: ({ before }) => before.toFixed(2) },
          { header: "Where that price came from", value: ({ line }) => basis(line) },
        ],
      },
      { header: "Quoted", share: 0.9, right: true, cell: ({ line }) => dollars(line.unitPrice) },
      {
        header: "Kept",
        share: 0.9,
        right: true,
        cell: ({ line }) => dollars(line.recovered),
        total: dollars(sumMoney(held.map(({ line }) => line.recovered))),
      },
    ],
  }),
});

const allowedSection = (allowed: Stop[]): Section => ({
  title: "Let through under the floor",
  table: table({
    name: "Let through under the floor",
    rows: [...allowed].sort((a, b) => b.givenUp - a.givenUp),
    empty: "Nothing went out under the floor in these days.",
    columns: [
      ...quoteColumns,
      { header: "Floor", share: 0.8, right: true, cell: ({ floor }) => dollars(floor) },
      { header: "Quoted", share: 0.8, right: true, cell: ({ line }) => dollars(line.unitPrice) },
      {
        header: "Given up",
        share: 0.85,
        right: true,
        cell: ({ givenUp }) => dollars(givenUp),
        total: dollars(sumMoney(allowed.map(({ givenUp }) => givenUp))),
      },
      {
        header: "Allowed by, and why",
        share: 2.2,
        cell: ({ line }) => words(line.exception!.approvedBy, { under: line.exception!.reason }),
        csv: [
          { header: "Allowed by", value: ({ line }) => line.exception!.approvedBy },
          { header: "Why", value: ({ line }) => line.exception!.reason },
        ],
      },
    ],
  }),
});

function refusedSection(asks: AskRecord[]): Section[] {
  const refused = asks.filter(({ exception }) => exception.status === "declined");
  if (refused.length === 0) return [];
  return [
    {
      title: "Turned down by a manager",
      table: table({
        name: "Turned down by a manager",
        rows: refused.sort((a, b) => b.exception.askedAt.localeCompare(a.exception.askedAt)),
        empty: "",
        columns: [
          { header: "Asked", share: 0.7, cell: ({ exception }) => day(exception.askedAt) },
          { header: "Account", share: 1.7, cell: ({ account }) => words(account.name) },
          {
            header: "Item",
            share: 1.3,
            cell: (ask) => words(ask.mpn, { under: amount(ask) }),
            csv: [
              { header: "Item", value: ({ mpn }) => mpn },
              { header: "Description", value: ({ description }) => description },
              { header: "Quantity", value: ({ qty }) => qty },
              { header: "Unit", value: ({ uom }) => uom },
            ],
          },
          { header: "Price asked", share: 1, right: true, cell: ({ exception }) => dollars(exception.price) },
          { header: "Floor", share: 0.8, right: true, cell: ({ floorPrice }) => dollars(floorPrice) },
          {
            header: "Turned down by, and why",
            share: 2.4,
            cell: ({ exception }) => words(exception.decidedBy, { under: exception.note }),
            csv: [
              { header: "Asked by", value: ({ exception }) => exception.askedBy },
              { header: "Turned down by", value: ({ exception }) => exception.decidedBy },
              { header: "Why", value: ({ exception }) => exception.note },
            ],
          },
        ],
      }),
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Week by week                                                        */
/* ------------------------------------------------------------------ */

const after = (from: Date, days: number) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);

/** The calendar weeks a period touches, cut off where it starts and ends, so that they add up to all of it. */
export function weeksIn({ from, to }: Pick<Span, "to"> & { from: string }): { from: string; to: string }[] {
  const weeks: { from: string; to: string }[] = [];
  let start = new Date(`${from}T00:00:00`);
  while (isoDay(start) <= to) {
    const next = after(mondayOf(start), 7);
    const last = isoDay(after(next, -1));
    weeks.push({ from: isoDay(start), to: last < to ? last : to });
    start = next;
  }
  return weeks;
}

/** Fewer weeks than this is no trend. */
const ENOUGH_WEEKS = 4;

function byWeek(stops: Stop[], span: Span): Section[] {
  const first = stops.map(({ quote }) => isoDay(new Date(quote.createdAt))).sort()[0];
  if (!first) return [];
  const rows = weeksIn({ from: span.from ?? first, to: span.to }).map((week) => {
    const own = stops.filter(({ quote }) => {
      const on = isoDay(new Date(quote.createdAt));
      return on >= week.from && on <= week.to;
    });
    return { week, ...tally(own) };
  });
  if (rows.length < ENOUGH_WEEKS) return [];
  const all = tally(stops);
  return [
    {
      title: "Margin kept, week by week",
      note: "Weeks start on Monday. The first and the last may be short ones.",
      chart: {
        name: "Margin kept",
        points: rows.map(({ week, kept }) => ({ short: shortDate(week.from), long: spanWords(week), value: kept })),
        format: money,
        tick: moneyWhole,
      },
      table: table({
        name: "Margin kept by week",
        rows,
        empty: "",
        columns: [
          {
            header: "Week",
            share: 2,
            cell: ({ week }) => words(spanWords(week)),
            csv: [
              { header: "From", value: ({ week }) => week.from },
              { header: "To", value: ({ week }) => week.to },
            ],
          },
          { header: "Stopped", right: true, cell: (row) => number(row.stopped), total: number(all.stopped) },
          { header: "Let through", right: true, cell: (row) => number(row.allowed), total: number(all.allowed) },
          { header: "Kept", right: true, cell: (row) => dollars(row.kept), total: dollars(all.kept) },
          { header: "Given up", right: true, cell: (row) => dollars(row.givenUp), total: dollars(all.givenUp) },
        ],
      }),
    },
  ];
}

/* ------------------------------------------------------------------ */

function lead(all: Tally, accounts: Part[], categories: Part[]): string {
  const held = all.stopped - all.allowed;
  const first =
    all.allowed === 0
      ? `The floor stopped ${plural(all.stopped, "price")}, and ${all.stopped === 1 ? "it was" : "all of them were"} held.`
      : held === 0
        ? `The floor stopped ${plural(all.stopped, "price")}, and a manager let ${all.stopped === 1 ? "it" : "all of them"} through.`
        : `The floor stopped ${plural(all.stopped, "price")}. ${count(held)} ${held === 1 ? "was" : "were"} held and ${count(all.allowed)} went out lower, with a manager's approval.`;
  const most = (rows: Part[]) => {
    const [top, next] = [...rows].sort((a, b) => b.stopped - a.stopped);
    return top && next && top.stopped > next.stopped ? top : null;
  };
  const account = most(accounts.filter(({ id }) => id !== NO_ACCOUNT));
  const category = most(categories);
  return [
    first,
    account && `${account.label} is behind ${count(account.stopped)} of them.`,
    category && `${category.label} came up most often.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function marginProtection(scope: Scope): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const { quotes, asks, span } = scope;
  const stops = stopsOn(quotes);
  const all = tally(stops);
  const allowed = stops.filter((stop) => stop.allowed);
  const on = new Set(stops.map(({ quote }) => quote.id)).size;
  const onWon = ledgerTotals(quotes.filter(isWon)).kept;
  const accounts = parts(
    grouped(stops, ({ quote }) => accountKey(quote.customer)).map(([id, own]) => ({
      id,
      label: own[0].quote.customer.name,
      href: inLedger(scope, { account: id }),
      stops: own,
    })),
  );
  const categories = parts(grouped(stops, ({ line }) => categoryName(line)).map(([label, own]) => ({ id: label, label, stops: own })));
  const managers = [...new Set(allowed.map(({ line }) => line.exception!.approvedBy))];

  return {
    empty:
      stops.length === 0 && asks.every(({ exception }) => exception.status !== "declined")
        ? {
            title: "The floor had nothing to stop",
            body:
              quotes.length === 0
                ? "No quotes were approved in these days with these filters."
                : quotes.length === 1
                  ? "The one quote from these days had no price under its floor."
                  : `None of the ${count(quotes.length)} quotes from these days had a price under its floor.`,
          }
        : null,
    lead: lead(all, accounts, categories),
    figures: [
      { label: "Prices stopped", value: count(all.stopped), note: `On ${plural(on, "quote")} of ${count(quotes.length)}` },
      { label: "Margin kept", value: money(all.kept), note: `${onWon > 0 ? money(onWon) : "None"} of it on quotes already won` },
      {
        label: "Given up",
        value: money(all.givenUp),
        note: allowed.length > 0 ? `${plural(allowed.length, "line")}, allowed by ${listed(managers)}` : "Nothing was let through",
      },
    ],
    sections: [
      ...byWeek(stops, span),
      { title: "By account", table: table({ name: "Margin by account", rows: accounts, empty: "None.", columns: partColumns("Account", all) }) },
      { title: "By category", table: table({ name: "Margin by category", rows: categories, empty: "None.", columns: partColumns("Category", all) }) },
      allowedSection(allowed),
      ...refusedSection(asks),
      heldSection(stops.filter(({ line }) => line.recovered > 0)),
    ],
    notes: [
      "A price is stopped when what the customer asked for, or paid last time, is under the margin floor for that category and tier. The floor used is the one in force when the quote was approved.",
      "Kept is the price quoted, less the price that would have gone out, times the quantity. Given up is the floor price less the price quoted, times the quantity.",
      `Margin on a quote that has not been won yet is not money yet. Won is as of ${longDate(scope.now)}.`,
    ],
  };
}
