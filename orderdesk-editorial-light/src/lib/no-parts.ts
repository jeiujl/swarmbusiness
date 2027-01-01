import { fileNoteIn } from "@/lib/attached";
import type { OpenOrder } from "@/lib/desk";
import { runEngine } from "@/lib/engine";
import { splitMessages } from "@/lib/engine/messages";
import { sentencesOf } from "@/lib/engine/sentences";
import { textRows, type TextRow } from "@/lib/engine/rows";
import { atomize, plain } from "@/lib/engine/text";
import { poWords } from "@/lib/export/acceptance";
import { answerHeading, IN_THE_LIST, numberNamed } from "@/lib/named-quote";
import { answerIn, helloIn, type AnswerKind } from "@/lib/quote-answer";
import type { EngineResult, SourceDoc, Span } from "@/lib/types";

/**
 * What is left to do about a message in which nothing can be quoted. Only where
 * nobody asks for anything may it be taken for chatter: a picture, a subject or a
 * question may be a real order that we could not read.
 */
export type LeftKind =
  /** Somebody wants to sell to us. */
  | "sales"
  /** Thanks, an automatic answer, a receipt. */
  | "nothing"
  /** They go by the number of a quote, or send a PO. Whoever knows the quote on file asks about that first. */
  | "number"
  /** The goods stand in the subject. */
  | "subject"
  | "picture"
  /** A tab, a page or a list that is not in the text. */
  | "elsewhere"
  | "question"
  /** They had trouble with an order, or want to be called. */
  | "waiting"
  /** Words about goods that name nothing we know. */
  | "goods"
  | "unclear";

export interface LeftOver extends Span {
  kind: LeftKind;
  /** Their words it goes by. Without a place in the text where they come from the subject, or where there are none. */
  words: string;
  /** The row of the first picture in the message, for whoever types in what it shows. */
  picture: Span | null;
  /** Only for a "number": what they say about the quote, and the numbers as far as they give them. */
  named?: { says: AnswerKind; quoteId: string | null; po: string | null };
}

const LEFT_WORDS: Record<Exclude<LeftKind, "number">, { heading: string; note: string }> = {
  sales: { heading: "No parts in this message", note: "It reads like somebody who wants to sell to you." },
  nothing: { heading: "No parts in this message", note: "Nobody asks for anything in it." },
  subject: { heading: "What they want is in the subject", note: "It does not stand in the text, so it was not read. Read both as one request." },
  picture: { heading: "There is a picture in this message", note: "We do not read pictures, and what they want may be in it. Look at it in your mail and type in what it says, or ask them." },
  elsewhere: { heading: "What they want is not in this text", note: "Look at what they point to and type in what it says, or ask them." },
  question: { heading: "They ask you something", note: "There is nothing to quote in it, but they wait for an answer." },
  waiting: { heading: "They wait to hear from you", note: "There is nothing to quote in it. Look into it, then write back or call." },
  goods: { heading: "They name something we could not place", note: "Add it as a line, or ask them which one they mean." },
  unclear: { heading: "No parts in this message", note: "" },
};

/** What the page and the run say of it. */
export function leftWords({ kind, words, named }: LeftOver): { heading: string; note: string } {
  if (kind !== "number") return LEFT_WORDS[kind];
  const { says, quoteId, po } = named!;
  return quoteId
    ? {
        heading: answerHeading({ kind: says, words, quote: { id: quoteId } }, po),
        note: "No quote on file here goes by that number. Look for it in the ERP, or ask them to send it.",
      }
    : { heading: `They send ${poWords(po!)}`, note: "It does not say which quote it is for. Look for an open quote of theirs, or ask them." };
}

/** The same for a list, for whoever answers a quote that is not on file here. Null for any other message. */
export function numberLabel(open: Pick<OpenOrder, "doc" | "result">): { label: string; detail: string } | null {
  if (open.result.lines.length > 0) return null;
  const { words, named } = leftOver(open);
  if (!named || named.says === "no") return null;
  return named.quoteId
    ? { label: IN_THE_LIST[named.says], detail: `${named.quoteId} is not on file here` }
    : { label: "Sends a PO", detail: `\u201c${words}\u201d` };
}

