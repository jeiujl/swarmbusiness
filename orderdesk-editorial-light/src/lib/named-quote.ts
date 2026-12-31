import type { OpenOrder } from "@/lib/desk";
import { poWords } from "@/lib/export/acceptance";
import { nameOnPaper } from "@/lib/export/ship-to";
import { dateLabel, money } from "@/lib/format";
import { answerIn, numbersIn, sameGoods, type AnswerKind, type QuoteAnswer } from "@/lib/quote-answer";
import { isReleased, quoteStatus, settledAs, stepsNow } from "@/lib/quotes";
import type { Quote, QuoteStatus, SourceDoc, WorkingOrder } from "@/lib/types";

const numbers = new WeakMap<SourceDoc, string[]>();

/** Every number of a quote in a message and its subject, read once: the inbox asks for it on every row. */
function numbersOn(doc: SourceDoc): string[] {
  const known = numbers.get(doc) ?? numbersIn(`${doc.title}\n${doc.text}`);
  numbers.set(doc, known);
  return known;
}

/** The number of the first quote it names, on file here or not. */
export const numberNamed = (doc: SourceDoc): string | null => numbersOn(doc)[0] ?? null;

/** The quotes of ours that a request names, the newest first. The one made of the request itself does not count. */
export function quotesNamed({ doc, work }: Pick<OpenOrder, "doc" | "work">, quotes: Quote[]): Quote[] {
  const ids = numbersOn(doc);
  if (ids.length === 0) return [];
  const isNamed = ({ id, formerIds = [] }: Quote) => [id, ...formerIds].some((one) => ids.includes(one));
  return quotes.filter((quote) => quote.id !== work.quoteId && quote.rfqId !== doc.id && isNamed(quote));
}

export const quoteNamed = (open: Pick<OpenOrder, "doc" | "work">, quotes: Quote[]): Quote | null => quotesNamed(open, quotes)[0] ?? null;

const WHERE_IT_STANDS: Record<QuoteStatus, (quote: Quote, now: Date) => string> = {
  open: () => "not marked as sent",
  sent: ({ events }, now) => `sent on ${dateLabel(events.findLast(({ kind }) => kind === "sent")!.at, now)}`,
  won: () => "marked as won",
  lost: () => "marked as lost",
  expired: ({ validUntil }, now) => `good through ${dateLabel(validUntil, now)}`,
};

/** "quote Q-10432, $4,316.21, sent on Jan 12". accountId is whose message it is. */
export function aboutQuote(quote: Quote, accountId: string | null, now: Date): string {
  const whose = quote.customer.id === accountId ? "" : ` for ${nameOnPaper(quote)}`;
  return `quote ${quote.id}${whose}, ${money(quote.totals.total)}, ${WHERE_IT_STANDS[quoteStatus(quote, now)](quote, now)}`;
}

/** What a person can record about a quote once the customer has written. */
export type AnswerStep = "won" | "lost" | "revise";

const STEPS: Record<AnswerKind, AnswerStep[]> = {
  yes: ["won"],
  no: ["lost"],
  // A yes with a change in it closes nothing: what they do not want would go out with the rest.
  changes: ["revise", "won"],
  asks: ["won", "lost"],
};

/** What their words call for, the likeliest first. Nothing where that has been done already. */
export function stepsAfter(kind: AnswerKind, quote: Quote): AnswerStep[] {
  const settled = settledAs(quote);
  return kind === "asks" && settled ? [] : STEPS[kind].filter((step) => step !== settled);
}

/** What a no from them stops. An order only goes on where somebody has placed one. */
export function afterNo(quote: Quote, now: Date): string {
  const settled = settledAs(quote);
  if (settled === "lost") return `Quote ${quote.id} is marked as lost, so nothing goes on.`;
  if (settled !== "won") return "Nobody has ordered it yet, so there is nothing to stop.";
  const released = isReleased(quote) ? stepsNow(quote).findLast(({ kind }) => kind === "released") : null;
  return released
    ? `It is an order, and went to the ERP on ${dateLabel(released.at, now)}. It goes on there until somebody stops it.`
    : "It is an order by now, and goes on until somebody stops it.";
}

export interface NamedAnswer extends QuoteAnswer {
  quote: Quote;
}

/** What a message says about each quote on file that it names. */
export const answersIn = (open: Pick<OpenOrder, "doc" | "result" | "work">, quotes: Quote[]): NamedAnswer[] =>
  quotesNamed(open, quotes).map((quote) => ({ ...answerIn(open, quote), quote }));

/** The message in a few words: "They said yes to Q-10432, PO 5512". */
export function answerHeading({ kind, words, quote: { id } }: Pick<QuoteAnswer, "kind" | "words"> & { quote: Pick<Quote, "id"> }, po?: string | null): string {
  switch (kind) {
    case "yes":
      return `They said yes to ${id}${po ? `, ${poWords(po)}` : ""}`;
    case "no":
      return `They said no to ${id}`;
    case "changes":
      return `They want changes to ${id}`;
    case "asks":
      return words.includes("?") ? `They ask about ${id}` : `They name ${id}`;
  }
}

