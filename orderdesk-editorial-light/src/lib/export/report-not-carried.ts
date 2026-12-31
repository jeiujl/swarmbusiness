import { wantKey, withoutQuantity } from "@/lib/export/asked-for";
import { sumMoney } from "@/lib/export/ledger";
import {
  day,
  dollars,
  howMany,
  listed,
  NAMED,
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

/**
 * Asked for, not carried: what contractors wanted that is not in the catalog.
 * For whoever buys. Only approved quotes count: until then nobody has said
 * whether a line without a match is a part, a remark or a street.
 */

/** One time someone asked for something we do not stock. */
export interface Want {
  account: Party;
  at: string;
  /** The words they used, without the quantity. The item's name when a rep took it down on the phone. */
  text: string;
  quoteId: string;
  /** We bought it in for them. */
  special: QuoteLine | null;
}

const nameOf = ({ brand, mpn }: QuoteLine) => `${brand} ${mpn}`;

/** Of the lines not quoted, only these. One the rep left off, or nobody could make out, may well be on our shelf. */
const notInCatalog = (reason: string) => /not in our catalog/i.test(reason);

const party = ({ customer }: Quote): Party => ({ id: customer.id, name: customer.name });

export const wantsIn = (quotes: Quote[]): Want[] =>
  quotes.flatMap((quote): Want[] => {
    const base = { account: party(quote), at: quote.receivedAt, quoteId: quote.id };
    return [
      ...quote.notQuoted
        .filter(({ reason }) => notInCatalog(reason))
        .map(({ text }) => ({ ...base, text: withoutQuantity(text), special: null })),
      ...quote.lines
        .filter(({ vendor }) => vendor)
        .map((line) => ({ ...base, text: withoutQuantity(line.asWritten) || nameOf(line), special: line })),
    ];
  });

const newestFirst = (a: Want, b: Want) => b.at.localeCompare(a.at);
const names = (wants: Want[]) => [...new Set(wants.map(({ account }) => account.name))];
const quotesOf = (wants: Want[]) => [...new Set(wants.map(({ quoteId }) => quoteId))];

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
      { header: "Asked for", share: 3, cell: ({ text, wants }) => (wants[0].special?.asWritten === "" ? words(text) : said(text)) },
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
  return bought > 0 ? `Bought in ${count(bought)} of ${count(wants.length)}` : "Did not quote it";
}

function specialSection(bought: Want[]): Section {
  const rows = grouped(bought, ({ special }) => nameOf(special!)).map(([name, wants]) => {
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
      empty: "None.",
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
        { header: "Quantity", share: 0.8, right: true, cell: ({ qty }) => howMany(qty) },
        { header: "Quoted at", share: 1.1, right: true, cell: (row) => dollars(row.sales), total: dollars(sales) },
        { header: "Margin", share: 0.8, right: true, cell: ({ margin }) => share(margin), csv: [{ header: "Margin %", value: ({ margin }) => share(margin).raw }] },
        { header: "From", share: 1.6, cell: ({ vendors }) => words(listed(vendors)) },
        { header: "Quotes", share: 1.5, cell: ({ wants }) => quoteList(quotesOf(wants)) },
      ],
    }),
  };
}

const things = (wants: Want[]) => [...new Map(wants.map(({ text }) => [wantKey(text), text])).values()];

/** The first few, each on its own line, and how many more there are. */
const someOf = (texts: string[]): string =>
  texts.length <= NAMED + 1
    ? texts.join("\n")
    : [...texts.slice(0, NAMED), `and ${count(texts.length - NAMED)} more`].join("\n");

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
      {
        header: "What",
        share: 3.2,
        cell: ([, own]) => said(someOf(things(own))),
        csv: [{ header: "What", value: ([, own]) => things(own).join("; ") }],
      },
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
      : `${bought.length === 1 ? "One was bought in as a special order" : `${count(bought.length)} were bought in as special orders`} and quoted at ${money(sumMoney(bought.map(({ special }) => special!.extended)))}.`,
    again.length > 0 && `${again.length === 1 ? "One thing" : plural(again.length, "thing")} came up more than once.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Nothing to show does not mean that nobody asked: a request counts once it is quoted. */
function nothingFound({ quotes, requests }: Scope): NonNullable<Report["empty"]> {
  const open = requests.filter(({ standing }) => standing === "todo" || standing === "waiting").length;
  const toCome =
    open === 0
      ? "Try a longer period."
      : open === 1
        ? "One request from these days is still to be quoted. What it asks for counts after that."
        : `${plural(open, "request")} from these days are still to be quoted. What they ask for counts after that.`;
  if (quotes.length === 0) {
    return { title: "Nothing was quoted in these days", body: `This counts what was asked for once its quote is approved. ${toCome}` };
  }
  const approved =
    quotes.length === 1 ? "One quote was approved in these days, with nothing on it" : `${plural(quotes.length, "quote")} were approved in these days, with nothing on them`;
  return { title: "Everything quoted is in the catalog", body: `${approved} that we do not carry. ${toCome}` };
}

export function notCarried(scope: Scope): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const wants = wantsIn(scope.quotes);
  const rows = wantedMost(wants);
  const bought = wants.filter(({ special }) => special);
  const missed = wants.length - bought.length;
  return {
    empty: wants.length === 0 ? nothingFound(scope) : null,
    lead: lead(wants, rows),
    figures: [
      { label: "Asked for", value: plural(rows.length, "thing"), note: `${plural(wants.length, "time")}, by ${plural(new Set(wants.map(({ account }) => accountKey(account))).size, "account")}` },
      { label: "Not quoted", value: plural(missed, "time"), note: missed > 0 ? "Left off the quote" : "Everything was bought in" },
      {
        label: "Bought in",
        value: money(sumMoney(bought.map(({ special }) => special!.extended))),
        note: bought.length > 0 ? plural(bought.length, "special order") : "No special orders",
      },
    ],
    sections: [
      wantedSection(rows, wants.length),
      ...(bought.length > 0 ? [specialSection(bought)] : []),
      accountSection(scope, wants),
    ],
    notes: [
      "Counted from approved quotes: lines that nothing in the catalog matched, and items bought in from a vendor. Lines a person left off for another reason are not in here, and neither is a request that is still to be quoted.",
    ],
  };
}
