import { unitWord } from "@/lib/engine/units";
import { substituteFor } from "@/lib/engine/substitutes";
import { quantity } from "@/lib/format";
import type { OrderContext } from "@/lib/order";
import type { EngineResult, OrderLine, Span } from "@/lib/types";

/** A line put on the order by hand: words our reading passed over, or something they asked for on the phone. */
export interface AddedLine {
  /** "A1", "A2" ... so it can never be taken for a line we read. */
  id: string;
  /** Absent for goods that nothing in the catalog is. */
  skuId?: string;
  qty: number;
  /** What such goods are called, where nobody wrote it down. */
  words?: string;
  /** The words in the document it answers. Absent when they never wrote it down. */
  span?: Span;
  /** Price they named. */
  requestedPrice?: number;
  /** The quote it was taken from, when they asked for the same as before. */
  from?: string;
  /** No line was read from its words then. If one is later on, somebody has to look. */
  wasUnread?: boolean;
  /** Somebody has put its words right since. */
  reworded?: boolean;
  /** Name of the person who added it. */
  by: string;
}

export const isAdded = (line: Pick<OrderLine, "id">): boolean => line.id.startsWith("A");

/** The words on it are ours, typed for goods they asked for on the phone. */
export const isInOurWords = ({ id, source }: Pick<OrderLine, "id" | "source">): boolean =>
  isAdded({ id }) && source.end === source.start && source.text !== "";

export const nextAddedId = (added: AddedLine[] = []): string =>
  `A${Math.max(0, ...added.map(({ id }) => Number(id.slice(1)))) + 1}`;

function toOrderLine(added: AddedLine, text: string, noSubs: boolean, ctx: OrderContext): OrderLine {
  const { id, skuId, qty, words = "", span, requestedPrice = null, from, by } = added;
  const { start, end } = span ?? { start: text.length, end: text.length };
  const sku = ctx.book.sku(skuId);
  // The quote lists what it has no price for by its words alone, so they say how many.
  const typed = words && qty !== 1 ? `${quantity(qty)} ${words}` : words;
  return {
    id,
    source: { start, end, text: span ? text.slice(start, end) : typed, parts: span ? [{ ...span, kind: "item" }] : [] },
    qty,
    written: { qty, unit: sku ? unitWord(sku.uom, qty) : null },
    conversion: null,
    requestedPrice,
    match: sku ? { skuId: sku.id, confidence: 100, method: "part-number", evidence: [from ? `On ${from}, added by ${by}` : `Added by ${by}`] } : null,
    crossedFrom: null,
    alternatives: [],
    band: sku ? "high" : "none",
    noSubs,
    substitute: sku
      ? substituteFor({ sku, qty, branch: ctx.branch, needByDays: ctx.needByDays, noSubs }, (other) => ctx.book.sku(other) ?? undefined)
      : null,
    issues: sku
      ? []
      : [{ code: "no-match", severity: "stop", message: skuId ? "This item is not in the catalog in use now." : "Nothing in the catalog fits this." }],
  };
}

/**
 * Whether lines added by hand stand for the very words a line was read from:
 * five items for "same as last time". That line is done with then.
 */
export const isAnswered = ({ source: { start, end } }: Pick<OrderLine, "source">, sold: Pick<OrderLine, "id" | "source">[]): boolean =>
  sold.some((line) => isAdded(line) && line.source.start === start && line.source.end === end);

/** The reading with the lines people added, each where its words stand in the text and the rest at the end. */
export function withAdded(
  result: EngineResult,
  added: AddedLine[] | undefined,
  text: string,
  ctx: OrderContext,
): EngineResult {
  if (!added?.length) return result;
  const all = [...result.lines, ...added.map((line) => toOrderLine(line, text, result.header.noSubs, ctx))];
  all.sort((a, b) => a.source.start - b.source.start);
  return { ...result, lines: all.map((line, i) => (isAdded(line) ? { ...line, ...headingOver(line, all[i - 1], all[i + 1], text) } : line)) };
}

/** Words of theirs stand under the heading of the line before them, or under the next one where that comes first. */
function headingOver({ source }: OrderLine, before: OrderLine | undefined, next: OrderLine | undefined, text: string): Pick<OrderLine, "under"> {
  if (source.end === source.start) return {};
  const between = text.slice(before?.source.end ?? 0, source.start);
  const under = next?.under && between.includes(next.under) ? next.under : before?.under;
  return under ? { under } : {};
}
