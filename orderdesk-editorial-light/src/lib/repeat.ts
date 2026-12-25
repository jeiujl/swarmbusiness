import type { OpenOrder } from "@/lib/desk";
import { quoteStatus } from "@/lib/quotes";
import type { Quote, Sku } from "@/lib/types";

/** One item of an earlier quote, asked for again. */
export interface Repeated {
  skuId: string;
  qty: number;
}

/** What an account had before. */
export interface PastOrder {
  quoteId: string;
  /** When it was quoted. */
  at: string;
  /** They ordered it. Otherwise it is only what we quoted. */
  won: boolean;
  /** What it came to then, all in. */
  total: number;
  items: { sku: Sku; qty: number }[];
  /** Part numbers we cannot put on again: special orders, and items that left the catalog. */
  gone: string[];
}

/** More than this, and it is quicker to ask which one they mean. */
const MOST = 3;

/**
 * What an account had by the time this request came in, latest first. "Same as
 * last time" means one of these. Quotes they turned down are not.
 */
export function pastOrders(quotes: Quote[], { doc, ctx }: Pick<OpenOrder, "doc" | "ctx">): PastOrder[] {
  const { customer, book } = ctx;
  if (!customer) return [];
  const then = new Date(doc.receivedAt);
  return quotes
    .filter((quote) => quote.customer.id === customer.id && quote.rfqId !== doc.id && quote.createdAt < doc.receivedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .flatMap((quote): PastOrder[] => {
      const status = quoteStatus(quote, then);
      if (status === "lost") return [];
      const items = quote.lines.flatMap(({ skuId, qty }) => {
        const sku = book.sku(skuId);
        return sku ? [{ sku, qty }] : [];
      });
      if (items.length === 0) return [];
      const gone = quote.lines.filter(({ skuId }) => !book.sku(skuId)).map(({ mpn }) => mpn);
      return [{ quoteId: quote.id, at: quote.createdAt, won: status === "won", total: quote.totals.total, items, gone }];
    })
    .slice(0, MOST);
}
