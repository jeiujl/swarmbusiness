import { isAdded, type AddedLine } from "@/lib/added-lines";
import { money, plural, quantity, unitMoney } from "@/lib/format";
import { availabilityLabel, decided, outgrown, workingLine, type OrderContext } from "@/lib/order";
import type { OpenOrder } from "@/lib/store";
import type { Issue, IssueCode, LineDecision, MatchMethod, OrderLine, WorkingLine } from "@/lib/types";

/** One line of the order with everything its row, its questions and its editors need. */
export interface LineView {
  /** Position on the order, from 1. */
  n: number;
  docId: string;
  /** What the engine read. */
  read: OrderLine;
  /** Where it stands now. */
  line: WorkingLine;
  decision: LineDecision;
  ctx: OrderContext;
  /** How it got on the order, when a person put it there. */
  added?: AddedLine;
  /** "Same as last time" was answered: with which quote, and the lines that came of it. */
  repeats?: { quoteId: string; lineIds: string[] };
}

const UNDECIDED: LineDecision = {};

/** The lines taken from an earlier quote for the words this one was read from. */
function repeatsOf({ id, source }: OrderLine, added: AddedLine[]): LineView["repeats"] {
  if (isAdded({ id })) return undefined;
  const same = added.filter(({ from, span }) => from && span?.start === source.start && span.end === source.end);
  return same.length > 0 ? { quoteId: same[0].from!, lineIds: same.map((line) => line.id) } : undefined;
}

export function linesOf({ doc, result, work, order, ctx }: OpenOrder): LineView[] {
  const { added = [], decisions } = work;
  return order.lines.map((line, i) => ({
    n: i + 1,
    docId: doc.id,
    read: result.lines[i],
    line,
    decision: decisions[line.id] ?? UNDECIDED,
    ctx,
    added: added.find(({ id }) => id === line.id),
    repeats: repeatsOf(result.lines[i], added),
  }));
}

/** The line as it would be after one more choice. Nothing is recorded. */
export const whatIf = ({ read, decision, ctx }: LineView, change: LineDecision): WorkingLine =>
  workingLine(read, decided(read, decision, change, ctx.book), ctx);

/** How many of what, in the words they typed, on one line. Leaves out their prices and asides. */
export function asWritten({ source: { start, text, parts } }: OrderLine): string {
  const told = parts.filter(({ kind }) => kind === "qty" || kind === "item");
  const from = told.length > 0 ? Math.min(...told.map((p) => p.start)) - start : 0;
  const to = told.length > 0 ? Math.max(...told.map((p) => p.end)) - start : text.length;
  return text.slice(from, to).replace(/\s+/g, " ").trim();
}

/** Just the words that name the item, for a search. */
export const itemWords = (read: OrderLine): string => {
  const { start, text, parts } = read.source;
  const words = parts.filter((p) => p.kind === "item").map((p) => text.slice(p.start - start, p.end - start));
  return (words.join(" ") || text).replace(/\s+/g, " ").trim();
};

export const METHOD_LABEL: Record<MatchMethod, string> = {
  "part-number": "Matched on the part number",
  "house-number": "Matched on our item number",
  corrected: "Matched after fixing a slip in the number",
  partial: "Matched on part of the number",
  "cross-reference": "Matched on another maker's number",
  alias: "Matched on a trade name",
  description: "Matched on the description",
};

/* ------------------------------------------------------------------ */
/* What still needs an answer                                          */
/* ------------------------------------------------------------------ */

export type Question = "match" | "no-match" | "quantity" | "stock" | "price" | "waiting";

const QUESTION: Partial<Record<IssueCode, Question>> = {
  "no-match": "no-match",
  "low-confidence": "match",
  "qty-unclear": "quantity",
  "short-stock": "stock",
  late: "stock",
  "below-floor": "price",
  "below-cost": "price",
  "awaiting-approval": "waiting",
};

export interface OpenQuestion {
  kind: Question;
  issue: Issue;
}

/** Which item, then how many, then whether we have it, then at what price. */
const ORDER: Question[] = ["no-match", "match", "quantity", "stock", "price", "waiting"];

export function questionsOn({ line }: LineView): OpenQuestion[] {
  if (line.removed) return [];
  const open = line.issues
    .filter((issue) => issue.severity === "stop" && QUESTION[issue.code])
    .map((issue) => ({ kind: QUESTION[issue.code]!, issue }))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  // Stock and price of an item that may be the wrong one are not worth asking about yet.
  const unsure = open.some(({ kind }) => kind === "match" || kind === "no-match");
  return unsure ? open.filter(({ kind }) => kind !== "stock" && kind !== "price") : open;
}