const plainly = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
const onIt = ({ lines }: WorkingOrder) => lines.filter(({ removed }) => !removed);

/** The goods of an order are the ones we quoted: filing them would make a second order of the first. */
function isTheSame(order: WorkingOrder, quote: Quote): boolean {
  // Our paper names what it leaves out, so that comes back with it.
  const skipped = new Set(quote.notQuoted.map(({ text }) => plainly(text)));
  const isSkipped = (words: string) => [...skipped].some((text) => text.startsWith(words));
  const goods = onIt(order).filter(({ sku, source }) => sku !== null || !isSkipped(plainly(source.text)));
  return goods.length > 0 && sameGoods(goods.map(({ sku, qty }) => ({ skuId: sku?.id, qty })), quote);
}

type Answering = Pick<OpenOrder, "doc" | "result" | "work" | "order">;

export interface FirstAnswer {
  answer: NamedAnswer;
  /** What is still to be put on file, the likeliest first. Empty when all of it is. */
  steps: AnswerStep[];
  /** The goods on the order are the ones that were quoted. */
  isSame: boolean;
}

/**
 * What has to be said about a quote before the message is anything else: they took
 * it, turned it down or want it changed, or they sent its own goods back. Null when
 * the message is a request like any other.
 */
export function answerFirst(open: Answering, quotes: Quote[]): FirstAnswer | null {
  if (open.work.approved) return null;
  const answers = answersIn(open, quotes).map((answer): FirstAnswer => ({
    answer,
    steps: open.work.setAside ? [] : stepsAfter(answer.kind, answer.quote),
    // Goods of a quote we lost are nobody's order yet.
    isSame: settledAs(answer.quote) !== "lost" && isTheSame(open.order, answer.quote),
  }));
  return answers.find(({ answer, steps }) => answer.kind !== "asks" && steps.length > 0) ?? answers.find(({ isSame }) => isSame) ?? null;
}

/** Whether a message has done its work once this is on file for a quote it names. */
export function leavesQueue(open: Answering, quotes: Quote[], quoteId: string, step: AnswerStep): boolean {
  const answers = answersIn(open, quotes);
  if (answers.some(({ kind, quote }) => quote.id !== quoteId && kind !== "asks" && stepsAfter(kind, quote).length > 0)) return false;
  const about = answers.find(({ quote }) => quote.id === quoteId);
  if (!about) return false;
  if (step === "revise" || about.kind === "yes") return true;
  return about.kind !== "changes" && (onIt(open.order).length === 0 || isTheSame(open.order, about.quote));
}

/** What a message out of the queue was, when it was no request but an answer: "Order for Q-10432". */
export function outcomeOf(open: Pick<OpenOrder, "doc" | "result" | "work">, quotes: Quote[]): string | null {
  for (const { kind, quote } of answersIn(open, quotes)) {
    const settled = settledAs(quote);
    if (settled === "won" && kind !== "no") return `Order for ${quote.id}`;
    if (settled === "lost" && kind !== "yes") return `Called off ${quote.id}`;
    if (kind === "changes") return `Changes to ${quote.id}`;
  }
  // An answer all the same, to something that is not on file here.
  const { kind } = answerIn(open);
  const isAbout = kind === "no" || open.result.header.po !== null || numberNamed(open.doc) !== null;
  return open.result.lines.length === 0 && kind !== "asks" && isAbout ? "Set aside" : null;
}

/** What it says, in the words of a list. */
export const IN_THE_LIST: Record<AnswerKind, string> = {
  yes: "Said yes",
  no: "Called off",
  changes: "Wants changes",
  asks: "Names a quote",
};

/** What a message is about that has nothing else in it than a quote of ours, answered or not. */
export function aboutOneOf(open: Answering, quotes: Quote[]): FirstAnswer | null {
  const first = answerFirst(open, quotes);
  if (first || open.result.lines.length > 0) return first;
  const [answer] = answersIn(open, quotes);
  return answer ? { answer, steps: stepsAfter(answer.kind, answer.quote), isSame: false } : null;
}

/**
 * The same in the words of the inbox. Null when the message names no quote on file,
 * and when parts are left in it that have nothing to do with one.
 */
export function answerLabel(open: Answering, quotes: Quote[]): { label: string; detail: string } | null {
  const about = aboutOneOf(open, quotes);
  if (!about) return null;
  const { kind, words, quote } = about.answer;
  const isMore = about.isSame && kind === "asks";
  return { label: IN_THE_LIST[kind], detail: isMore ? "These are its goods" : words ? `\u201c${words}\u201d` : `${quote.id} is on file already` };
}
