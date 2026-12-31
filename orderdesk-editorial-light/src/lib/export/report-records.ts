import { BRANCH_BY_ID, PEOPLE, PERSON_BY_ID } from "@/data/company";
import { FIRST_LIVE_QUOTE_NUMBER } from "@/lib/desk";
import { LEDGER_DEFAULTS, ledgerRows, NO_ACCOUNT, type LedgerFilters } from "@/lib/export/ledger";
import { inSpan, spanOf, type Span } from "@/lib/export/period";
import { isoDay } from "@/lib/format";
import type { BranchId, CategoryId, Customer, PriceException, Quote, Uom } from "@/lib/types";

/**
 * What the reports read, as plain records, and the part of it one report is
 * about. Nothing here knows about the screen or the store.
 */

export interface Party {
  /** Null for a sale to nobody on file. */
  id: string | null;
  name: string;
}

export interface RequestRecord {
  id: string;
  title: string;
  receivedAt: string;
  /** Name of the person whose queue it is in. */
  rep: string;
  branch: BranchId;
  account: Party;
  /**
   * todo and waiting are still to be quoted: the next move is the desk's, or a
   * manager's. no-parts asks for nothing we could quote, and nobody has said so
   * yet. aside is the same after somebody has.
   */
  standing: "todo" | "waiting" | "quoted" | "no-parts" | "aside";
  /** Where to open it. Requests pasted into this browser have no address of their own. */
  href?: string;
}

/** Someone wanted to sell under the floor. This is what for, and what came of it. */
export interface AskRecord {
  id: string;
  /** The quote it ended up on, once there is one. */
  quoteId: string | null;
  account: Party;
  branch: BranchId;
  mpn: string;
  description: string;
  category: CategoryId;
  qty: number;
  uom: Uom;
  floorPrice: number;
  exception: PriceException;
}

export interface Records {
  quotes: Quote[];
  /** The revision a customer still has, by quote id, where the one that replaces it has not gone out. */
  inHand: Record<string, Quote>;
  requests: RequestRecord[];
  asks: AskRecord[];
  accounts: Customer[];
}

/** Every choice on the reports page, as it stands in the address bar. */
export const REPORT_DEFAULTS = {
  report: "desk",
  period: "30",
  branch: "",
  rep: "",
  account: "",
  /** Audit trail only: which kind of entry. */
  kind: "",
  /** Account review only: "customer" for the copy that can be left behind. */
  copy: "",
};
export type ReportFilters = typeof REPORT_DEFAULTS;

/** The records one report is about. */
export interface Scope {
  filters: ReportFilters;
  now: Date;
  span: Span;
  /** Approved in these days, newest first. The same quotes the ledger shows for these filters. */
  quotes: Quote[];
  /** Came in during these days, newest first. */
  requests: RequestRecord[];
  asks: AskRecord[];
  /** The same for as many days right before, or null when the records do not go back that far. */
  before: Pick<Scope, "quotes" | "requests"> & { span: { from: string; to: string } } | null;
}

export const personName = (id: string): string => PERSON_BY_ID[id]?.name ?? id;
export const personId = (name: string): string => PEOPLE.find((person) => person.name === name)?.id ?? name;
export const accountKey = ({ id }: Party): string => id ?? NO_ACCOUNT;

/** The ledger's own filters for a report's choices. */
export const ledgerFilters = ({ period, branch, rep, account }: ReportFilters): LedgerFilters => ({
  ...LEDGER_DEFAULTS,
  period: period === "all" ? "" : period,
  branch,
  rep,
  account,
});

/** Do these records start before that day, so that a quiet week is a quiet week and not a missing one? */
function reachesBack({ quotes, requests }: Records, day: string): boolean {
  const starts = [...quotes, ...requests].map(({ receivedAt }) => receivedAt).sort();
  return starts.length > 0 && isoDay(new Date(starts[0])) <= day;
}

export function scopeOf(records: Records, filters: ReportFilters, now: Date): Scope {
  const span = spanOf(filters.period, now);
  const ours = (branch: BranchId, person: string, account: Party) =>
    (!filters.branch || branch === filters.branch) &&
    (!filters.rep || person === personName(filters.rep)) &&
    (!filters.account || accountKey(account) === filters.account);
  const requests = records.requests
    .filter(({ branch, rep, account }) => ours(branch, rep, account))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const received = (days: Pick<Span, "from" | "to">) => requests.filter(({ receivedAt }) => inSpan(receivedAt, days));
  const anyTime = { ...ledgerFilters(filters), period: "" };

  return {
    filters,
    now,
    span,
    quotes: ledgerRows(records.quotes, ledgerFilters(filters), now),
    requests: received(span),
    asks: records.asks.filter(
      ({ branch, account, exception }) => ours(branch, exception.askedBy, account) && inSpan(exception.askedAt, span),
    ),
    before:
      span.before && reachesBack(records, span.before.from)
        ? {
            span: span.before,
            quotes: ledgerRows(records.quotes, anyTime, now).filter(({ createdAt }) => inSpan(createdAt, span.before!)),
            requests: received(span.before),
          }
        : null,
  };
}

/** Where in the ledger to see these quotes. More filters narrow it further. */
export function inLedger({ filters }: Scope, more: Partial<LedgerFilters> = {}): string {
  const wanted = { ...ledgerFilters(filters), ...more };
  const query = new URLSearchParams(
    Object.entries(wanted).filter(([key, value]) => value !== LEDGER_DEFAULTS[key as keyof LedgerFilters]),
  ).toString();
  return `/quotes${query && `?${query}`}`;
}

/** The filters in words. */
export function scopeWords({ branch, rep, account }: ReportFilters, accountName: string | null): string {
  if (!branch && !rep && !account) return "All branches and reps";
  return [
    account && (accountName ?? account),
    branch ? (BRANCH_BY_ID[branch as BranchId]?.city ?? branch) : !account && "All branches",
    rep && personName(rep),
  ]
    .filter(Boolean)
    .join(", ");
}

/** Quotes that came with the demo are numbered below the first one made here. */
export const isSample = ({ id }: Pick<Quote, "id">): boolean => Number(id.slice(2)) < FIRST_LIVE_QUOTE_NUMBER;

export const SAMPLE_NOTE = `Sample data. This company, its customers and every quote numbered below Q-${FIRST_LIVE_QUOTE_NUMBER} are made up.`;

/** Rows sorted into groups, in the order each group first comes up. */
export function grouped<Row>(rows: Row[], keyOf: (row: Row) => string): [key: string, rows: Row[]][] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return [...groups];
}