/** Codes with a place of their own in the row or in the settled lines. */
const SHOWN_ELSEWHERE: IssueCode[] = ["near-floor", "short-stock", "late", "below-floor", "below-cost"];

/** Worth knowing, nothing to answer: "200 ft is 20 sticks of 10 ft". */
export const notesOn = ({ line }: LineView): Issue[] =>
  line.removed
    ? []
    : line.issues.filter((i) => i.severity !== "stop" && !SHOWN_ELSEWHERE.includes(i.code));

/* ------------------------------------------------------------------ */
/* What was answered                                                   */
/* ------------------------------------------------------------------ */

export interface Settled {
  id: "item" | "quantity" | "stock" | "price";
  text: string;
  /** The change that takes it back. */
  undo: LineDecision;
}

function itemSettled(view: LineView): string | null {
  const { read, line, decision, ctx } = view;
  if (line.sourced) {
    const { vendor, leadDays, cost } = line.sourced;
    const ours = line.sku!.cost;
    // Whoever typed the cost may be a digit short, so the dearer of the two sets the floor.
    const rests = ours > cost ? ` We have it on file at ${unitMoney(ours)}, so the floor rests on that and not on ${unitMoney(cost)}.` : "";
    return `Special order from ${vendor}, ${plural(leadDays, "day")}.${rests}`;
  }
  if (!decision.skuId) return null;
  const matched = ctx.book.sku(read.match?.skuId);
  if (!matched) return "Picked by hand.";
  if (decision.skuId === matched.id) return "You confirmed this item.";
  if (!line.substituted) return `Changed from ${matched.mpn}.`;
  const { stock } = workingLine(read, { qty: decision.qty }, ctx);
  const why = stock!.short > 0 ? `which is ${quantity(stock!.short)} short` : "which would come too late";
  return `In place of ${matched.mpn}, ${why}.`;
}

function priceSettled({ line, decision, ctx }: LineView): string | null {
  const { price, unitPrice, recovered } = line;
  const { exception } = decision;
  if (!price || decision.price == null) return null;
  if (exception?.status === "approved" && unitPrice < price.floorPrice) {
    if (outgrown(line, exception, ctx)) return null;
    return `${exception.decidedBy} approved ${unitMoney(unitPrice)}: ${exception.reason}`;
  }
  if (unitPrice < price.floorPrice) return null;
  if (recovered > 0) {
    const against =
      price.basis === "requested"
        ? `they asked for ${unitMoney(price.offered)}`
        : `they last paid ${unitMoney(price.offered)}`;
    return `Held at ${unitMoney(unitPrice)}, ${against}. Keeps ${money(recovered)}.`;
  }
  return unitPrice === price.offered
    ? null
    : `Price set to ${unitMoney(unitPrice)}. It was ${unitMoney(price.offered)}.`;
}

/** Every choice made on the line, each with the way back. */
export function settledOn(view: LineView): Settled[] {
  const { line, decision } = view;
  if (line.removed) return [];
  const settled: Settled[] = [];

  const item = itemSettled(view);
  if (item) {
    const undo = { skuId: undefined, sourced: undefined, approved: undefined };
    settled.push({ id: "item", text: item, undo });
  }
  const before = decision.qty == null ? line.qty : whatIf(view, { qty: undefined }).qty;
  if (before !== line.qty) {
    const text = `Quantity changed from ${quantity(before)} to ${quantity(line.qty)}.`;
    settled.push({ id: "quantity", text, undo: { qty: undefined, approved: undefined } });
  }
  if (decision.acceptShort && line.stock && line.issues.some((i) => i.code === "short-stock" || i.code === "late")) {
    const text = `Late delivery accepted. ${availabilityLabel(line.stock)}.`;
    settled.push({ id: "stock", text, undo: { acceptShort: undefined, approved: undefined } });
  }
  const price = priceSettled(view);
  if (price) {
    const undo = { price: undefined, exception: undefined, approved: undefined };
    settled.push({ id: "price", text: price, undo });
  }
  return settled;
}

/** Why a line cannot be accepted as it stands. Null when one click will do it. */
export function cannotAccept({ line }: LineView): string | null {
  if (line.removed) return "This line is left off";
  if (!line.sku) return "Pick an item first";
  if (line.issues.some((i) => i.code === "awaiting-approval")) return "Waiting on a manager";
  return null;
}
