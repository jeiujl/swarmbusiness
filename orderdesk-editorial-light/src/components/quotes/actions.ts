"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { toast } from "@/components/ui";
import { acceptedNote } from "@/lib/export/acceptance";
import { plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { docOf, useDesk } from "@/lib/store";
import type { Quote, QuoteEventKind, SourceDoc } from "@/lib/types";

/** Writes the same thing on several quotes, and returns how to take it back. */
function record(quotes: Pick<Quote, "id">[], kind: QuoteEventKind, note?: string): () => void {
  const { events: before, logQuote } = useDesk.getState();
  for (const { id } of quotes) logQuote(id, kind, note);
  const { events: after } = useDesk.getState();
  return () => {
    const events = { ...useDesk.getState().events };
    // Where something else has happened since, taking this back would lose that too.
    const untouched = quotes.filter(({ id }) => events[id] === after[id]);
    for (const { id } of untouched) {
      if (before[id]) events[id] = before[id];
      else delete events[id];
    }
    useDesk.setState({ events });
    if (untouched.length < quotes.length) {
      toast({
        title: untouched.length === 0 ? "Nothing was undone" : `Undone on ${untouched.length} of ${quotes.length}`,
        body: "More has happened to the rest since.",
        tone: "neutral",
      });
    }
  };
}

const named = (quotes: Pick<Quote, "id">[]) =>
  quotes.length === 1 ? `Quote ${quotes[0].id}` : plural(quotes.length, "quote");

export function markSent(quotes: Quote[]) {
  const undo = record(quotes, "sent");
  toast({ title: `${named(quotes)} marked as sent`, action: { label: "Undo", run: undo } });
}

export function markWon(quote: Quote, po: string) {
  const undo = record([quote], "won", acceptedNote(po));
  toast({ title: `Quote ${quote.id} marked as won`, action: { label: "Undo", run: undo } });
}

export function markLost(quote: Quote, reason: string) {
  const undo = record([quote], "lost", reason);
  toast({
    title: `Quote ${quote.id} marked as lost`,
    tone: "neutral",
    action: { label: "Undo", run: undo },
  });
}

/** The request a quote came from, if this browser still has it. */
export function useRequest(quote: Quote): SourceDoc | null {
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const now = useNow();
  return useMemo(() => {
    if (!now) return null;
    const docId = quote.rfqId ?? Object.keys(work).find((id) => work[id].quoteId === quote.id);
    return docId ? docOf({ docs }, docId) : null;
  }, [now, docs, work, quote.rfqId, quote.id]);
}

/** Shows a request on the workbench, whether it has an address of its own or not. */
export function useOpenRequest(): (doc: SourceDoc) => void {
  const router = useRouter();
  return (doc) => {
    useDesk.getState().open(doc);
    router.push(doc.origin === "rfq" ? `/rfq/${doc.id}` : "/");
  };
}
