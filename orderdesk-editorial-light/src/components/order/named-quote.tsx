"use client";

import { FileCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { markWonBy } from "@/components/quotes/actions";
import { LostDialog, WonDialog } from "@/components/quotes/outcome-dialogs";
import { Button, LinkButton } from "@/components/ui";
import { calledOffIn } from "@/lib/called-off";
import { useNow } from "@/lib/hooks";
import { aboutQuote, isUndecided, quoteNamed } from "@/lib/named-quote";
import { useQuotes, type OpenOrder } from "@/lib/store";
import type { Quote } from "@/lib/types";

export function useNamedQuote({ doc, work }: Pick<OpenOrder, "doc" | "work">): Quote | null {
  const quotes = useQuotes();
  return useMemo(() => quoteNamed({ doc, work }, quotes), [doc, work, quotes]);
}

/** Whoever answers a quote sends the whole of it back. Without a word about it, that gets filed a second time. */
export function NamedQuote({ quote, open }: { quote: Quote; open: OpenOrder }) {
  const { doc, order, result, work } = open;
  const now = useNow();
  const [asks, setAsks] = useState(false);
  if (!now) return null;
  const canAnswer = !work.approved && !work.setAside && isUndecided(quote, now);
  const off = calledOffIn(open);
  const close = () => setAsks(false);
  return (
    <li className="flex gap-2">
      <FileCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" />
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
        <p className="min-w-0 flex-1 basis-64 text-pretty">They name {aboutQuote(quote, order.customer?.id ?? null, now)}.</p>
        <div className="flex flex-wrap gap-2">
          {canAnswer ? (
            <Button size="sm" onClick={() => setAsks(true)}>
              {off ? "They called it off" : "They said yes"}
            </Button>
          ) : null}
          <LinkButton size="sm" variant={canAnswer ? "quiet" : "secondary"} href={`/quotes/${quote.id}`}>
            Open the quote
          </LinkButton>
        </div>
      </div>
      {off ? (
        <LostDialog quote={quote} open={asks} onClose={close} said={off.words} />
      ) : (
        <WonDialog quote={quote} po={result.header.po?.value} open={asks} onClose={close} onWon={(po) => markWonBy(quote, po, doc.id)} />
      )}
    </li>
  );
}
