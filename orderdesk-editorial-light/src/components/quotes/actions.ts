"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { toast } from "@/components/ui";
import { reportLost, sendsToErp } from "@/lib/api-client";
import { acceptedNote } from "@/lib/export/acceptance";
import { plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { allQuotes, docOf, undoable, useDesk } from "@/lib/store";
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

/** Gives a quote a number nobody has yet, and puts it in the address when its page is open. */
export function giveNumber(quote: Quote, wanted: string): Quote {
  const moved = useDesk.getState().renumber(quote.id, wanted) ?? quote;
  if (window.location.pathname === `/quotes/${quote.id}`) {
    window.history.replaceState(null, "", `/quotes/${moved.id}`);
    document.title = document.title.replace(quote.id, moved.id);
  }
  return moved;
}

/** The customer has it, by email or in some other way somebody marked. */
export const isWithCustomer = (quote: Quote): boolean => quote.events.some(({ kind }) => kind === "sent");

export const contactOf = (quote: Quote): string => quote.contact?.trim().split(/\s+/)[0] || "The customer";

/** What a new number means to whoever has the quote under the old one. */
export const needsItAgain = (quote: Quote, number = quote.id): string =>
  `${contactOf(quote)} has this quote as ${number}. Under a new number ${quote.contact ? contactOf(quote) : "the customer"} needs it again.`;

/** For an email the server has sent. Nobody can take that back, so there is no undo. */
export function recordEmail(quote: Quote, to: string[]) {
  const note = `To ${to.join(", ")}`;
  useDesk.getState().logQuote(quote.id, "sent", note);
  toast({ title: `Quote ${quote.id} sent`, body: note });
}

export function markWon(quote: Quote, po: string) {
  const undo = record([quote], "won", acceptedNote(po));
  toast({ title: `Quote ${quote.id} marked as won`, action: { label: "Undo", run: undo } });
}

/** The same when a request turns out to be their answer. It has done its work then, and leaves the queue. */
export function markWonBy(quote: Quote, po: string, docId: string) {
  const takeBack = record([quote], "won", acceptedNote(po));
  const putBack = undoable([docId], () => useDesk.getState().setAside([docId], true));
  toast({
    title: `Quote ${quote.id} marked as won`,
    body: "Their answer is out of the queue.",
    action: {
      label: "Undo",
      run: () => {
        takeBack();
        putBack();
      },
    },
  });
}

/** What somebody has to look up in the ERP, by quote number. It stays until it is put away. */
export function lookInErp(warnings: Map<string, string[]>) {
  if (warnings.size === 0) return;
  toast({
    title: "Look in the ERP",
    body: [...warnings].map(([id, said]) => `Quote ${id}: ${said.join(" ")}`).join(" "),
    tone: "check",
    stays: true,
  });
}

/**
 * A server that has the quote is told as well, or it might go on handing it to
 * the ERP. That cannot be taken back, so there is no undo then. Revise opens it again.
 */
export async function markLost(quote: Quote, reason: string) {
  const undo = record([quote], "lost", reason);
  const title = `Quote ${quote.id} marked as lost`;
  try {
    const filed = allQuotes(useDesk.getState()).find(({ id }) => id === quote.id);
    const warnings = filed && sendsToErp() ? await reportLost(filed) : null;
    if (warnings) {
      toast({ title, tone: "neutral" });
      return lookInErp(new Map(warnings.length > 0 ? [[quote.id, warnings]] : []));
    }
  } catch (error) {
    return toast({
      title,
      body: `The server does not know it yet, and may still send it to the ERP. ${error instanceof Error ? error.message : ""}`.trim(),
      tone: "check",
      stays: true,
      action: { label: "Undo", run: undo },
    });
  }
  toast({ title, tone: "neutral", action: { label: "Undo", run: undo } });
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

/** Where a request opens on the workbench. One that was pasted has no address of its own: open it on the desk first. */
export const requestHref = ({ origin, id }: SourceDoc): string => (origin === "rfq" ? `/rfq/${id}` : "/");

/** Shows a request on the workbench. */
export function useOpenRequest(): (doc: SourceDoc) => void {
  const router = useRouter();
  return useCallback(
    (doc) => {
      useDesk.getState().open(doc);
      router.push(requestHref(doc));
    },
    [router],
  );
}
