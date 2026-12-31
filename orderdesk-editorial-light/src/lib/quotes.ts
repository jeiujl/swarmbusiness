import { clockTime, count, shortDate } from "@/lib/format";
import type { Quote, QuoteEvent, QuoteStatus } from "@/lib/types";

/** Where a quote stands today, read from what has happened to it. */
export function quoteStatus(quote: Quote, now: Date): QuoteStatus {
  const outcome = quote.events.findLast((e) => e.kind === "won" || e.kind === "lost");
  // Revising after an outcome puts the quote back in play.
  const revised = quote.events.findLast((e) => e.kind === "revised");
  if (outcome && !(revised && revised.at > outcome.at)) return outcome.kind as "won" | "lost";
  if (now > new Date(quote.validUntil)) return "expired";
  const current = revised ? quote.events.slice(quote.events.indexOf(revised)) : quote.events;
  return current.some((e) => e.kind === "sent") ? "sent" : "open";
}

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  open: "Not sent",
  sent: "Sent",
  won: "Won",
  lost: "Lost",
  expired: "Expired",
};

/** From here on the customer has the quote: it was sent, or they answered it. */
export const reachesCustomer = ({ kind }: QuoteEvent): boolean => kind === "sent" || kind === "won" || kind === "lost";

/** Has the customer got this quote as it is now? An earlier revision they were sent is not it. */
export function seenByCustomer({ events }: Quote): boolean {
  const filed = events.findLastIndex(({ kind }) => kind === "approved" || kind === "revised");
  return events.slice(filed + 1).some(reachesCustomer);
}

/** What to say where an ERP file is made for orders that already went that way, in this revision or an earlier one. */
export function orderWrittenBefore(quotes: Quote[]): string | null {
  const written = quotes.flatMap(({ events }) => events.findLast(({ kind }) => kind === "released") ?? []);
  if (written.length === 0) return null;
  if (quotes.length === 1) {
    const [{ at }] = written;
    return `Already written on ${shortDate(at)}, ${clockTime(at)}. This one replaces it.`;
  }
  const these = written.length === quotes.length ? "All of these orders were" : `${count(written.length)} of these orders ${written.length === 1 ? "was" : "were"}`;
  return `${these} already written. This file replaces ${written.length === 1 ? "it" : "them"}.`;
}

/** For an order whose earlier revision went to the ERP: what has to happen to that file, or what has happened. */
export function erpFileReplaced({ events }: Quote): string | null {
  const filed = events.findLastIndex(({ kind }) => kind === "revised");
  const written = (from: number, to?: number) => events.slice(from, to).findLast(({ kind }) => kind === "released");
  const [before, now] = [filed < 0 ? undefined : written(0, filed), written(filed + 1)];
  if (!before) return null;
  const at = (event: QuoteEvent) => `${shortDate(event.at)}, ${clockTime(event.at)}`;
  return now
    ? `ERP file written on ${at(now)}. It replaces the one from ${at(before)}.`
    : `An ERP file was already written on ${at(before)}. A new one replaces it.`;
}

/** Has this revision been written to the ERP import file? */
export function isReleased(quote: Quote): boolean {
  const last = quote.events.findLast((e) => e.kind === "released" || e.kind === "revised");
  return last?.kind === "released";
}

/** Minutes from the request arriving to the quote being approved. */
export const turnaroundMinutes = (quote: Quote): number =>
  Math.max(0, (Date.parse(quote.createdAt) - Date.parse(quote.receivedAt)) / 60_000);
