import { BRANCH_BY_ID } from "@/data/company";
import { inSpan } from "@/lib/export/period";
import { floorPriceOf } from "@/lib/export/report-margin";
import { table, words, type Report } from "@/lib/export/report-model";
import {
  accountKey,
  personName,
  type AskRecord,
  type Party,
  type Records,
  type ReportFilters,
  type Scope,
} from "@/lib/export/report-records";
import { clockTime, count, isoDay, money, plural, quantity, shortDate, unitMoney } from "@/lib/format";
import { isLiveRelease } from "@/lib/quotes";
import type { BranchId, Quote, QuoteEventKind, QuoteLine } from "@/lib/types";
import { filedBy, versionAt, versionHref, versionsOf } from "@/lib/versions";

/** Audit trail: every approval, exception, revision, outcome and ERP file, with who and when. */

/** A file saved by hand and an order the live connection took are filed as one kind of event, and are not the same thing. */
type EntryKind = QuoteEventKind | "taken" | "asked" | "allowed" | "declined";

const WHAT: Record<EntryKind, string> = {
  approved: "Approved the quote",
  revised: "Approved a revision",
  sent: "Sent it to the customer",
  won: "Marked it as won",
  lost: "Marked it as lost",
  released: "Made the ERP file",
  taken: "Sent it to the ERP",
  asked: "Asked to go under the floor",
  allowed: "Allowed a price under the floor",
  declined: "Turned down a price under the floor",
};

/** The kinds as a person would ask for them. */
export const ENTRY_KINDS: { value: string; label: string; kinds: EntryKind[] }[] = [
  { value: "approvals", label: "Approvals and revisions", kinds: ["approved", "revised"] },
  { value: "floor", label: "Prices under the floor", kinds: ["asked", "allowed", "declined"] },
  { value: "sent", label: "Sent", kinds: ["sent"] },
  { value: "outcomes", label: "Won and lost", kinds: ["won", "lost"] },
  { value: "erp", label: "To the ERP", kinds: ["released", "taken"] },
];

export interface Entry {
  at: string;
  kind: EntryKind;
  by: string;
  account: Party;
  branch: BranchId;
  /** Quote or request number. */
  about: string;
  href?: string;
  detail: string;
}

function fromQuote(quote: Quote, earlier: Quote[] | undefined): Entry[] {
  const about = { account: { id: quote.customer.id, name: quote.customer.name }, branch: quote.branch, about: quote.id };
  const versions = versionsOf(quote, earlier);
  return quote.events.map((event) => {
    const revision = filedBy(event, quote);
    const version = revision && versionAt(versions, revision);
    const sum = version ? `${plural(version.lines.length, "line")}, ${money(version.totals.total)}` : "Its sum was not kept";
    return {
      ...about,
      at: event.at,
      kind: event.kind === "released" && isLiveRelease(event) ? "taken" : event.kind,
      by: event.by,
      detail: revision ? sum : (event.note ?? ""),
      href: versionHref(quote, version || quote),
    };
  });
}

/** "12 EA of EMT-100 at $14.37" */
const offer = ({ qty, uom, mpn }: Pick<QuoteLine, "qty" | "uom" | "mpn">, price: number): string =>
  `${quantity(qty)} ${uom} of ${mpn} at ${unitMoney(price)}`;

function fromAsk(ask: AskRecord): Entry[] {
  const { exception, account, branch, floorPrice, quoteId, id } = ask;
  const about = { account, branch, about: quoteId ?? id.split(":")[0], href: quoteId ? `/quotes/${quoteId}` : undefined };
  const { askedAt, askedBy, reason, price, granted, status, decidedAt, decidedBy, note } = exception;
  const asked: Entry = {
    ...about,
    at: askedAt,
    kind: "asked",
    by: askedBy,
    detail: `${offer(ask, price)}, floor ${unitMoney(floorPrice)}. ${reason}`,
  };
  if (status === "waiting" || !decidedAt || !decidedBy) return [asked];
  return [
    asked,
    {
      ...about,
      at: decidedAt,
      kind: status === "approved" ? "allowed" : "declined",
      by: decidedBy,
      detail: [offer(ask, status === "approved" ? (granted ?? price) : price), note].filter(Boolean).join(". "),
    },
  ];
}

