"use client";

import clsx from "clsx";
import { CircleCheck, CircleX, Clock3, FileDown, Mail, Sheet, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { EmailDialog } from "@/components/quotes/email-dialog";
import { Button, LinkButton } from "@/components/ui";
import { downloadErpFile, downloadQuotePdf } from "@/lib/export/downloads";
import { nameOnPaper } from "@/lib/export/ship-to";
import { duration, money, percent, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { isUnclear } from "@/lib/no-match";
import { isNotOurs, withoutItem } from "@/lib/order";
import { erpFileReplaced, quoteStatus } from "@/lib/quotes";
import { useSettling } from "@/lib/settling";
import { useDesk, useMe, useQuote, type OpenOrder } from "@/lib/store";
import type { Person, Quote, QuoteStatus } from "@/lib/types";
import { reviseOrder } from "./actions";
import { GUTTER } from "./issue-frame";

/** What has become of the quote, the way the headline says it. */
const STANDING: Record<QuoteStatus, { is: string; icon: LucideIcon; mark: string }> = {
  open: { is: "is ready", icon: CircleCheck, mark: "text-good" },
  sent: { is: "was sent", icon: CircleCheck, mark: "text-good" },
  won: { is: "was won", icon: CircleCheck, mark: "text-good" },
  lost: { is: "was lost", icon: CircleX, mark: "text-ink-3" },
  expired: { is: "has expired", icon: Clock3, mark: "text-ink-3" },
};

const firstName = (name: string) => name.split(" ")[0];

/** "Holding 2 prices kept $62.40." Only what happened. */
function keptOn({ lines, totals }: Quote): string | null {
  const held = lines.filter((line) => line.recovered > 0).length;
  if (held === 0) return null;
  return `Holding ${plural(held, "price")} kept ${money(totals.recovered)}.`;
}

/** "8 lines, 1 to source, 1 question": what is priced, and what the quote leaves open. */
function countsOf({ lines }: Quote, { order }: OpenOrder): string[] {
  const without = withoutItem(order).filter((line) => !isNotOurs(line));
  const unclear = without.filter(isUnclear).length;
  const toSource = without.length - unclear;
  return [
    plural(lines.length, "line"),
    ...(toSource > 0 ? [`${toSource} to source`] : []),
    ...(unclear > 0 ? [plural(unclear, "question")] : []),
  ];
}

/** Whose time it took, and how much. Nothing when it took none worth naming. */
function timeOf({ approval }: Quote, me: Person): string | null {
  if (approval.seconds < 2) return null;
  const whose = approval.by === me.name ? "your" : `${firstName(approval.by)}'s`;
  return `${duration(approval.seconds)} of ${whose} time`;
}

type Download = "pdf" | "erp";

function Downloads({ quote }: { quote: Quote }) {
  const [busy, setBusy] = useState<Download | null>(null);
  const run = async (what: Download) => {
    setBusy(what);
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
  const now = useNow();
  const goTo = useGoTo();
  const { nextToDo } = useNeighbours(doc.id);
  const settling = useSettling(quote !== null && now !== null);
  const [emailing, setEmailing] = useState(false);
  if (!quote || !now) return null;

  const { totals } = quote;
  const status = quoteStatus(quote, now);
  const { is, icon: Icon, mark } = STANDING[status];
  const replaced = erpFileReplaced(quote, now);
  // A price held on an order that went elsewhere kept nothing.
  const kept = status === "lost" || status === "expired" ? null : keptOn(quote);

  return (
    <section
      aria-label={`Quote ${quote.id}`}
      className={clsx("animate-settle border-t border-line bg-paper pt-4 pb-4", GUTTER)}
      {...settling}
    >
      <div className="flex gap-3">
        <Icon aria-hidden="true" className={clsx("mt-1 size-5 shrink-0", mark)} />
        <div className="min-w-0">
          <h2 data-filed="" tabIndex={-1} className="text-title font-semibold text-balance proportional-nums outline-none">
            {quote.id} {is}, {money(totals.total)}
          </h2>
          <p className="mt-0.5 text-pretty text-ink-2">
            {[nameOnPaper(quote), ...countsOf(quote, open), timeOf(quote, me)].filter(Boolean).join(", ")}.{" "}
            {percent(totals.marginPct)} margin.{" "}
            {kept ? <span className="font-medium text-good">{kept}</span> : null}
          </p>
          {open.filedNote ? <p className="mt-1 text-pretty text-check">{open.filedNote}</p> : null}
          {replaced ? <p className="mt-1 text-pretty text-ink-2">{replaced}</p> : null}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-2">
        {status === "open" ? (
          <Button icon={<Mail className="size-4" />} onClick={() => setEmailing(true)}>
            Email it
          </Button>
        ) : null}
        <LinkButton href={`/quotes/${quote.id}`}>Open quote</LinkButton>
        <Downloads quote={quote} />
        <div className="ml-auto flex gap-2 max-sm:ml-0">
          <Button variant="quiet" onClick={() => reviseOrder(doc.id)}>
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
      <EmailDialog quote={quote} open={emailing} onClose={() => setEmailing(false)} />
    </section>
  );
}
