import { BRANCH_BY_ID, BRANCHES } from "@/data/company";
import { ledgerTotals } from "@/lib/export/ledger";
import { lostBecause } from "@/lib/export/lost";
import { spanShort } from "@/lib/export/period";
import {
  dollars,
  middleOf,
  number,
  quoteList,
  said,
  sentence,
  share,
  table,
  wait,
  waited,
  words,
  work,
  type Column,
  type Report,
  type Section,
} from "@/lib/export/report-model";
import { grouped, inLedger, personId, type RequestRecord, type Scope } from "@/lib/export/report-records";
import { clockTime, count, daysBetween, decimal, duration, money, plural } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import { isWon, measureDesk, median } from "@/lib/roi-measure";
import type { Quote, QuoteEvent } from "@/lib/types";

/** Desk summary: what came in, what went out, and how fast. */

interface Tally {
  quotes: number;
  sales: number;
  margin: number;
  kept: number;
  won: number;
  wonSales: number;
  /** Middle values: half the quotes took less. */
  minutes: number;
  seconds: number;
}

function tally(quotes: Quote[]): Tally {
  const totals = ledgerTotals(quotes);
  const won = ledgerTotals(quotes.filter(isWon));
  const middle = measureDesk(quotes);
  return {
    quotes: quotes.length,
    sales: totals.subtotal,
    margin: totals.marginPct,
    kept: totals.kept,
    won: won.quotes,
    wonSales: won.subtotal,
    minutes: middle?.turnaround ?? 0,
    seconds: middle?.secondsMiddle ?? 0,
  };
}

interface Part extends Tally {
  label: string;
  /** The branch someone works at, when a table of its own would only repeat the numbers. */
  branch?: string;
  href: string;
  wonHref: string;
}

function parts(scope: Scope, key: "rep" | "branch", groups: { id: string; label: string; quotes: Quote[] }[]): Part[] {
  return groups
    .filter(({ quotes }) => quotes.length > 0)
    .map(({ id, label, quotes }) => ({
      ...tally(quotes),
      label,
      href: inLedger(scope, { [key]: id }),
      wonHref: inLedger(scope, { [key]: id, status: "won" }),
    }))
    .sort((a, b) => b.sales - a.sales);
}

const partColumns = (header: string, all: Tally, withBranch = false): Column<Part>[] => [
  {
    header,
    share: 1.7,
    cell: (p) => words(p.label, { href: p.href, under: p.branch }),
    csv: withBranch
      ? [
          { header, value: (p) => p.label },
          { header: "Branch", value: (p) => p.branch },
        ]
      : undefined,
  },
  { header: "Quotes", share: 0.8, right: true, cell: (p) => number(p.quotes), total: number(all.quotes) },
  { header: "Quoted", share: 1.3, right: true, cell: (p) => dollars(p.sales), total: dollars(all.sales) },
  { header: "Won", share: 0.6, right: true, cell: (p) => number(p.won, p.won > 0 ? { href: p.wonHref } : {}), total: number(all.won) },
  { header: "Won for", share: 1.3, right: true, cell: (p) => dollars(p.wonSales), total: dollars(all.wonSales) },
  { header: "Margin", share: 0.8, right: true, cell: (p) => share(p.margin), total: share(all.margin), csv: [{ header: "Margin %", value: (p) => share(p.margin).raw }] },
  { header: "Answered in", share: 1.2, right: true, cell: (p) => wait(p.minutes), total: wait(all.minutes), csv: [{ header: "Answered in, minutes", value: (p) => wait(p.minutes).raw }] },
  { header: "Work on each", share: 1.3, right: true, cell: (p) => work(p.seconds), total: work(all.seconds), csv: [{ header: "Work on each, seconds", value: (p) => work(p.seconds).raw }] },
];

const TIMES = "Times are the middle ones: half the quotes took less.";

