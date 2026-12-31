import { isAdded, type AddedLine } from "@/lib/added-lines";
import { listed } from "@/lib/export/quote-sheet";
import { money, plural, quantity, unitMoney } from "@/lib/format";
import { declinedWords } from "@/lib/labels";
import { availabilityLabel, contextsOf, decided, doubtsOn, outgrown, workingLine, type OrderContext } from "@/lib/order";
import { isFarAbove } from "@/lib/pricing";
import type { OpenOrder } from "@/lib/store";
import type { Issue, IssueCode, LeftOff, LineDecision, MatchMethod, OrderLine, WorkingLine } from "@/lib/types";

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
  /** They want nothing in its place, and say so of this line and not of all. */
  exact?: boolean;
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
  const at = contextsOf(result, decisions, ctx);
  return order.lines.map((line, i) => ({
    n: i + 1,
    docId: doc.id,
    read: result.lines[i],
    line,
    decision: decisions[line.id] ?? UNDECIDED,
    ctx: at(i + 1),
    added: added.find(({ id }) => id === line.id),
    repeats: repeatsOf(result.lines[i], added),
    exact: result.lines[i].noSubs && !result.header.noSubs,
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

export type Question =
  /** Their own words took it off again. */
  | "taken-back"
  | "match"
  | "no-match"
  | "quantity"
  /** Read, and not certain. A yes settles it. */
  | "check"
  | "stock"
  | "price"
  | "waiting";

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

/** What is the matter: an issue of ours, or words of theirs that took the line off. */
export type Matter = Pick<Issue, "message" | "severity"> & { code: IssueCode | "taken-back" };

export interface OpenQuestion {
  kind: Question;
  issue: Matter;
}

/** Which item, then how many, then whether we have it, then at what price. */
const ORDER: Question[] = ["taken-back", "no-match", "match", "quantity", "check", "stock", "price", "waiting"];

/** Until these are answered, stock and price may be for the wrong item or count. */
const FIRST: Question[] = ["no-match", "match", "check"];

/** A box nobody ticked, among others that are. */
const EMPTY_BOX = /^\s*(?:\[\s*\]|\(\s*\)|[\u2610\u25a1\u25a2\u274f\u2751\u2b1c\u25fb\u25fd\u25cb\u25ef\u26aa]\ufe0f?)\s*$/;
/** A cross in front of it, or a stroke through it. */
const CROSSED_OUT = /^\s*(?:~|[\u2717\u2718\u274c])/;

/** Whether what they did to a row says it all, and there are no words of theirs to repeat. */
const isBareMark = ({ how, text }: LeftOff) => how === "marked" && (EMPTY_BOX.test(text) || CROSSED_OUT.test(text));

/** What came of their words, up to the words themselves: "They took lines 2 and 4 back". */
function tookBack({ how, text }: LeftOff, at: number[]): string {
  if (how === "cancelled") return `They cancel ${atLines(at)}`;
  const which = at.length === 1 ? "it" : at.length <= 4 ? atLines(at) : `${at.length} lines`;
  if (how === "taken-back") return `They took ${which} back`;
  if (EMPTY_BOX.test(text)) return at.length === 1 ? "They left its box empty" : `They left the boxes of ${which} empty`;
  if (CROSSED_OUT.test(text)) return `They crossed ${which} out`;
  // "Cancel" beside a line is a mark, and "we have one, never mind" is something they say.
  return /\p{L}\W+\p{L}/u.test(text) ? `They wrote beside ${which}` : `They marked ${which}`;
}

/** The same with their words behind it, where there are any. */
const inFull = (title: string, words: string | null) => (words ? `${title}: \u201c${words}\u201d` : title);

/** Words of theirs that took something off again, while nobody has decided about it. */
export interface TakenBack {
  /** Every line those words are about. The first of them asks for all. */
  lineIds: string[];
  /** Their places on the order, from 1. */
  at: number[];
  /** "They took lines 2 and 4 back" */
  title: string;
  /** Null when they left a box empty or crossed something out, and wrote nothing. */
  words: string | null;
  /** Every line that waits for an answer like this one, where a yes to these words leaves nothing to quote. */
  leavesNothing: string[] | null;
}

/** Null for a line they want, or one that is decided. lines are all of the order. */
export function takenBackOn({ leftOff }: WorkingLine, lines: WorkingLine[]): TakenBack | null {
  if (!leftOff) return null;
  const open = lines.flatMap((line, i) => (line.leftOff ? [{ id: line.id, by: line.leftOff, n: i + 1 }] : []));
  const taken = open.filter(({ by }) => by.start === leftOff.start && by.end === leftOff.end);
  const at = taken.map(({ n }) => n);
  const isLast = lines.every(({ removed }) => removed) && (leftOff.how === "cancelled" || taken.length === open.length);
  return {
    lineIds: taken.map(({ id }) => id),
    at,
    title: taken.length === lines.length ? "They want none of it any more" : tookBack(leftOff, at),
    words: isBareMark(leftOff) ? null : leftOff.text,
    leavesNothing: isLast ? open.map(({ id }) => id) : null,
  };
}

export function questionsOn({ n, line }: LineView): OpenQuestion[] {
  // Which item and how many are of no interest on a line that may not be wanted.
  if (line.leftOff) {
    const message = `${inFull(tookBack(line.leftOff, [n]), isBareMark(line.leftOff) ? null : line.leftOff.text)}.`;
    return [{ kind: "taken-back", issue: { code: "taken-back", severity: "check", message } }];
  }
  if (line.removed) return [];
  const [doubt, ...more] = doubtsOn(line);
  // Until somebody has looked at what it is now, there is no point in asking where else to get it.
  const isAgain = [doubt, ...more].some((one) => one?.code === "look-again");
  const above = line.issues.find(({ code }) => code === "above-price");
  const open: OpenQuestion[] = [
    ...line.issues
      .filter((issue) => issue.severity === "stop" && QUESTION[issue.code] && !(isAgain && issue.code === "no-match"))
      .map((issue) => ({ kind: QUESTION[issue.code]!, issue })),
    // One yes answers all of them, so they are one question.
    ...(doubt ? [{ kind: "check" as const, issue: { ...doubt, message: [doubt, ...more].map(({ message }) => message).join(" ") } }] : []),
    ...(above ? [{ kind: "price" as const, issue: above }] : []),
  ].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  return open.some(({ kind }) => FIRST.includes(kind)) ? open.filter(({ kind }) => kind !== "stock" && kind !== "price") : open;
}

/** Codes with a place of their own in the row or in the settled lines. */
const SHOWN_ELSEWHERE: IssueCode[] = ["near-floor", "short-stock", "late", "below-floor", "below-cost", "no-match"];

/** Worth knowing, nothing to answer: "200 ft is 20 sticks of 10 ft". */
export function notesOn({ line, read, exact }: LineView): string[] {
  if (line.removed) return [];
  const notes = line.issues.filter((i) => i.severity === "info" && !SHOWN_ELSEWHERE.includes(i.code)).map(({ message }) => message);
  // Where it is short, the question about it says so.
  return exact && !line.offer?.blocked ? [...notes, "They want exactly this one, and nothing in its place."] : notes;
}

/* ------------------------------------------------------------------ */
/* What was answered                                                   */
/* ------------------------------------------------------------------ */

export interface Settled {
  id: "words" | "item" | "quantity" | "stock" | "price";
  text: string;
  /** The change that takes it back. Null where the row has a button for that. */
  undo: LineDecision | null;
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
  const original = ctx.book.sku(line.substituted.inPlaceOf)!;
  const { short, meetsNeedBy } = workingLine(read, { skuId: original.id, qty: decision.qty }, ctx).stock!;
  const why = short > 0 ? `which is ${quantity(short)} short` : meetsNeedBy === false ? "which would come too late" : "chosen by you";
  return `In place of ${original.mpn}, ${why}.`;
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
  if (isFarAbove(price)) {
    if (unitPrice === price.own) return `At our price. They wrote ${unitMoney(price.offered)}.`;
    if (unitPrice === price.offered) return `Kept at ${unitMoney(unitPrice)}, as they wrote. Our price is ${unitMoney(price.own)}.`;
  }
  if (exception?.status === "declined") {
    return `${declinedWords(exception)} Held at ${unitMoney(unitPrice)}.${recovered > 0 ? ` Keeps ${money(recovered)}.` : ""}`;
  }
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
  const { read, line, decision } = view;
  const settled: Settled[] = [];
  if (read.leftOff && !line.leftOff) {
    const did = tookBack(read.leftOff, [view.n]);
    const words = isBareMark(read.leftOff) ? null : read.leftOff.text;
    settled.push(
      line.removed
        ? { id: "words", text: `${inFull(did, words)}.`, undo: null }
        : { id: "words", text: `Kept, though ${words ? `they wrote \u201c${words}\u201d` : did.replace("They", "they")}.`, undo: { removed: undefined } },
    );
  }
  if (line.removed) return settled;
  if (decision.notCarried) {
    const undo = { notCarried: undefined, approved: undefined };
    return [...settled, { id: "item", text: "We do not carry this. The quote says so.", undo }];
  }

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
    // What a manager answered stays, whatever becomes of the price.
    const isNo = decision.exception?.status === "declined";
    const undo = { price: undefined, approved: undefined, ...(isNo ? null : { exception: undefined }) };
    settled.push({ id: "price", text: price, undo });
  }
  return settled;
}

/** Whether the line has words of its own, so that the quote can say what we do not carry. */
export const hasWords = ({ read }: LineView): boolean => read.source.text.trim() !== "";

/** Why a line cannot be accepted as it stands. Null when one click will do it. */
export function cannotAccept({ line, decision }: LineView): string | null {
  if (line.leftOff) return null;
  if (line.removed) return "This line is left off";
  if (!line.sku) return decision.notCarried ? "We do not carry this" : "Pick an item first";
  if (line.issues.some((i) => i.code === "awaiting-approval")) return "Waiting on a manager";
  return null;
}

/** "line 2", or "lines 2, 4 and 5". */
export const atLines = (positions: number[]): string => `${positions.length === 1 ? "line" : "lines"} ${listed(positions)}`;
