import { BRANCHES } from "@/data/company";
import { sumMoney } from "@/lib/export/ledger";
import {
  BLANK,
  dollars,
  howMany,
  number,
  quoteList,
  share,
  table,
  words,
  type Report,
  type Section,
} from "@/lib/export/report-model";
import { grouped, inLedger, type Scope } from "@/lib/export/report-records";
import { count, money, percent, plural } from "@/lib/format";
import { marginPct } from "@/lib/pricing";
import { QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import { isWon } from "@/lib/roi-measure";
import type { Quote, QuoteLine } from "@/lib/types";

/** Short and substituted: demand that stock could not fill as asked, and what a substitute kept. */

export type Filling =
  /** From the branch's own shelf. */
  | { how: "shelf" }
  /** By the nightly truck from another branch. */
  | { how: "transfer" }
  /** With something else, because the item they named was short. */
  | { how: "substitute"; asked: string }
  /** In part, or late. */
  | { how: "short"; onHand: number; days: number }
  /** We do not carry it, so nobody expected it on the shelf. */
  | { how: "special" };

/** Reads back what the quote says about stock. The words are those of availabilityLabel in order.ts. */
export function fillingOf({ vendor, substitution, availability, brand, mpn }: QuoteLine): Filling {
  if (vendor) return { how: "special" };
  if (substitution?.kind === "stand-in") {
    const asked = /^In place of (.+?)\.(?:\s|$)/.exec(substitution.note)?.[1];
    return { how: "substitute", asked: asked ?? `${brand} ${mpn}` };
  }
  const short = /^(?:([\d,]+) now, [\d,]+ in|Ships in) ([\d,]+) days?$/.exec(availability);
  if (short) {
    const [onHand, days] = [short[1] ?? "0", short[2]].map((digits) => Number(digits.replaceAll(",", "")));
    return { how: "short", onHand, days };
  }
  return { how: /ships in/.test(availability) ? "transfer" : "shelf" };
}

interface Filled {
  quote: Quote;
  line: QuoteLine;
  filling: Filling;
}

export const fillings = (quotes: Quote[]): Filled[] =>
  quotes.flatMap((quote) => quote.lines.map((line) => ({ quote, line, filling: fillingOf(line) })));

const sales = (rows: Filled[]) => sumMoney(rows.map(({ line }) => line.extended));
const ids = (rows: Filled[]) => [...new Set(rows.map(({ quote }) => quote.id))];
const only = <How extends Filling["how"]>(rows: Filled[], how: How) =>
  rows.filter((row): row is Filled & { filling: Extract<Filling, { how: How }> } => row.filling.how === how);

/** Lines for things we stock, which is what a shelf can be judged by. */
const stocked = (rows: Filled[]) => rows.filter(({ filling }) => filling.how !== "special");
const asAsked = (rows: Filled[]) => rows.filter(({ filling }) => filling.how === "shelf" || filling.how === "transfer");

function branchSection(scope: Scope, rows: Filled[]): Section {
  const branches = BRANCHES.map(({ id, city }) => ({ id, city, own: rows.filter(({ quote }) => quote.branch === id) })).filter(
    ({ own }) => own.length > 0,
  );
  const column = (header: string, how: Filling["how"], width: number) => ({
    header,
    share: width,
    right: true,
    cell: ({ own }: (typeof branches)[number]) => number(only(own, how).length),
    total: number(only(rows, how).length),
  });
  const rate = (own: Filled[]) => share(asAsked(own).length / own.length);
  return {
    title: "By branch",
    note: "In stock as asked: the item they named, in full, off the branch's own shelf or by the nightly truck.",
    table: table({
      name: "In stock as asked, by branch",
      rows: branches,
      empty: "No lines in these days.",
      columns: [
        { header: "Branch", share: 1.4, cell: ({ id, city }) => words(city, { href: inLedger(scope, { branch: id }) }) },
        { header: "Lines", share: 0.7, right: true, cell: ({ own }) => number(own.length), total: number(rows.length) },
        column("Own shelf", "shelf", 0.9),
        column("Other branch", "transfer", 1.1),
        column("Substituted", "substitute", 1),
        column("Short", "short", 0.7),
        {
          header: "In stock as asked",
          share: 1.3,
          right: true,
          cell: ({ own }) => rate(own),
          total: rate(rows),
          csv: [{ header: "In stock as asked %", value: ({ own }) => rate(own).raw }],
        },
      ],
    }),
  };
}

interface ShortItem {
  name: string;
  rows: Filled[];
}

/** What they asked for, by the name we know it by, with everything that was short under it. */
const shortItems = (rows: Filled[]): ShortItem[] =>
  grouped(rows, ({ line, filling }) => (filling.how === "substitute" ? filling.asked : `${line.brand} ${line.mpn}`))
    .map(([name, own]) => ({ name, rows: own }))
    .sort((a, b) => b.rows.length - a.rows.length || sales(b.rows) - sales(a.rows));

const daysOf = ({ rows }: ShortItem) => Math.max(0, ...only(rows, "short").map(({ filling }) => filling.days));

const itemSection = (items: ShortItem[], all: Filled[]): Section => ({
  title: "What ran short",
  note: "By the item they asked for. These are the ones to look at before the next stock order.",
  table: table({
    name: "What ran short",
    rows: items,
    empty: "Nothing.",
    columns: [
      { header: "Item asked for", share: 2.2, cell: ({ name }) => words(name) },
      { header: "Times", share: 0.6, right: true, cell: ({ rows }) => number(rows.length), total: number(all.length) },
      { header: "Units", share: 0.7, right: true, cell: ({ rows }) => howMany(rows.reduce((sum, { line }) => sum + line.qty, 0)) },
      { header: "Substituted", share: 1, right: true, cell: ({ rows }) => number(only(rows, "substitute").length), total: number(only(all, "substitute").length) },
      { header: "Quoted short", share: 1, right: true, cell: ({ rows }) => number(only(rows, "short").length), total: number(only(all, "short").length) },
      {
        header: "Longest wait",
        share: 1,
        right: true,
        cell: (item) => (daysOf(item) > 0 ? { text: plural(daysOf(item), "day"), raw: daysOf(item) } : BLANK),
        csv: [{ header: "Longest wait, days", value: (item) => daysOf(item) || null }],
      },
      { header: "Quotes", share: 1.7, cell: ({ rows }) => quoteList(ids(rows)) },
    ],
  }),
});

function substituteSection(rows: ReturnType<typeof only<"substitute">>): Section {
  const pairs = grouped(rows, ({ line, filling }) => `${filling.asked}|${line.brand} ${line.mpn}`).map(([key, own]) => ({
    asked: key.split("|")[0],
    given: key.split("|")[1],
    rows: own,
    sales: sales(own),
    onWon: sales(own.filter(({ quote }) => isWon(quote))),
    margin: marginPct(sales(own), sumMoney(own.map(({ line }) => line.cost * line.qty))),
  }));
  return {
    title: "What substitutes kept",
    note: "Sales that stayed on the quote because something else on the shelf did the job.",
    table: table({
      name: "What substitutes kept",
      rows: pairs.sort((a, b) => b.sales - a.sales),
      empty: "No substitutes were quoted in these days.",
      columns: [
        { header: "Asked for", share: 1.7, cell: ({ asked }) => words(asked) },
        { header: "Quoted instead", share: 1.7, cell: ({ given }) => words(given) },
        { header: "Times", share: 0.6, right: true, cell: (pair) => number(pair.rows.length), total: number(rows.length) },
        { header: "Quoted at", share: 1, right: true, cell: (pair) => dollars(pair.sales), total: dollars(sales(rows)) },
        { header: "On won quotes", share: 1.2, right: true, cell: ({ onWon }) => dollars(onWon), total: dollars(sumMoney(pairs.map(({ onWon }) => onWon))) },
        { header: "Margin", share: 0.8, right: true, cell: ({ margin }) => share(margin), csv: [{ header: "Margin %", value: ({ margin }) => share(margin).raw }] },
        { header: "Quotes", share: 1.6, cell: (pair) => quoteList(ids(pair.rows)) },
      ],
    }),
  };
}

const lateSection = (rows: ReturnType<typeof only<"short">>, now: Date): Section => ({
  title: "Quoted short",
  note: "The customer was told how long the rest would take.",
  table: table({
    name: "Quoted short",
    rows: [...rows].sort((a, b) => b.line.extended - a.line.extended),
    empty: "No line was quoted short in these days.",
    columns: [
      { header: "Quote", share: 0.9, cell: ({ quote }) => words(quote.id, { href: `/quotes/${quote.id}` }) },
      { header: "Account", share: 2, cell: ({ quote }) => words(quote.customer.name) },
      {
        header: "Item",
        share: 1.4,
        cell: ({ line }) => words(line.mpn),
        csv: [
          { header: "Item", value: ({ line }) => line.mpn },
          { header: "Description", value: ({ line }) => line.description },
        ],
      },
      { header: "Asked for", share: 0.8, right: true, cell: ({ line }) => howMany(line.qty) },
      { header: "On hand", share: 0.8, right: true, cell: ({ filling }) => number(filling.onHand) },
      {
        header: "The rest in",
        share: 0.9,
        right: true,
        cell: ({ filling }) => ({ text: plural(filling.days, "day"), raw: filling.days }),
        csv: [{ header: "The rest in, days", value: ({ filling }) => filling.days }],
      },
      { header: "Quoted at", share: 1, right: true, cell: ({ line }) => dollars(line.extended), total: dollars(sales(rows)) },
      { header: "Status", share: 0.9, cell: ({ quote }) => words(QUOTE_STATUS_LABEL[quoteStatus(quote, now)]) },
    ],
  }),
});

export function shortAndSubstituted(scope: Scope): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const { quotes, now } = scope;
  const lines = stocked(fillings(quotes));
  const full = asAsked(lines);
  const substituted = only(lines, "substitute");
  const short = only(lines, "short");
  const wanting = [...substituted, ...short];
  const items = shortItems(wanting);
  const lost = short.filter(({ quote }) => quoteStatus(quote, now) === "lost").length;
  const kept = sales(substituted);
  const onWon = sales(substituted.filter(({ quote }) => isWon(quote)));
  const [top, next] = items;

  return {
    empty:
      lines.length === 0
        ? { title: "Nothing was quoted", body: "There are no quotes from these days with these filters, so nothing could run short." }
        : wanting.length === 0
          ? {
              title: "Everything was quoted as asked",
              body:
                lines.length === 1
                  ? "The one line from these days was in stock at one of the branches."
                  : `${lines.length === 2 ? "Both" : `All ${count(lines.length)}`} lines from these days were in stock at one of the branches.`,
            }
          : null,
    lead: [
      `${count(full.length)} of ${plural(lines.length, "line")} ${full.length === 1 ? "was" : "were"} in stock as asked.`,
      substituted.length > 0 && `Substitutes kept ${money(kept)} on quotes that would have had to wait for stock.`,
      top && top.rows.length > 1 && top.rows.length > (next?.rows.length ?? 0) && `${top.name} ran short most often, ${count(top.rows.length)} times.`,
    ]
      .filter(Boolean)
      .join(" "),
    figures: [
      { label: "In stock as asked", value: percent(full.length / (lines.length || 1)), note: `${count(full.length)} of ${plural(lines.length, "line")}` },
      {
        label: "Kept with a substitute",
        value: money(kept),
        note: `${plural(substituted.length, "line")}, ${onWon > 0 ? money(onWon) : "none"} on quotes already won`,
      },
      {
        label: "Quoted short",
        value: money(sales(short)),
        note: `${plural(short.length, "line")}${lost > 0 ? `, ${count(lost)} on quotes since lost` : ""}`,
      },
    ],
    sections: [branchSection(scope, lines), itemSection(items, wanting), substituteSection(substituted), lateSection(short, now)],
    notes: [
      "Stock is as it was when each quote was approved. Special orders are left out, because nobody expects those on the shelf.",
      "Another maker's part number that we answered with our own is not a substitute here: the item they needed was in stock.",
    ],
  };
}