/** By rep and by branch. One table does for both where every branch has one rep, who quotes for no other. */
function whoAndWhere(scope: Scope, all: Tally, reps: Part[]): Section[] {
  const { quotes } = scope;
  const empty = "No quotes in these days.";
  const cityOf = (rep: string) => [...new Set(quotes.filter(({ approval }) => approval.by === rep).map(({ branch }) => BRANCH_BY_ID[branch].city))];
  const cities = reps.map(({ label }) => cityOf(label));
  if (reps.length > 1 && cities.every(({ length }) => length === 1) && new Set(cities.flat()).size === reps.length) {
    const rows = reps.map((rep, i) => ({ ...rep, branch: cities[i][0] }));
    return [
      {
        title: "By rep and branch",
        note: TIMES,
        table: table({ name: "By rep and branch", rows, empty, columns: partColumns("Rep", all, true) }),
      },
    ];
  }
  const branches = parts(
    scope,
    "branch",
    BRANCHES.map(({ id, city }) => ({ id, label: city, quotes: quotes.filter(({ branch }) => branch === id) })),
  );
  return [
    { title: "By rep", note: TIMES, table: table({ name: "By rep", rows: reps, empty, columns: partColumns("Rep", all) }) },
    { title: "By branch", table: table({ name: "By branch", rows: branches, empty, columns: partColumns("Branch", all) }) },
  ];
}

/* ------------------------------------------------------------------ */
/* Against the days before                                             */
/* ------------------------------------------------------------------ */

/** "3 more", "2 fewer", "the same" */
const differs = (by: number, say: (size: number) => string, more: string, less: string): string =>
  say(Math.abs(by)) === say(0) ? "The same" : `${say(Math.abs(by))} ${by > 0 ? more : less}`;