const PLACE = "tab|sheet|page|list|attach(?:ed|ment)|pics?|pictures?|photos?|images?|files?|drawings?|prints?|spreadsheet|pdf|screenshot|scan";
const POINTS = new RegExp(
  String.raw`\b(?:see|check|look (?:at|in|on)|open|refer to|quote|price|per|as per|on|in)\b[^.?!]{0,24}\b(?:${PLACE})\b|\b(?:${PLACE}|po|order|quote|rfq)s? (?:is |are )?(?:attached|enclosed|below)\b|\battached (?:is|are|please|you)\b`,
);
/** "get these ready for Jim": something is meant that the words do not name. */
const POINTS_AT_IT = /\b(?:these|those|this one|this|the following|as shown|circled|marked)\b/;
const SEE_SUBJECT = /\b(?:see|per|in|on|read) (?:the |my )?(?:subject|title|header)\b/;
const CALL_US = /\b(?:call|ring|phone|text) (?:me|us|him|her)\b|\b(?:me|us) a (?:call|ring|shout)\b|\bget back to (?:me|us)\b|\blet (?:me|us) know\b|\bwaiting (?:on|for) (?:you|your|an answer)\b/;
const TROUBLE =
  /\b(?:crushed|damaged|broken|cracked|dented|defective|leak(?:s|ing)|shorted|missing|wrong|never (?:came|arrived|showed|got)|did ?n[o']?t (?:come|arrive|show|get)|not happy|credit(?:ing|ed)?|return(?:ed|ing)?|rma|warranty|refund|complain)\b/;
/** Whoever writes one of these wants something, however nicely the rest of it reads. */
const WANTS = /\?|\b(?:need|needs|want|wants|quote|price|pricing|order|ship|deliver|send|looking for|please|pls|plz|can you|could you|pick(?:ed|ing)? up|hold)\b/;
const NICE =
  /\b(?:thanks|thank you|thx|got it|received|sounds good|no worries|no problem|you'?re welcome|perfect|great|awesome|appreciate|congrat(?:s|ulations)|happy (?:holidays|new year|birthday|friday)|merry christmas|have a (?:good|great|nice|safe)|see you)\b/;
const AUTOMATIC =
  /\b(?:out of (?:the )?office|on (?:vacation|leave|pto)|automatic(?:ally)? (?:reply|generated)|auto-?reply|do not reply|no-?reply|verification code|one[- ]time (?:code|password)|(?:received|processed) your payment|payment (?:was |has been )?(?:received|processed)|unsubscribe|undeliverable|delivery (?:status notification|has failed))\b/;
const SALES = /\bsales message\b/i;
/** "Thanks for the quick work on PO 5512", "We received your payment for PO 5512": none is sent with it. */
const ABOUT_A_PO = /\b(?:thanks|thank you|thx) for\b|\b(?:received|paid|payment|invoiced?)\b/i;

/** "[cid:image001.png@01DC]", "[image: logo]": what a mail program leaves where a picture stood. */
const PICTURE_ROW = /^\[(?:cid:|image[:\]])/i;
const isPicture = ({ text }: TextRow): boolean => PICTURE_ROW.test(text) || fileNoteIn(text)?.kind === "picture";

const FORWARDED = /^(?:(?:fwd?|wg)\s*:\s*)+/i;
const REPLIED = /^(?:re|aw|sv)\s*:/i;

/** Goods in a subject count when the message is the first one under it. Below an answer they have been talked about. */
function namesGoods(subject: string, receivedAt: string): boolean {
  return !REPLIED.test(subject) && runEngine({ text: subject, receivedAt }).lines.length > 0;
}

function find({ doc, result }: Pick<OpenOrder, "doc" | "result">): LeftOver {
  const text = plain(doc.text);
  const [newest] = splitMessages(doc.text, textRows(text, atomize(text)));
  const rows = newest?.body ?? [];
  const [pictured] = rows.filter(isPicture);
  const picture = pictured ? { start: pictured.start, end: pictured.end } : null;
  const without = (kind: LeftKind, words = ""): LeftOver => ({ kind, words, start: 0, end: 0, picture });
  const at = (kind: LeftKind, span: Span | undefined): LeftOver => {
    if (!span) return without(kind);
    const start = span.start + helloIn(doc.text.slice(span.start, span.end));
    return { kind, start, end: span.end, words: doc.text.slice(start, span.end).replace(/\s+/g, " ").trim(), picture };
  };
  if (result.ignored.some(({ reason }) => SALES.test(reason))) return without("sales");
  const sentences = sentencesOf(text, rows.filter((row) => !isPicture(row) && fileNoteIn(row.text) === null));
  const said = (pattern: RegExp) => sentences.find((one) => pattern.test(one.text));
  const isNice = said(NICE) || said(AUTOMATIC);
  const isChatter = isNice && !sentences.some((one) => WANTS.test(one.text) && !AUTOMATIC.test(one.text));

  const { kind: says, ...answer } = answerIn({ doc, result });
  const quoteId = numberNamed(doc);
  const po = result.header.po?.value ?? null;
  const number: LeftOver = { ...answer, kind: "number", picture, named: { says, quoteId, po } };
  const tells = says === "yes" || says === "changes";
  if (quoteId && tells) return number;

  const subject = doc.title.replace(FORWARDED, "").trim();
  const isGiven = doc.origin !== "paste" || doc.title !== "Pasted request";
  if (isGiven && subject && (said(SEE_SUBJECT) || namesGoods(subject, doc.receivedAt))) return without("subject", subject);

  const meant = said(POINTS) ?? said(POINTS_AT_IT);
  if (picture && meant) return at("picture", meant);
  if (said(POINTS)) return at("elsewhere", said(POINTS));
  if (quoteId && !isChatter) return number;
  const isIn = ({ start, end }: Span) => newest !== undefined && rows.length > 0 && start >= rows[0].start && end <= rows.at(-1)!.end;
  const remark = (topic: string) => result.remarks.find((one) => one.topic === topic && isIn(one) && fileNoteIn(`[${doc.text.slice(one.start, one.end)}]`) === null);
  const question = remark("question") ?? said(/\?$/);
  if (question) return at("question", question);
  if (picture) return without("picture");
  const waiting = said(CALL_US) ?? remark("earlier-order") ?? said(TROUBLE);
  if (waiting) return at("waiting", waiting);
  if (remark("goods")) return at("goods", remark("goods"));
  if (po && tells && !ABOUT_A_PO.test(answer.words)) return number;
  return without(isChatter ? "nothing" : "unclear");
}

const known = new WeakMap<EngineResult, { doc: SourceDoc; left: LeftOver }>();

/** The rule, worked out once for each reading: the page, the list and the run all ask for it. */
export function leftOver({ doc, result }: Pick<OpenOrder, "doc" | "result">): LeftOver {
  const last = known.get(result);
  if (last?.doc === doc) return last.left;
  const left = find({ doc, result });
  known.set(result, { doc, left });
  return left;
}

/** Whether nobody wants anything, so that the message may leave the queue with one press. */
export const asksForNothing = (left: LeftOver): boolean => left.kind === "sales" || left.kind === "nothing";
