import type { Quote } from "@/lib/types";

/** Many companies' numbers start with the word already. */
const SAYS_PO = /^p\.?\s?o(?![a-z])/i;

/** "PO 4471", and "PO-4471" when that is their number. */
export const poWords = (po: string): string => (SAYS_PO.test(po) ? po : `PO ${po}`);

/**
 * Contractors often send the PO number only when they say yes. It is kept with
 * the event, because the quote they accepted stays as it was printed.
 */
export const acceptedNote = (po: string): string | undefined => (po.trim() ? poWords(po.trim()) : undefined);

/** The PO to order under: the one given on acceptance, else the one in the request. */
export function orderPo(quote: Pick<Quote, "po" | "events">): string | null {
  const note = quote.events.findLast((event) => event.kind === "won")?.note ?? "";
  return SAYS_PO.test(note) ? note.replace(/^PO (?=.)/, "") : quote.po;
}
