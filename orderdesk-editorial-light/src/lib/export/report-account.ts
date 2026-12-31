import { BRANCH_BY_ID } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { orderPo } from "@/lib/export/acceptance";
import { ledgerTotals } from "@/lib/export/ledger";
import {
  day,
  dollars,
  each,
  howMany,
  number,
  said,
  table,
  timeToAnswer,
  untimedNote,
  words,
  type Cell,
  type Figure,
  type Report,
  type Section,
} from "@/lib/export/report-model";
import { wantsIn } from "@/lib/export/report-not-carried";
import { grouped, scopeOf, type Party, type Records, type ReportFilters, type Scope } from "@/lib/export/report-records";
import { fillings } from "@/lib/export/report-short";
import { toBringUp } from "@/lib/export/report-visit";
import { count, duration, longDate, money, percent, plural } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import { isWon, measureDesk } from "@/lib/roi-measure";
import { sentCounts } from "@/lib/sent";
import type { Quote, QuoteLine } from "@/lib/types";

/**
 * Account review: one account on one page, to read in the truck. The customer's
 * copy is made of quotes they have seen, and leaves out margin, account notes
 * and what to bring up.
 */

/** The account asked for, or else the one that was quoted the most in these days. */
export function accountShown(records: Records, filters: ReportFilters, now: Date): Party | null {
  const names = new Map<string, string>([
    ...records.accounts.map(({ id, name }) => [id, name] as const),
    ...records.quotes.flatMap(({ customer }) => (customer.id ? [[customer.id, customer.name] as const] : [])),
  ]);
  if (names.has(filters.account)) return { id: filters.account, name: names.get(filters.account)! };
  const inPeriod = scopeOf(records, { ...filters, account: "", branch: "", rep: "" }, now).quotes;
  const withAccount = (quotes: Quote[]) => quotes.filter(({ customer }) => customer.id !== null);
  const quoted = grouped(withAccount(inPeriod.length > 0 ? inPeriod : records.quotes), ({ customer }) => customer.id!)
    .map(([id, quotes]) => ({ id, sales: ledgerTotals(quotes).subtotal }))
    .sort((a, b) => b.sales - a.sales);
  const id = quoted[0]?.id ?? records.accounts[0]?.id;
  return id ? { id, name: names.get(id)! } : null;
}

/** How much of each part is shown. */
export interface Room {
  points: number;
  open: number;
  half: number;
}

/** From all of it to the least that is any use, so that the fullest one that fits on a page can be taken. */
export const ROOMS: Room[] = [
  { points: 6, open: 5, half: 5 },
  { points: 6, open: 5, half: 4 },
  { points: 6, open: 5, half: 3 },
  { points: 6, open: 4, half: 3 },
  { points: 5, open: 4, half: 3 },
  { points: 5, open: 3, half: 3 },
  { points: 4, open: 3, half: 3 },
  { points: 3, open: 3, half: 2 },
  { points: 3, open: 2, half: 2 },
];

const openNow = (quotes: Quote[], now: Date, forCustomer: boolean) =>
  quotes
    .filter((quote) => (forCustomer ? ["sent"] : ["open", "sent"]).includes(quoteStatus(quote, now)))
    .sort((a, b) => a.validUntil.localeCompare(b.validUntil));

const openSection = (open: Quote[], now: Date, room: number): Section => ({
  title: "Open quotes",
  table: table({
    name: "Open quotes",
    rows: open,
    room,
    empty: "None are waiting for an answer.",
    columns: [
      { header: "Quote", share: 0.8, cell: ({ id }) => words(id, { href: `/quotes/${id}` }) },
      {
        header: "For",
        share: 2.6,
        cell: (quote) => words(`${quote.job ?? quote.sourceTitle}${quoteStatus(quote, now) === "open" ? ", not sent yet" : ""}`),
      },
      { header: "Asked by", share: 1.4, cell: ({ contact }) => words(contact) },
      { header: "Quoted", share: 0.8, cell: ({ createdAt }) => day(createdAt) },
      { header: "Good through", share: 1, cell: ({ validUntil }) => day(validUntil) },
      { header: "Total", share: 1, right: true, cell: ({ totals }) => dollars(totals.total), total: dollars(ledgerTotals(open).total) },
    ],
  }),
});

