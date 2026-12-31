import type { OpenOrder } from "@/lib/desk";
import { answerIn } from "@/lib/quote-answer";
import type { Span } from "@/lib/types";

/** "PO 5512", "Q-10414", "order #4471". */
const WHICH = /\bq-?\d{4,}|\b(?:order|quote|quotation|po|p\.o\.|rfq|job|so|invoice) ?(?:#|no\.?|number)? ?[a-z]{0,4}-?\d{2,}/i;

/** The words that call an order or a quote off, and where they stand. */
export interface CalledOff extends Span {
  words: string;
  /** They say which one, by its number. */
  isNamed: boolean;
}

/** What a message says that has no parts in it and calls something earlier off. Null for any other. */
export function calledOffIn(open: Pick<OpenOrder, "doc" | "result">): CalledOff | null {
  const { doc, result } = open;
  if (result.lines.length > 0) return null;
  const { kind, start, end, words } = answerIn(open);
  return kind === "no" ? { start, end, words, isNamed: result.header.po !== null || WHICH.test(doc.text) } : null;
}
