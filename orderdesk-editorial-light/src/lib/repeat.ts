import type { OpenOrder } from "@/lib/desk";
import { countsAgain, type AgainCount } from "@/lib/engine/again";
import { quoteStatus } from "@/lib/quotes";
import type { OrderLine, Quote, Sku } from "@/lib/types";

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

/** One item of an earlier order, and how many of it they want this time. */
export interface AgainRow {
  sku: Sku;
  had: number;
  qty: number;
  why: AgainCount["why"];
  /** The line of this request that is about the same item, on top of these or instead of them. */
  on: { n: number; qty: number } | null;
}

/**
 * An earlier order as they want it now: the counts of then, changed by what they
 * wrote. lineId is the line that says "same as last time".
 */
export function againRows({ items }: PastOrder, { doc, ctx, order }: OpenOrder, lineId: string): AgainRow[] {
  const past = items.map(({ sku, qty }) => ({ skuId: sku.id, qty }));
  const counts = countsAgain(doc, past, ctx.book);
  return items.map(({ sku, qty: had }, i): AgainRow => {
    const { qty, why } = counts[i];
    const at = order.lines.findIndex((line) => line.id !== lineId && line.sku?.id === sku.id && !line.removed);
    const on = at < 0 ? null : { n: at + 1, qty: order.lines[at].qty };
    const row = { sku, had, qty, why, on };
    if (why === "own-line") return on ? { ...row, qty: 0 } : { ...row, qty: had, why: "unclear" };
    if (!on || why !== "said") return row;
    // The words that change this count were read as a line as well, and count once.
    if (qty - on.qty === had) return { ...row, qty: had, why: "same" };
    return qty === on.qty ? { ...row, qty: 0, why: "own-line" } : { ...row, why: "unclear" };
  });
}

const tidy = (words: string) => words.replace(/\s+/g, " ").replace(/^[\s,;:.\u2013\u2014-]+/, "").trim();

/**
 * What they wrote beside "same as last time": the rest of that row, and changes
 * they name elsewhere. When their words change a count and are in neither, the next row has them.
 */
export function alsoWrote({ doc, result }: Pick<OpenOrder, "doc" | "result">, { source }: Pick<OrderLine, "source">, rows: AgainRow[]): string | null {
  const [row, ...after] = doc.text.slice(source.end).split("\n");
  const until = source.end + row.length;
  const elsewhere = result.remarks
    .filter(({ topic, start, end }) => topic === "change" && (end <= source.start || start >= until))
    .map(({ start, end }) => doc.text.slice(start, end));
  const words = [row, ...elsewhere].map(tidy).filter(Boolean);
  if (words.length > 0) return words.join(", ");
  const isChanged = rows.some(({ why, on }) => why !== "same" && !on);
  return isChanged ? (after.map(tidy).find(Boolean) ?? null) : null;
}
