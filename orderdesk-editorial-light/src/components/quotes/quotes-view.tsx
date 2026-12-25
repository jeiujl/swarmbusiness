"use client";

import { FileSpreadsheet, FilterX, Palette, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, EmptyState, LinkButton, Page, Skeleton, toast } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { download } from "@/lib/download";
import {
  isNarrowed,
  LEDGER_DEFAULTS,
  ledgerCsv,
  ledgerRows,
  ledgerTotals,
  type LedgerFilters,
  type LedgerTotals,
} from "@/lib/export/ledger";
import { money, percent, plural } from "@/lib/format";
import { useFilters, useNow } from "@/lib/hooks";
import { useListKeys } from "@/lib/list";
import { QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import { useQuotes } from "@/lib/store";
import type { Quote, QuoteStatus } from "@/lib/types";
import { markSent } from "./actions";
import { BrandingDialog } from "./branding-dialog";
import { QuotesSelection } from "./quotes-selection";
import { QuotesSummary } from "./quotes-summary";
import { QuotesTable } from "./quotes-table";
import { QuotesToolbar, type ChangeLedger } from "./quotes-toolbar";

/** Every quote on file. */
export function QuotesView() {
  const now = useNow();
  const quotes = useQuotes();
  const [filters, change] = useFilters(LEDGER_DEFAULTS);
  const [branding, setBranding] = useState(false);
  const shown = useMemo(() => (now ? ledgerRows(quotes, filters, now) : []), [quotes, filters, now]);

  function saveCsv() {
    if (!now || shown.length === 0) return;
    const { filename, text } = ledgerCsv(shown, now);
    download(filename, text, "text/csv");
    toast({ title: `${plural(shown.length, "quote")} saved`, body: filename });
  }

  return (
    <Page
      title="Quotes"
      description={<QuotesSummary quotes={quotes} now={now} change={change} />}
      actions={
        <>
          <Button onClick={() => setBranding(true)}>Branding</Button>
          <Button disabled={shown.length === 0} onClick={saveCsv}>
            Save as CSV
          </Button>
        </>
      }
    >
      {!now ? (
        <Placeholder />
      ) : quotes.length === 0 ? (
        <EmptyState
          title="No quotes yet"
          action={
            <LinkButton href="/inbox" variant="primary">
              Open the inbox
            </LinkButton>
          }
        >
          Approve an order and its quote is filed here, with everything that happens to it after.
        </EmptyState>
      ) : (
        <Ledger
          quotes={quotes}
          shown={shown}
          filters={filters}
          now={now}
          change={change}
          saveCsv={saveCsv}
          editBranding={() => setBranding(true)}
        />
      )}
      <BrandingDialog open={branding} onClose={() => setBranding(false)} />
    </Page>
  );
}

function Ledger({
  quotes,
  shown,
  filters,
  now,
  change,
  saveCsv,
  editBranding,
}: {
  quotes: Quote[];
  shown: Quote[];
  filters: LedgerFilters;
  now: Date;
  change: ChangeLedger;
  saveCsv: () => void;
  editBranding: () => void;
}) {
  const router = useRouter();
  const ids = useMemo(() => shown.map((quote) => quote.id), [shown]);
  const totals = useMemo(() => ledgerTotals(shown), [shown]);
  const list = useListKeys({
    ids,
    noun: "quotes",
    open: (id) => router.push(`/quotes/${id}`),
    remember: "quotes",
  });
  const selected = useMemo(() => shown.filter((quote) => list.isSelected(quote.id)), [shown, list]);
  const unsent = selected.filter((quote) => quoteStatus(quote, now) === "open");

  useCommands(
    useMemo((): Command[] => {
      const group = "Quotes";
      return [
        { id: "quotes.csv", label: "Save the quotes shown as CSV", group, icon: FileSpreadsheet, keywords: ["excel", "export"], run: saveCsv },
        { id: "quotes.branding", label: "Change the branding", group, icon: Palette, keywords: ["logo", "color", "letterhead"], run: editBranding },
        ...(unsent.length > 0
          ? [
              {
                id: "quotes.sent",
                label: `Mark ${plural(unsent.length, "selected quote")} as sent`,
                group,
                icon: Send,
                run: () => {
                  markSent(unsent);
                  list.clear();
                },
              },
            ]
          : []),
        ...(isNarrowed(filters)
          ? [{ id: "quotes.clear-filters", label: "Clear filters", group, icon: FilterX, run: () => change(LEDGER_DEFAULTS) }]
          : []),
      ];
    }, [saveCsv, editBranding, unsent, filters, change, list]),
  );

  return (
    <>
      <QuotesToolbar quotes={quotes} filters={filters} now={now} change={change} />
      <p role="status" className="sr-only">
        {plural(shown.length, "quote")} shown
      </p>
      {shown.length === 0 ? (
        <NothingShown filters={filters} change={change} />
      ) : (
        <div className="@container mt-2 -mx-2">
          <FoldedTotals totals={totals} />
          <QuotesTable
            quotes={shown}
            totals={totals}
            sort={filters.sort}
            now={now}
            list={list}
            onSort={(sort) => change({ sort })}
          />
          {selected.length > 0 ? <QuotesSelection quotes={selected} now={now} onClear={list.clear} /> : null}
        </div>
      )}
    </>
  );
}

/** The totals as a sentence, where the table has folded and has no columns to add up in. */
const FoldedTotals = ({ totals }: { totals: LedgerTotals }) => (
  <p className="mt-2 border-y border-line-2 bg-desk px-2 py-2.5 text-small text-ink-2 @min-[60rem]:hidden">
    <span className="font-medium text-ink">
      {plural(totals.quotes, "quote")}, {money(totals.total)}.
    </span>{" "}
    {money(totals.subtotal)} before freight and tax, at {percent(totals.marginPct)} margin.
    {totals.kept > 0 ? ` ${money(totals.kept)} of margin kept.` : null}
  </p>
);

function NothingShown({ filters, change }: { filters: LedgerFilters; change: ChangeLedger }) {
  if (!isNarrowed(filters)) {
    return (
      <EmptyState
        title={`Nothing is marked "${QUOTE_STATUS_LABEL[filters.status as QuoteStatus] ?? filters.status}"`}
        action={<Button onClick={() => change(LEDGER_DEFAULTS)}>Show all quotes</Button>}
      />
    );
  }
  return (
    <EmptyState title="No quotes match" action={<Button onClick={() => change(LEDGER_DEFAULTS)}>Clear filters</Button>}>
      {filters.q ? `Nothing here has "${filters.q}" in it with these filters.` : "Try fewer filters, or a longer period."}
    </EmptyState>
  );
}

/** The list before it is read, at the size it will have. */
function Placeholder() {
  return (
    <div aria-hidden="true">
      <Skeleton className="h-9 w-full max-w-lg" />
      <Skeleton className="mt-3 h-8 w-full max-w-2xl" />
      <div className="mt-11 divide-y divide-line border-y border-line">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex h-14 items-center gap-6 px-2">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24 max-md:hidden" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
