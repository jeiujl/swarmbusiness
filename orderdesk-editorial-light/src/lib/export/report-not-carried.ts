import { sumMoney } from "@/lib/export/ledger";
import {
  day,
  dollars,
  listed,
  number,
  quoteList,
  said,
  share,
  table,
  words,
  type Report,
  type Section,
} from "@/lib/export/report-model";
import { accountKey, grouped, inLedger, type Party, type Scope } from "@/lib/export/report-records";
import { count, money, plural } from "@/lib/format";
import { marginPct } from "@/lib/pricing";
import type { Quote, QuoteLine } from "@/lib/types";

/** Asked for, not carried: what contractors wanted that is not in the catalog. For whoever buys. */

/** One time someone asked for something we do not stock. */
export interface Want {
  account: Party;
  at: string;
  /** The words they used, without the quantity in front. */
  text: string;
  /** Set once there is a quote. */
  quoteId: string | null;
  /** We bought it in for them. */
  special: QuoteLine | null;
}

const UNITS = "ea|each|pcs?|pieces?|bx|box(?:es)?|cs|cases?|rl|rolls?|pk|packs?|ft|feet|bags?|pr|pairs?|sets?|units?|x";
/** "2 bx ", "(4) ", "qty 6 - ". Not the 3 in 3/4 or the 20 in 20x25x1. */
const QUANTITY_FIRST = new RegExp(`^\\s*(?:[-*]\\s+)?(?:qty\\.?:?\\s*)?\\(?\\d[\\d,]*\\)?(?![\\d/.x"'-]\\S)\\s*(?:(?:${UNITS})\\b\\.?)?\\s*(?:[-:]\\s+)?(?:of\\s+)?`, "i");
/** " x 2", ", qty 4", " - 2 ea" */
const QUANTITY_LAST = new RegExp(`[\\s,-]+(?:(?:x|qty\\.?:?)\\s*\\d+(?:\\s*(?:${UNITS}))?|\\d+\\s*(?:ea|each|pcs?|pieces?))\\s*$`, "i");

/** What was asked for, without how many. The rest stays as it was written. */
export function withoutQuantity(text: string): string {
  const line = text.trim().replace(/\s+/g, " ");
  return line.replace(QUANTITY_FIRST, "").replace(QUANTITY_LAST, "").trim() || line;
}

/** The part number in a line of text, when there is one: letters and digits together, four or more. */
const partNumberIn = (text: string): string | null =>
  text
    .split(/[\s,;()]+/)
    .map((word) => word.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .filter((word) => word.length >= 4 && /[A-Z]/.test(word) && /\d/.test(word) && !/^\d+(FT|IN|LB|AMP|V|A|W|HP|MFD)$/.test(word))
    .sort((a, b) => b.length - a.length)[0] ?? null;

/** Two lines with the same key ask for the same thing: the same part number, or the same words. */
export const wantKey = (text: string): string =>
  partNumberIn(withoutQuantity(text)) ??
  withoutQuantity(text)
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .split(" ")
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word))
    .join(" ")
    .trim();

/** quotes.notQuoted has two kinds of lines. One the rep left off may well be on our shelf. */
const notInCatalog = (reason: string) => /not in our catalog/i.test(reason);

const party = ({ customer }: Quote): Party => ({ id: customer.id, name: customer.name });

export function wantsIn({ quotes, requests }: Pick<Scope, "quotes" | "requests">): Want[] {
  return [
    ...quotes.flatMap((quote): Want[] => {
      const base = { account: party(quote), at: quote.receivedAt, quoteId: quote.id };
      return [
        ...quote.notQuoted
          .filter(({ reason }) => notInCatalog(reason))
          .map(({ text }) => ({ ...base, text: withoutQuantity(text), special: null })),
        ...quote.lines
          .filter(({ vendor }) => vendor)
          .map((line) => ({ ...base, text: withoutQuantity(line.asWritten), special: line })),
      ];
    }),
    ...requests.flatMap(({ account, receivedAt, unmatched }) =>
      unmatched.map((text): Want => ({ account, at: receivedAt, text: withoutQuantity(text), quoteId: null, special: null })),
    ),
  ];
}

