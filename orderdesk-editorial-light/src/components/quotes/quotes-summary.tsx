"use client";

import { Fragment, type ReactNode } from "react";
import { Skeleton } from "@/components/ui";
import { LEDGER_DEFAULTS, ledgerRows, type LedgerFilters } from "@/lib/export/ledger";
import { daysBetween, money, plural } from "@/lib/format";
import type { Quote } from "@/lib/types";
import type { ChangeLedger } from "./quotes-toolbar";

/** Prices that run out this soon are worth a call. */
const SOON = 7;

/** What there is to follow up, in two sentences. Every number in them opens the quotes it counts. */
export function QuotesSummary({
  quotes,
  now,
  change,
}: {
  quotes: Quote[];
  now: Date | null;
  change: ChangeLedger;
}) {
  if (!now) {
    return (
      <span className="block">
        <Skeleton className="mt-1.5 h-5 w-72" />
        <Skeleton className="mt-3 h-4 w-full max-w-md" />
        <span className="sr-only">Reading the quotes</span>
      </span>
    );
  }
  if (quotes.length === 0) return "Every quote you approve is kept here.";

  const find = (filters: Partial<LedgerFilters>) => ledgerRows(quotes, { ...LEDGER_DEFAULTS, ...filters }, now);
  const unsent = find({ status: "open" });
  const sent = find({ status: "sent" });
  const ending = sent.filter((quote) => daysBetween(now, quote.validUntil) <= SOON);
  const unreleased = find({ status: "won", erp: "none" });

  const show = (words: string, filters: Partial<LedgerFilters>) => (
    <button
      type="button"
      onClick={() => change({ ...LEDGER_DEFAULTS, ...filters })}
      className="rounded-tag text-left text-carbon underline decoration-carbon-line underline-offset-3 hover:decoration-carbon"
    >
      {words}
    </button>
  );
  const worth = (some: Quote[]) => money(some.reduce((sum, quote) => sum + quote.totals.total, 0));

  const rest: ReactNode[] = [
    sent.length > 0 && (
      <>
        {show(`${plural(sent.length, "quote")}`, { status: "sent" })} worth {worth(sent)}{" "}
        {sent.length === 1 ? "waits" : "wait"} for an answer
        {ending.length > 0 ? (
          <>
            , and {show(ending.length === sent.length ? "all" : String(ending.length), { status: "sent", sort: "until" })}{" "}
            {ending.length === 1 ? "runs" : "run"} out within a week
          </>
        ) : null}
        .
      </>
    ),
    unreleased.length > 0 && (
      <>
        {show(plural(unreleased.length, "order"), { status: "won", erp: "none" })} won{" "}
        {unreleased.length === 1 ? "has" : "have"} no ERP file yet.
      </>
    ),
  ].filter(Boolean);

  return (
    <>
      <span className="block text-heading font-medium text-ink">
        {unsent.length === 0 ? (
          "Every approved quote has gone out."
        ) : (
          <>
            {show(plural(unsent.length, "quote"), { status: "open" })} approved and not sent, worth {worth(unsent)}.
          </>
        )}
      </span>
      {rest.length > 0 ? (
        <span className="mt-1 block">
          {rest.map((sentence, i) => (
            <Fragment key={i}>
              {i > 0 ? " " : null}
              {sentence}
            </Fragment>
          ))}
        </span>
      ) : null}
    </>
  );
}