function askedMost(quotes: Quote[], room: number): Section {
  // Newest first, so the first line of a group has the latest price.
  const lines = quotes.flatMap((quote) => quote.lines);
  const items = grouped(lines, ({ brand, mpn }) => `${brand} ${mpn}`)
    .map(([name, own]) => ({ name, times: own.length, qty: own.reduce((sum, { qty }) => sum + qty, 0), last: own[0] }))
    .sort((a, b) => b.times - a.times || b.qty * b.last.unitPrice - a.qty * a.last.unitPrice);
  return {
    title: "Asked for most",
    half: true,
    table: table<(typeof items)[number]>({
      name: "Asked for most",
      rows: items,
      room,
      empty: "Nothing was quoted in these days.",
      columns: [
        {
          header: "Item",
          share: 2.3,
          cell: ({ name }) => words(name),
          csv: [
            { header: "Item", value: ({ name }) => name },
            { header: "Description", value: ({ last }) => last.description },
          ],
        },
        { header: "Times", share: 0.7, right: true, cell: ({ times }) => number(times) },
        { header: "Units", share: 0.7, right: true, cell: ({ qty }) => howMany(qty) },
        { header: "Last price", share: 1, right: true, cell: ({ last }) => each(last.unitPrice) },
      ],
    }),
  };
}

const nameOf = ({ brand, mpn }: QuoteLine) => `${brand} ${mpn}`;

interface Miss {
  what: Cell;
  at: string;
  did: string;
}

/** What we did not have for them: not in the catalog, short, or swapped for something else. Newest first. */
function missesIn(quotes: Quote[]): Miss[] {
  const missing = wantsIn(quotes).map(({ text, at, special }): Miss => ({
    what: said(text),
    at,
    did: special ? "Bought it in" : "Not in our catalog",
  }));
  const short = fillings(quotes).flatMap(({ quote, line, filling }): Miss[] => {
    if (filling.how === "substitute") return [{ what: words(filling.asked), at: quote.receivedAt, did: `Quoted ${nameOf(line)}` }];
    if (filling.how === "short") return [{ what: words(nameOf(line)), at: quote.receivedAt, did: `Short, ${plural(filling.days, "day")}` }];
    return [];
  });
  return [...missing, ...short].sort((a, b) => b.at.localeCompare(a.at));
}

const notAsAsked = (misses: Miss[], room: number): Section => ({
  title: "Not quoted as asked",
  half: true,
  table: table({
    name: "Not quoted as asked",
    rows: misses,
    room,
    empty: "Everything was quoted as asked.",
    columns: [
      { header: "Asked for", share: 1.7, cell: ({ what }) => what },
      { header: "What we did", share: 1.6, cell: ({ did }) => words(did) },
      { header: "When", share: 0.6, right: true, cell: ({ at }) => day(at) },
    ],
  }),
});

const orderedSection = (won: Quote[], room: number): Section => ({
  title: "Ordered",
  table: table({
    name: "Ordered",
    rows: won,
    room,
    empty: "No orders from quotes in these days.",
    columns: [
      { header: "Quote", share: 0.8, cell: ({ id }) => words(id, { href: `/quotes/${id}` }) },
      { header: "For", share: 2.6, cell: ({ job, sourceTitle }) => words(job ?? sourceTitle) },
      ...(won.some(orderPo) ? [{ header: "PO number", share: 1.4, cell: (quote: Quote) => words(orderPo(quote)) }] : []),
      { header: "Quoted", share: 0.8, cell: ({ createdAt }) => day(createdAt) },
      { header: "Total", share: 1, right: true, cell: ({ totals }) => dollars(totals.total), total: dollars(ledgerTotals(won).total) },
    ],
  }),
});

