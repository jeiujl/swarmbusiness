"use client";

import clsx from "clsx";
import { CircleCheck, FileDown, Sheet } from "lucide-react";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui";
import { duration, money, percent, plural } from "@/lib/format";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { useDesk, useMe, useQuote, type OpenOrder } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { GUTTER } from "./issue-frame";

const firstName = (name: string) => name.split(" ")[0];

/** "Held 2 prices, which kept $62.40." Only what happened. */
function keptOn({ lines, totals }: Quote): string | null {
  const held = lines.filter((line) => line.recovered > 0).length;
  if (held === 0) return null;
  return `Holding ${plural(held, "price")} kept ${money(totals.recovered)}.`;
}

type Download = "pdf" | "erp";

function Downloads({ quote }: { quote: Quote }) {
  const [busy, setBusy] = useState<Download | null>(null);
  const run = async (what: Download) => {
    setBusy(what);
    const { downloadErpFile, downloadQuotePdf } = await import("@/lib/export/downloads");
    await (what === "pdf" ? downloadQuotePdf(quote, useDesk.getState().brand) : downloadErpFile([quote]));
    setBusy(null);
  };
  return (
    <>
      <Button busy={busy === "pdf"} icon={<FileDown className="size-4" />} onClick={() => run("pdf")}>
        Quote PDF
      </Button>
      <Button busy={busy === "erp"} icon={<Sheet className="size-4" />} onClick={() => run("erp")}>
        ERP file
      </Button>
    </>
  );
}

/** Takes the place of the approve button once the quote is filed: what it came to, and what to do with it. */
export function Filed({ open }: { open: OpenOrder }) {
  const { doc, work } = open;
  const quote = useQuote(work.quoteId);
  const me = useMe();
  const goTo = useGoTo();
  const { nextToDo } = useNeighbours(doc.id);
  if (!quote) return null;

  const { totals, approval, customer } = quote;
  const whose = approval.by === me.name ? "your" : `${firstName(approval.by)}'s`;
  const kept = keptOn(quote);

  return (
    <section
      aria-label={`Quote ${quote.id}`}
      className={clsx("animate-settle border-t border-line bg-paper pt-4 pb-4", GUTTER)}
    >
      <div className="flex gap-3">
        <CircleCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-good" />
        <div className="min-w-0">
          <h2 className="text-title font-semibold text-balance proportional-nums">
            {quote.id} is ready, {money(totals.total)}
          </h2>
          <p className="mt-0.5 text-pretty text-ink-2">
            {customer.name}, {plural(quote.lines.length, "line")}, {duration(approval.seconds)} of {whose} time.{" "}
            {percent(totals.marginPct)} margin.{" "}
            {kept ? <span className="font-medium text-good">{kept}</span> : null}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 sm:pl-8">
        <LinkButton href={`/quotes/${quote.id}`}>Open quote</LinkButton>
        <Downloads quote={quote} />
        <div className="ml-auto flex gap-2 max-sm:ml-0">
          <Button variant="quiet" onClick={() => useDesk.getState().revise(doc.id)}>
            Revise
          </Button>
          {nextToDo ? (
            <Button variant="primary" onClick={() => goTo(nextToDo)}>
              Next request
            </Button>
          ) : (
            <LinkButton variant="primary" href="/inbox">
              Back to the inbox
            </LinkButton>
          )}
        </div>
      </div>
    </section>
  );
}
