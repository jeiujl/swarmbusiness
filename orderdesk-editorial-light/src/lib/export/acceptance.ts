import type { Quote } from "@/lib/types";

/**
 * Contractors often send the PO number only when they say yes. It is kept with
 * the event, because the quote they accepted stays as it was printed.
 */
export const acceptedNote = (po: string): string | undefined => (po.trim() ? `PO ${po.trim()}` : undefined);

/** The PO to order under: the one given on acceptance, else the one in the request. */
export function orderPo(quote: Pick<Quote, "po" | "events">): string | null {
  const won = quote.events.findLast((event) => event.kind === "won");
  return /^PO (.+)$/.exec(won?.note ?? "")?.[1] ?? quote.po;
}
