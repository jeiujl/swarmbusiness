import type { OpenOrder } from "@/lib/desk";
import { money, shortDate } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import type { Quote, QuoteStatus } from "@/lib/types";

/** "Q-10432", "quote #10432", "your quotation no. 10432". */
const NUMBER = /\b(?:q[- ]?|quot(?:e|ation)\s{1,2}(?:(?:#|no\.?|number)\s?)?(?:q[- ]?)?)(\d{4,9})(?![\w-])/gi;

/** The quote of ours that a request names, the first of several. The one made of the request itself does not count. */
export function quoteNamed({ doc, work }: Pick<OpenOrder, "doc" | "work">, quotes: Quote[]): Quote | null {
  const ids = new Set(Array.from(doc.text.matchAll(NUMBER), ([, digits]) => `Q-${digits}`));
  const isNamed = ({ id, formerIds = [] }: Quote) => [id, ...formerIds].some((one) => ids.has(one));
  return quotes.find((quote) => quote.id !== work.quoteId && quote.rfqId !== doc.id && isNamed(quote)) ?? null;
}

const WHERE_IT_STANDS: Record<QuoteStatus, (quote: Quote) => string> = {
  open: () => "not marked as sent",
  sent: ({ events }) => `sent on ${shortDate(events.findLast(({ kind }) => kind === "sent")!.at)}`,
  won: () => "marked as won",
  lost: () => "marked as lost",
  expired: ({ validUntil }) => `good through ${shortDate(validUntil)}`,
};

/** "quote Q-10432, $4,316.21, sent on Jan 12". accountId is whose message it is. */
export function aboutQuote(quote: Quote, accountId: string | null, now: Date): string {
  const whose = quote.customer.id === accountId ? "" : ` for ${quote.customer.name}`;
  return `quote ${quote.id}${whose}, ${money(quote.totals.total)}, ${WHERE_IT_STANDS[quoteStatus(quote, now)](quote)}`;
}

/** Whether a customer can still say yes to it. */
export const isUndecided = (quote: Quote, now: Date): boolean => !["won", "lost"].includes(quoteStatus(quote, now));