const newestFirst = (a: Want, b: Want) => b.at.localeCompare(a.at);
const names = (wants: Want[]) => [...new Set(wants.map(({ account }) => account.name))];
const quotesOf = (wants: Want[]) => [...new Set(wants.flatMap(({ quoteId }) => quoteId ?? []))];

interface Wanted {
  text: string;
  wants: Want[];
}

const wantedMost = (wants: Want[]): Wanted[] =>
  grouped([...wants].sort(newestFirst), ({ text }) => wantKey(text))
    .map(([, own]) => ({ text: own[0].text, wants: own }))
    .sort((a, b) => b.wants.length - a.wants.length || newestFirst(a.wants[0], b.wants[0]));

const wantedSection = (rows: Wanted[], total: number): Section => ({
  title: "What they asked for",
  note: "In their words, most often first. The same part number counts as the same thing however it was written.",
  table: table({
    name: "Asked for, not carried",
    rows,
    empty: "Nothing.",
    columns: [
      { header: "Asked for", share: 3, cell: ({ text }) => said(text) },
      { header: "Times", share: 0.6, right: true, cell: ({ wants }) => number(wants.length), total: number(total) },
      {
        header: "By",
        share: 2.4,
        cell: ({ wants }) => words(listed(names(wants))),
        csv: [
          { header: "Accounts", value: ({ wants }) => names(wants).length },
          { header: "By", value: ({ wants }) => names(wants).join("; ") },
        ],
      },
      { header: "Last time", share: 0.95, cell: ({ wants }) => day(wants[0].at) },
      {
        header: "What we did",
        share: 1.5,
        cell: ({ wants }) => words(outcome(wants)),
        csv: [
          { header: "Bought in", value: ({ wants }) => wants.filter(({ special }) => special).length },
          { header: "Not quoted", value: ({ wants }) => wants.filter(({ special }) => !special).length },
          { header: "Quotes", value: ({ wants }) => quotesOf(wants).join(" ") },
        ],
      },
    ],
  }),
});

function outcome(wants: Want[]): string {
  const bought = wants.filter(({ special }) => special).length;
  if (bought === wants.length) return "Bought it in";
  if (bought > 0) return `Bought in ${count(bought)} of ${count(wants.length)}`;
  return wants.some(({ quoteId }) => quoteId) ? "Did not quote it" : "Nothing yet";
}

const bySale = (line: QuoteLine) => `${line.brand} ${line.mpn}`;

function specialSection(bought: Want[]): Section {
  const rows = grouped(bought, ({ special }) => bySale(special!)).map(([name, wants]) => {
    const lines = wants.map(({ special }) => special!);
    const sales = sumMoney(lines.map(({ extended }) => extended));
    return {
      name,
      wants,
      line: lines[0],
      qty: lines.reduce((sum, { qty }) => sum + qty, 0),
      sales,
      margin: marginPct(sales, sumMoney(lines.map(({ cost, qty }) => cost * qty))),
      vendors: [...new Set(lines.map(({ vendor }) => vendor!))],
    };
  });
  const sales = sumMoney(rows.map((row) => row.sales));
  return {
    title: "Bought in as special orders",
    note: "What these sold for says whether they are worth a place on the shelf.",
    table: table({
      name: "Special orders",
      rows: rows.sort((a, b) => b.sales - a.sales),
      empty: "None in these days.",
      columns: [
        {
          header: "Item",
          share: 2.8,
          cell: ({ name, line }) => words(name, { under: line.description }),
          csv: [
            { header: "Brand", value: ({ line }) => line.brand },
            { header: "Item", value: ({ line }) => line.mpn },
            { header: "Description", value: ({ line }) => line.description },
          ],
        },
        { header: "Times", share: 0.6, right: true, cell: ({ wants }) => number(wants.length), total: number(bought.length) },
        { header: "Quantity", share: 0.8, right: true, cell: ({ qty }) => number(qty) },
        { header: "Quoted at", share: 1.1, right: true, cell: (row) => dollars(row.sales), total: dollars(sales) },
        { header: "Margin", share: 0.8, right: true, cell: ({ margin }) => share(margin), csv: [{ header: "Margin %", value: ({ margin }) => share(margin).raw }] },
        { header: "From", share: 1.6, cell: ({ vendors }) => words(listed(vendors)) },
        { header: "Quotes", share: 1.5, cell: ({ wants }) => quoteList(quotesOf(wants)) },
      ],
    }),
  };
}