function against({ span, before, requests, quotes }: Scope): Section[] {
  if (!before || before.quotes.length === 0) return [];
  const [now, then] = [tally(quotes), tally(before.quotes)];
  const rows = [
    { what: "Requests in", now: number(asked(requests).length), then: number(asked(before.requests).length), change: differs(asked(requests).length - asked(before.requests).length, count, "more", "fewer") },
    { what: "Quotes approved", now: number(now.quotes), then: number(then.quotes), change: differs(now.quotes - then.quotes, count, "more", "fewer") },
    { what: "Quoted", now: dollars(now.sales), then: dollars(then.sales), change: differs(now.sales - then.sales, money, "more", "less") },
    { what: "Time to answer", now: wait(now.minutes), then: wait(then.minutes), change: differs(now.minutes - then.minutes, waited, "slower", "faster") },
    { what: "Work on each", now: work(now.seconds), then: work(then.seconds), change: differs(now.seconds - then.seconds, duration, "more", "less") },
    { what: "Margin", now: share(now.margin), then: share(then.margin), change: differs((now.margin - then.margin) * 100, (points) => `${decimal(points)} points`, "higher", "lower") },
    { what: "Margin kept at the floor", now: dollars(now.kept), then: dollars(then.kept), change: differs(now.kept - then.kept, money, "more", "less") },
  ];
  return [
    {
      title: "Compared with the days before",
      note: "Won quotes are left out, because the earlier ones have had longer to be won.",
      table: table({
        name: "Compared with the days before",
        rows,
        empty: "",
        columns: [
          { header: "What", share: 2, cell: (row) => words(row.what) },
          { header: spanShort(span), share: 1.4, right: true, cell: (row) => row.now },
          { header: spanShort(before.span), share: 1.4, right: true, cell: (row) => row.then },
          { header: "Change", share: 1.4, right: true, cell: (row) => words(row.change) },
        ],
      }),
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Requests                                                            */
/* ------------------------------------------------------------------ */

/** Messages that asked for something. Thank-you notes and invoice questions do not count. */
const asked = (requests: RequestRecord[]) =>
  requests.filter(({ standing }) => standing !== "aside" && standing !== "no-parts");

const hourName = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? "AM" : "PM"}`;

/** Fewer than this, and a chart would show who happened to write and not a pattern. */
const ENOUGH_FOR_A_PATTERN = 10;

function arrivals(requests: RequestRecord[]): Section[] {
  if (requests.length < ENOUGH_FOR_A_PATTERN) return [];
  const times = requests.map(({ receivedAt }) => new Date(receivedAt));
  const hours = times.map((time) => time.getHours());
  const first = Math.min(...hours);
  const points = Array.from({ length: Math.max(...hours) - first + 1 }, (_, i) => ({
    short: hourName(first + i),
    long: `${hourName(first + i)} to ${hourName(first + i + 1)}`,
    value: hours.filter((hour) => hour === first + i).length,
  }));
  const middle = median(times.map((time) => time.getHours() * 60 + time.getMinutes()));
  return [
    {
      title: "When requests come in",
      note: `Half of them were in by ${clockTime(new Date(2000, 0, 1, 0, Math.floor(middle)))}.`,
      chart: { name: "Requests", points, format: count, labelled: true },
      table: table({
        name: "Requests by hour",
        rows: points,
        empty: "",
        columns: [
          { header: "Received", cell: ({ long }) => words(long), share: 2 },
          { header: "Requests", right: true, cell: ({ value }) => number(value), total: number(requests.length) },
        ],
      }),
    },
  ];
}

/** The oldest ones. The inbox and the CSV have the rest. */
const ENOUGH_TO_CHASE = 10;

/** "11 to do, 3 waiting on a manager". The words of the inbox, so the two can be laid side by side. */
function whoseMove(open: RequestRecord[]): string {
  const waiting = open.filter(({ standing }) => standing === "waiting").length;
  if (waiting === 0) return "";
  const todo = open.length - waiting;
  const wait = `${todo > 0 ? count(waiting) : "all"} waiting on a manager`;
  return todo > 0 ? `${count(todo)} to do, ${wait}` : wait;
}

/** Why this number and the one beside Inbox differ. */
function besideTheInbox(open: RequestRecord[], noParts: number): string | undefined {
  const move = whoseMove(open);
  const split = move ? `${move[0].toUpperCase()}${move.slice(1)}. ` : "";
  const extra = noParts > 0 ? `also counts ${plural(noParts, "message")} that ${noParts === 1 ? "asks" : "ask"} for no parts, and ` : "";
  return open.length + noParts > 0 ? `${split}The inbox ${extra}shows each rep only their own.` : undefined;
}

function stillToQuote(open: RequestRecord[], noParts: number, now: Date): Section {
  const oldestFirst = [...open].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  const minutes = ({ receivedAt }: RequestRecord) => Math.max(0, (now.getTime() - Date.parse(receivedAt)) / 60_000);
  return {
    title: "Still to be quoted",
    note: besideTheInbox(open, noParts),
    table: table({
      name: "Still to be quoted",
      rows: oldestFirst,
      room: ENOUGH_TO_CHASE,
      empty: "Nothing. Every request from these days has its quote.",
      columns: [
        { header: "Request", share: 2.4, cell: ({ title, href }) => words(title, { href }) },
        { header: "Account", share: 2, cell: ({ account }) => words(account.name) },
        { header: "With", share: 1.6, cell: ({ rep }) => words(rep) },
        {
          header: "Waiting for",
          share: 1.1,
          right: true,
          cell: (request) => wait(minutes(request)),
          csv: [
            { header: "Received", value: ({ receivedAt }) => receivedAt },
            { header: "Waiting, minutes", value: (request) => Math.round(minutes(request)) },
          ],
        },
      ],
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Lost                                                                */
/* ------------------------------------------------------------------ */

const lostEvent = ({ events }: Quote): QuoteEvent | undefined => events.findLast(({ kind }) => kind === "lost");

function whyLost(lost: Quote[]) {
  return grouped(lost, (quote) => lostBecause(lostEvent(quote)?.note).reason)
    .map(([reason, quotes]) => ({
      reason,
      quotes,
      worth: ledgerTotals(quotes).subtotal,
      remarks: [...new Set(quotes.map((quote) => lostBecause(lostEvent(quote)?.note).words).filter(Boolean))],
    }))
    .sort((a, b) => b.quotes.length - a.quotes.length || b.worth - a.worth);
}

function lostSection(reasons: ReturnType<typeof whyLost>, lost: Quote[]): Section {
  return {
    title: "Why quotes were lost",
    table: table({
      name: "Why quotes were lost",
      rows: reasons,
      empty: "No quote from these days has been lost so far.",
      columns: [
        { header: "Reason", share: 1.6, cell: (row) => words(row.reason) },
        { header: "Quotes", share: 0.6, right: true, cell: (row) => number(row.quotes.length), total: number(lost.length) },
        { header: "Worth", share: 1, right: true, cell: (row) => dollars(row.worth), total: dollars(ledgerTotals(lost).subtotal) },
        {
          header: "What was said",
          share: 2.4,
          cell: ({ remarks }) => said(remarks.slice(0, 3).map(sentence).join("\n")),
          csv: [{ header: "What was said", value: ({ remarks }) => remarks.map(sentence).join(" ") }],
        },
        { header: "Which ones", share: 1.6, cell: (row) => quoteList(row.quotes.map(({ id }) => id)) },
      ],
    }),
  };
}

/* ------------------------------------------------------------------ */

function lead(scope: Scope, all: Tally, reps: Part[], open: RequestRecord[], reasons: ReturnType<typeof whyLost>): string {
  const { requests, before, now } = scope;
  const sentences = [
    `${plural(asked(requests).length, "request")} came in and ${plural(all.quotes, "quote")} went out.`,
  ];
  if (before && before.quotes.length > 0 && all.quotes > 0) {
    const then = tally(before.quotes).minutes;
    if (waited(then) !== waited(all.minutes)) {
      sentences.push(
        `Half of them were answered within ${waited(all.minutes)}, ${all.minutes < then ? "down" : "up"} from ${waited(then)} in the days before.`,
      );
    }
  }
  if (reps.length > 1) sentences.push(`${reps[0].label} quoted the most, ${money(reps[0].sales)}.`);
  const [top, next] = reasons;
  if (top && top.quotes.length > 1 && top.quotes.length > (next?.quotes.length ?? 0)) {
    sentences.push(`“${top.reason}” was the most common reason for losing a quote.`);
  }
  if (open.length > 0) {
    const oldest = open.reduce((a, b) => (a.receivedAt < b.receivedAt ? a : b));
    const days = daysBetween(oldest.receivedAt, now);
    const since = days === 0 ? `today at ${clockTime(oldest.receivedAt)}` : days === 1 ? "yesterday" : `${plural(days, "day")} ago`;
    sentences.push(
      open.length === 1
        ? `One request still needs a quote. It came in ${since}.`
        : `${plural(open.length, "request")} still need a quote${whoseMove(open) && `: ${whoseMove(open)}`}. The oldest came in ${since}.`,
    );
  }
  return sentences.join(" ");
}

export function deskSummary(scope: Scope): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const { quotes, requests, now } = scope;
  const all = tally(quotes);
  const open = requests.filter(({ standing }) => standing === "todo" || standing === "waiting");
  const noParts = requests.filter(({ standing }) => standing === "no-parts").length;
  const others = requests.length - asked(requests).length;
  const lost = quotes.filter((quote) => quoteStatus(quote, now) === "lost");
  const reasons = whyLost(lost);
  const reps = parts(scope, "rep", grouped(quotes, ({ approval }) => approval.by).map(([name, own]) => ({ id: personId(name), label: name, quotes: own })));

  return {
    empty:
      quotes.length === 0 && asked(requests).length === 0
        ? { title: "Nothing came in and nothing went out", body: "There are no requests and no quotes for these days with these filters." }
        : null,
    lead: lead(scope, all, reps, open, reasons),
    figures: [
      {
        label: "Requests in",
        value: count(asked(requests).length),
        note: open.length > 0 ? `${count(open.length)} still to be quoted` : asked(requests).length > 0 ? "All quoted" : undefined,
      },
      { label: "Quoted", value: money(all.sales), note: `${plural(all.quotes, "quote")}, before freight and tax` },
      {
        label: "Won so far",
        value: money(all.wonSales),
        note: `${count(all.won)} won, ${count(lost.length)} lost, ${count(all.quotes - all.won - lost.length)} undecided`,
      },
      all.quotes > 0
        ? { label: "Time to answer", value: waited(all.minutes), note: middleOf(all.quotes, duration(all.seconds)) }
        : { label: "Time to answer", value: "n/a", note: "No quotes in these days" },
    ],
    sections: [
      ...against(scope),
      ...whoAndWhere(scope, all, reps),
      ...arrivals(asked(requests)),
      lostSection(reasons, lost),
      stillToQuote(open, noParts, now),
    ],
    notes: [
      "A request counts on the day it came in and a quote on the day it was approved. Won, lost and undecided are as of today.",
      "Work is the time spent on an order, from one action to the next. A gap of more than two minutes counts as two.",
      ...(others > 0 ? [`${plural(others, "other message")} came in that asked for nothing we could quote.`] : []),
    ],
  };
}
