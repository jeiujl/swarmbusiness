import { substituteFor } from "@/lib/engine/substitutes";
import type { OrderContext } from "@/lib/order";
import type { EngineResult, OrderLine, Span } from "@/lib/types";

/** A line put on the order by hand: words our reading passed over, or something they asked for on the phone. */
export interface AddedLine {
  /** "A1", "A2" ... so it can never be taken for a line we read. */
  id: string;
  skuId: string;
  qty: number;
  /** The words in the document it answers. Absent when they never wrote it down. */
  span?: Span;
  /** Price they named. */
  requestedPrice?: number;
  /** Name of the person who added it. */
  by: string;
}

export const isAdded = (line: Pick<OrderLine, "id">): boolean => line.id.startsWith("A");

export const nextAddedId = (added: AddedLine[] = []): string =>
  `A${Math.max(0, ...added.map(({ id }) => Number(id.slice(1)))) + 1}`;

function toOrderLine(added: AddedLine, text: string, noSubs: boolean, ctx: OrderContext): OrderLine {
  const { id, skuId, qty, span, requestedPrice = null, by } = added;
  const { start, end } = span ?? { start: text.length, end: text.length };
  const sku = ctx.book.sku(skuId);
  return {
    id,
    source: { start, end, text: text.slice(start, end), parts: span ? [{ ...span, kind: "item" }] : [] },
    qty,
    written: { qty, unit: null },
    conversion: null,
    requestedPrice,
    match: sku ? { skuId, confidence: 100, method: "part-number", evidence: [`Added by ${by}`] } : null,
    crossedFrom: null,
    alternatives: [],
    band: sku ? "high" : "none",
    noSubs,
    substitute: sku
      ? substituteFor({ sku, qty, branch: ctx.branch, needByDays: ctx.needByDays, noSubs }, (other) => ctx.book.sku(other) ?? undefined)
      : null,
    issues: sku
      ? []
      : [{ code: "no-match", severity: "stop", message: "This item is not in the catalog in use now." }],
  };
}

/** The reading with the lines people added, each where its words stand in the text and the rest at the end. */
export function withAdded(
  result: EngineResult,
  added: AddedLine[] | undefined,
  text: string,
  ctx: OrderContext,
): EngineResult {
  if (!added?.length) return result;
  const lines = added.map((line) => toOrderLine(line, text, result.header.noSubs, ctx));
  return { ...result, lines: [...result.lines, ...lines].sort((a, b) => a.source.start - b.source.start) };
}