const accountSection = (scope: Scope, wants: Want[]): Section => ({
  title: "Who asked",
  table: table({
    name: "Not carried, by account",
    rows: grouped(wants, ({ account }) => accountKey(account)).sort(([, a], [, b]) => b.length - a.length || a[0].account.name.localeCompare(b[0].account.name)),
    empty: "Nobody.",
    columns: [
      { header: "Account", share: 2.2, cell: ([key, own]) => words(own[0].account.name, { href: inLedger(scope, { account: key }) }) },
      { header: "Times", share: 0.6, right: true, cell: ([, own]) => number(own.length), total: number(wants.length) },
      { header: "Bought in", share: 0.95, right: true, cell: ([, own]) => number(own.filter(({ special }) => special).length), total: number(wants.filter(({ special }) => special).length) },
      { header: "What", share: 3.2, cell: ([, own]) => said(listed([...new Map(own.map(({ text }) => [wantKey(text), text])).values()])) },
      { header: "Quotes", share: 1.6, cell: ([, own]) => quoteList(quotesOf(own)) },
    ],
  }),
});

function lead(wants: Want[], rows: Wanted[]): string {
  const bought = wants.filter(({ special }) => special);
  const again = rows.filter((row) => row.wants.length > 1);
  return [
    `Customers asked ${plural(wants.length, "time")} for something that is not in the catalog, ${plural(rows.length, "different thing")} in all.`,
    bought.length === 0
      ? "None of it was bought in."
      : `${count(bought.length)} ${bought.length === 1 ? "was" : "were"} bought in as special orders and quoted at ${money(sumMoney(bought.map(({ special }) => special!.extended)))}.`,
    again.length > 0 && `${again.length === 1 ? "One thing" : plural(again.length, "thing")} came up more than once.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function notCarried(scope: Scope): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const wants = wantsIn(scope);
  const rows = wantedMost(wants);
  const bought = wants.filter(({ special }) => special);
  const missed = wants.length - bought.length;
  return {
    empty:
      wants.length === 0
        ? {
            title: "Everything they asked for is in the catalog",
            body: "Nobody asked for anything else in these days with these filters. Try a longer period.",
          }
        : null,
    lead: lead(wants, rows),
    figures: [
      { label: "Asked for", value: plural(rows.length, "thing"), note: `${plural(wants.length, "time")}, by ${plural(new Set(wants.map(({ account }) => accountKey(account))).size, "account")}` },
      { label: "Not quoted", value: plural(missed, "time"), note: missed > 0 ? "Sales that went somewhere else, or are still open" : "Everything was bought in" },
      {
        label: "Bought in",
        value: money(sumMoney(bought.map(({ special }) => special!.extended))),
        note: bought.length > 0 ? plural(bought.length, "special order") : "No special orders",
      },
    ],
    sections: [wantedSection(rows, wants.length), specialSection(bought), accountSection(scope, wants)],
    notes: [
      "Counted from lines that nothing in the catalog matched, on quotes and on requests still to be quoted. Lines a person left off a quote for another reason are not in here.",
    ],
  };
}
