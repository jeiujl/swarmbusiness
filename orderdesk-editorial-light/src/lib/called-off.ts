import type { OpenOrder } from "@/lib/desk";
import type { Span } from "@/lib/types";

/** "Please cancel the whole order", "disregard my last email". */
const OFF = /\b(?:cancel\w*|call(?:ed|ing)? (?:it |this |that )?off|void|scrap|scratch|kill|never ?mind|nvm|disregard|forget)\b/i;
/** "Please don't cancel it": quite the opposite. */
const NOT_OFF = /\b(?:don'?t|do not|not|never|without)(?: \w+){0,2} (?:cancel|void|scrap|scratch|kill|forget)/i;
/** "Hi Renee," in front of it. */
const GREETING = /^(?:hi|hey|hello|(?:good )?(?:morning|afternoon|evening))\b[^,.!:;]{0,30}[,.!:;-]\s*/i;
/** "PO 5512", "Q-10414", "order #4471". */
const WHICH = /\bq-?\d{4,}|\b(?:order|quote|quotation|po|p\.o\.|rfq|job|so|invoice) ?(?:#|no\.?|number)? ?[a-z]{0,4}-?\d{2,}/i;

/** The words that call an order off, and where they stand. */
export interface CalledOff extends Span {
  words: string;
  /** They say which order, by its number. */
  isNamed: boolean;
}

/** What a message says that has no parts in it and calls an earlier order off. Null for any other. */
export function calledOffIn({ doc, result }: Pick<OpenOrder, "doc" | "result">): CalledOff | null {
  if (result.lines.length > 0) return null;
  for (const { topic, start: from, end } of result.remarks) {
    if (topic !== "change") continue;
    const start = from + (GREETING.exec(doc.text.slice(from, end))?.[0].length ?? 0);
    const words = doc.text.slice(start, end).replace(/\s+/g, " ").trim();
    if (OFF.test(words) && !NOT_OFF.test(words)) return { start, end, words, isNamed: result.header.po !== null || WHICH.test(doc.text) };
  }
  return null;
}