/** Who they are and how they pay. The customer's copy names only the account and the branch. */
function facts(account: Party, records: Records, quotes: Quote[], forCustomer: boolean): Figure[] {
  const file = records.accounts.find(({ id }) => id === account.id);
  const latest = quotes[0]?.customer;
  const contact = file?.contacts[0];
  const tier = file?.tier ?? latest?.tier;
  return [
    { label: "Account", value: account.id! },
    { label: "Branch", value: file ? BRANCH_BY_ID[file.branch].city : "" },
    { label: "Terms", value: file?.terms ?? latest?.terms ?? "" },
    { label: "Tier", value: !forCustomer && tier ? TIER_LABEL[tier] : "" },
    { label: "Contact", value: contact ? `${contact.name}, ${contact.phone}` : "" },
    ...(forCustomer ? [] : (file?.flags ?? []).map(({ note }) => ({ label: "On file", value: note }))),
  ].filter(({ value }) => value !== "");
}

/** "Dorsey Mechanical got 3 quotes in these days.", unless some of them are still with us. */
function gotOrApproved(name: string, quotes: Quote[], now: Date): string {
  const { approved, sent } = sentCounts(quotes, now);
  if (approved === 0) return `Nothing was quoted for ${name} in these days.`;
  if (sent === approved) return `${name} got ${plural(approved, "quote")} in these days.`;
  return approved === 1
    ? `One quote for ${name} was approved in these days, and it was not sent.`
    : `${count(approved)} quotes for ${name} were approved in these days, ${sent === 0 ? "none was" : sent === 1 ? "1 was" : `${count(sent)} were`} sent.`;
}

function lead(name: string, quotes: Quote[], open: Quote[], now: Date): string {
  const first = open[0];
  return [
    gotOrApproved(name, quotes, now),
    open.length === 1 && `One quote is open today, worth ${money(first.totals.total)}. It runs out on ${longDate(first.validUntil)}.`,
    open.length > 1 &&
      `${count(open.length)} quotes are open today, worth ${money(ledgerTotals(open).total)}. The first runs out on ${longDate(first.validUntil)}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function accountReview(
  scope: Scope,
  records: Records,
  account: Party,
  forCustomer: boolean,
  room: Room,
): Pick<Report, "lead" | "facts" | "figures" | "points" | "sections" | "notes" | "empty"> {
  const { quotes, now } = scope;
  const all = ledgerTotals(quotes);
  const won = quotes.filter(isWon);
  const desk = measureDesk(quotes);
  const every = records.quotes.filter(({ customer }) => customer.id === account.id);
  const open = openNow(every, now, forCustomer);
  const misses = missesIn(quotes);
  const full = fillings(quotes).filter(({ filling }) => filling.how === "shelf" || filling.how === "transfer").length;
  const asked = full + misses.length;
  const items = forCustomer ? [] : toBringUp(scope, open).slice(0, room.points);

  return {
    empty:
      quotes.length === 0 && scope.requests.length === 0 && open.length === 0
        ? { title: `Nothing from ${account.name}`, body: "They asked for nothing in these days, and no quote is open. Try a longer period." }
        : null,
    lead: lead(account.name, quotes, open, now),
    facts: facts(account, records, every, forCustomer),
    figures: [
      {
        label: "Quoted",
        value: money(all.subtotal),
        note: quotes.length > 0 ? `${plural(all.quotes, "quote")}, before freight and tax` : "No quotes in these days",
      },
      {
        label: "Ordered",
        value: money(ledgerTotals(won).subtotal),
        note: won.length > 0 ? `${count(won.length)} of ${plural(all.quotes, "quote")}` : "No orders so far",
      },
      timeToAnswer(desk, forCustomer || !desk ? undefined : duration(desk.secondsMiddle)),
      forCustomer
        ? {
            label: "Quoted as asked",
            value: percent(full / asked),
            note: asked > 0 ? `${count(full)} of ${plural(asked, "line")}` : undefined,
          }
        : {
            label: "Margin",
            value: percent(quotes.length > 0 ? all.marginPct : NaN),
            note:
              all.kept > 0
                ? `${money(all.kept)} of it kept at the floor`
                : quotes.length > 0
                  ? "Nothing had to be held at the floor"
                  : undefined,
          },
    ],
    points: items.length > 0 ? { title: "To bring up", items } : undefined,
    sections: [
      openSection(open, now, room.open),
      askedMost(quotes, room.half),
      notAsAsked(misses, room.half),
      ...(forCustomer ? [orderedSection(won, room.open)] : []),
    ],
    notes: ["Open quotes are all that are open today. Everything else is about quotes approved in these days.", ...untimedNote(desk)],
  };
}