/** Exceptions on quotes whose request is not in this browser: the quote itself still says who allowed them. */
function fromLines(quote: Quote, asks: AskRecord[]): Entry[] {
  const known = new Set(asks.filter(({ quoteId }) => quoteId === quote.id).map(({ mpn }) => mpn));
  return quote.lines
    .filter(({ exception, mpn }) => exception && !known.has(mpn))
    .map((line) => ({
      at: quote.createdAt,
      kind: "allowed",
      by: line.exception!.approvedBy,
      account: { id: quote.customer.id, name: quote.customer.name },
      branch: quote.branch,
      about: quote.id,
      href: `/quotes/${quote.id}`,
      detail: `${offer(line, line.unitPrice)}, floor ${unitMoney(floorPriceOf(line))}. ${line.exception!.reason}`,
    }));
}

/** Everything on record, newest first. */
export function auditEntries({ quotes, earlier, asks }: Pick<Records, "quotes" | "earlier" | "asks">): Entry[] {
  const onQuotes = quotes.flatMap((quote) => [...fromQuote(quote, earlier[quote.id]), ...fromLines(quote, asks)]);
  return [...onQuotes, ...asks.flatMap(fromAsk)].sort((a, b) => b.at.localeCompare(a.at));
}

/** The day something happened decides, not the day the quote was approved. */
export function entriesFor(entries: Entry[], filters: ReportFilters, span: Scope["span"]): Entry[] {
  const kinds = ENTRY_KINDS.find(({ value }) => value === filters.kind)?.kinds;
  return entries.filter(
    ({ at, kind, by, branch, account }) =>
      inSpan(at, span) &&
      (!kinds || kinds.includes(kind)) &&
      (!filters.rep || by === personName(filters.rep)) &&
      (!filters.branch || branch === filters.branch) &&
      (!filters.account || accountKey(account) === filters.account),
  );
}

export function auditTrail(scope: Scope, records: Records): Pick<Report, "lead" | "figures" | "sections" | "notes" | "empty"> {
  const entries = entriesFor(auditEntries(records), scope.filters, scope.span);
  const of = (value: string) => {
    const { kinds } = ENTRY_KINDS.find((group) => group.value === value)!;
    return entries.filter(({ kind }) => kinds.includes(kind)).length;
  };
  const people = new Set(entries.map(({ by }) => by)).size;
  return {
    empty:
      entries.length === 0
        ? { title: "Nothing on record", body: "Nobody approved, sent, decided or exported anything in these days with these filters." }
        : null,
    lead: `${plural(entries.length, "entry", "entries")} by ${plural(people, "person", "people")}. Each one was written down as it happened and stays on file.`,
    figures: scope.filters.kind
      ? []
      : [
          { label: "Approvals", value: count(of("approvals")), note: "Revisions included" },
          { label: "Prices under the floor", value: count(of("floor")), note: "Asked, allowed or turned down" },
          { label: "Sent, won and lost", value: count(of("sent") + of("outcomes")) },
          { label: "To the ERP", value: count(of("erp")) },
        ],
    sections: [
      {
        title: "Newest first",
        table: table({
          name: "Audit trail",
          rows: entries,
          empty: "",
          columns: [
            {
              header: "When",
              share: 0.95,
              cell: ({ at }) => words(shortDate(at), { under: clockTime(at) }),
              csv: [
                { header: "Date", value: ({ at }) => isoDay(new Date(at)) },
                { header: "Time", value: ({ at }) => clockTime(at) },
                { header: "Moment (UTC)", value: ({ at }) => at },
              ],
            },
            { header: "Who", share: 1.55, cell: ({ by }) => words(by) },
            { header: "What", share: 1.95, cell: ({ kind }) => words(WHAT[kind]) },
            {
              header: "Which",
              share: 2.35,
              cell: ({ about, href, account }) => words(about, { href, under: account.name }),
              csv: [
                { header: "Quote or request", value: ({ about }) => about },
                { header: "Account no.", value: ({ account }) => account.id },
                { header: "Account", value: ({ account }) => account.name },
                { header: "Branch", value: ({ branch }) => BRANCH_BY_ID[branch].city },
              ],
            },
            { header: "Details", share: 2.5, cell: ({ detail }) => words(detail) },
          ],
        }),
      },
    ],
    notes: [
      "Times are local to the desk. The CSV also has them in UTC.",
      "Someone's name stands for whoever was signed in. In this demo anyone can switch between people.",
    ],
  };
}
