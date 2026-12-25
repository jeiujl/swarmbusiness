import type { Quote, QuoteStatus } from "@/lib/types";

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

/** Has this revision been written to the ERP import file? */
export function isReleased(quote: Quote): boolean {
  const last = quote.events.findLast((e) => e.kind === "released" || e.kind === "revised");
  return last?.kind === "released";
}

/** Minutes from the request arriving to the quote being approved. */
export const turnaroundMinutes = (quote: Quote): number =>
  Math.max(0, (Date.parse(quote.createdAt) - Date.parse(quote.receivedAt)) / 60_000);
