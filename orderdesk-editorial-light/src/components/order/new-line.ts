import { NEW_LINE } from "@/components/workbench/bench";
import { runEngine } from "@/lib/engine";
import { namesNothing } from "@/lib/no-match";
import type { OpenOrder } from "@/lib/store";
import type { EngineResult, OrderLine, Span } from "@/lib/types";
import { itemWords } from "./line-view";

/** Words picked out of the document by hand, and what they seem to ask for. */
export interface Picked {
  span: Span;
  qty: number;
  /** What to look for in the catalog. */
  words: string;
  /** Items it may well be, best first. */
  likely: string[];
}

/** A line that is being put on the order by hand. Nothing is known of it yet but its words, if it has any. */
export function blankLine(text = "", span: Span | null = null): OrderLine {
  const { start, end } = span ?? { start: text.length, end: text.length };
  return {
    id: NEW_LINE,
    source: { start, end, text: text.slice(start, end), parts: span ? [{ start, end, kind: "item" }] : [] },
    qty: 1,
    written: { qty: null, unit: null },
    conversion: null,
    requestedPrice: null,
    match: null,
    crossedFrom: null,
    alternatives: [],
    band: "none",
    noSubs: false,
    substitute: null,
    issues: [],
  };
}

/** The engine's answer with the words of the new line in it, so they are marked like any other. */
export const withNewLine = (result: EngineResult, text: string, { span }: Picked): EngineResult => ({
  ...result,
  lines: [...result.lines, blankLine(text, span)],
});

/** Longer than any line of parts. Whoever selects this much is copying. */
const LONGEST = 240;

/** Whether these words could be a line of their own: they say something, and no line has them yet. */
export function canBeLine(text: string, { start, end }: Span, lines: OrderLine[]): boolean {
  if (end - start > LONGEST || !/[\p{L}\p{N}]{2}/u.test(text.slice(start, end))) return false;
  return !lines.some(({ source }) =>
    source.parts.some((part) => (part.kind === "qty" || part.kind === "item") && part.start < end && part.end > start),
  );
}

/** "need 2 of these" names nothing we know, but it does say how many. */
function onlyNumberIn(text: string): number | null {
  const numbers = text.match(/(?<![\w./-])\d{1,4}(?![\w./-])/g) ?? [];
  return numbers.length === 1 ? Number(numbers[0]) : null;
}

/** Reads a few words the way a whole request is read. Without anything around them they often say enough. */
export function readPicked({ doc, ctx }: Pick<OpenOrder, "doc" | "ctx">, span: Span): Picked {
  const text = doc.text.slice(span.start, span.end);
  const [line] = runEngine({ text, receivedAt: doc.receivedAt }, ctx.book).lines;
  if (!line) return { span, qty: onlyNumberIn(text) || 1, words: text.replace(/\s+/g, " "), likely: [] };
  const { source, match, alternatives } = line;
  return {
    span: { start: span.start + source.start, end: span.start + source.end },
    qty: line.qty,
    // "these" is nothing to look for.
    words: namesNothing(line) ? "" : itemWords(line),
    likely: [...(match ? [match] : []), ...alternatives].map(({ skuId }) => skuId),
  };
}
