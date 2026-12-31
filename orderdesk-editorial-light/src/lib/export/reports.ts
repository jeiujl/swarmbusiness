import { safeFileName } from "@/lib/export/filenames";
import { spanWords } from "@/lib/export/period";
import { accountReview, accountShown, ROOMS, type Room } from "@/lib/export/report-account";
import { auditTrail } from "@/lib/export/report-audit";
import { deskSummary } from "@/lib/export/report-desk";
import { cutShort, fitsOnePage } from "@/lib/export/report-fit";
import { marginProtection } from "@/lib/export/report-margin";
import type { Report, ReportId } from "@/lib/export/report-model";
import { notCarried } from "@/lib/export/report-not-carried";
import {
  isSample,
  SAMPLE_NOTE,
  scopeOf,
  scopeWords,
  type Records,
  type ReportFilters,
} from "@/lib/export/report-records";
import { shortAndSubstituted } from "@/lib/export/report-short";
import { longDate } from "@/lib/format";
import { inHandOf, versionsOf } from "@/lib/versions";

/** The six reports, in the order an owner would read them on a Monday. */
export const REPORTS: { id: ReportId; title: string; about: string }[] = [
  { id: "desk", title: "Desk summary", about: "What came in, what was sent, how fast" },
  { id: "margin", title: "Margin protection", about: "What the floor stopped and let through" },
  { id: "not-carried", title: "Asked for, not carried", about: "What they want that we do not stock" },
  { id: "short", title: "Short and substituted", about: "What ran out, and what was saved" },
  { id: "account", title: "Account review", about: "One account on one page, for a visit" },
  { id: "audit", title: "Audit trail", about: "Who did what, and when" },
];

/** An address with a report nobody knows opens the first one. */
export const reportFor = (id: string) => REPORTS.find((report) => report.id === id) ?? REPORTS[0];

const BODIES = {
  desk: deskSummary,
  margin: marginProtection,
  "not-carried": notCarried,
  short: shortAndSubstituted,
  audit: auditTrail,
};

const daysOf = ({ from, to }: { from: string | null; to: string }) =>
  from === null ? `up to ${to}` : from === to ? to : `${from} to ${to}`;

/** "Margin protection 2026-12-14 to 2027-01-12" */
export const reportFileName = ({ title, subject, days, forCustomer }: Report): string =>
  safeFileName([subject, subject ? title.toLowerCase() : title, days, forCustomer && "customer copy"].filter(Boolean).join(" "));

/** While the demo's own quotes are on file, every report says that they are made up. */
const withSource = (notes: string[], { quotes }: Records): string[] =>
  quotes.some(isSample) ? [...notes, SAMPLE_NOTE] : notes;

/** Works a report out. The same records and choices always give the same report. */
export function buildReport(records: Records, filters: ReportFilters, now: Date, by: string): Report {
  const { id, title } = reportFor(filters.report);
  const made = `Made ${longDate(now)} by ${by}`;
  if (id === "account") return reviewOf(records, filters, now, made);

  const scope = scopeOf(records, filters, now);
  const body = BODIES[id](scope, records);
  const account = [...records.quotes.map(({ customer }) => customer), ...records.accounts].find(
    (one) => one.id === filters.account || (one.id === null && filters.account === "none"),
  );
  return {
    ...body,
    id,
    title,
    subject: null,
    made,
    period: spanWords(scope.span),
    scope: scopeWords(filters, account?.name ?? null),
    notes: withSource(body.notes, records),
    forCustomer: false,
    days: daysOf(scope.span),
  };
}

/** What an account has seen of us: its quotes in the last revision that went out, and nothing of our own work on them. */
const asTheyKnowIt = (records: Records): Records => ({
  ...records,
  quotes: records.quotes.flatMap((quote) => inHandOf(versionsOf(quote, records.earlier[quote.id])) ?? []),
  requests: [],
});

function reviewOf(records: Records, filters: ReportFilters, now: Date, made: string): Report {
  const account = accountShown(records, filters, now);
  const forCustomer = filters.copy === "customer";
  const shown = forCustomer ? asTheyKnowIt(records) : records;
  const scope = scopeOf(shown, { ...filters, branch: "", rep: "", account: account?.id ?? "" }, now);
  const about = {
    id: "account" as const,
    title: "Account review",
    subject: account?.name ?? null,
    period: spanWords(scope.span),
    scope: "",
    made,
    forCustomer,
    days: daysOf(scope.span),
  };
  if (!account) {
    return {
      ...about,
      lead: "",
      figures: [],
      sections: [],
      notes: [],
      empty: { title: "There are no accounts yet", body: "Accounts come from your customer file, or from the first quote for one." },
    };
  }
  const reviewIn = (room: Room): Report => {
    const body = accountReview(scope, shown, account, forCustomer, room);
    return { ...about, ...body, notes: withSource(body.notes, records) };
  };
  for (const room of ROOMS) {
    const review = reviewIn(room);
    if (fitsOnePage(review)) return review;
  }
  return cutShort(reviewIn(ROOMS.at(-1)!));
}
