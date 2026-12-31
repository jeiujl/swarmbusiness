import type { RemarkId } from "@/components/workbench/marks";
import { isAdded } from "@/lib/added-lines";
import { fileNoteIn } from "@/lib/attached";
import { resultFor } from "@/lib/desk";
import { money, plural } from "@/lib/format";
import { numberNamed } from "@/lib/named-quote";
import { leftOver } from "@/lib/no-parts";
import { answerIn } from "@/lib/quote-answer";
import type { OpenOrder } from "@/lib/store";
import type { EngineResult, Remark, Span } from "@/lib/types";

/** What the message says besides the lines, and what somebody can do about each. */

/** What one press does about a sentence. Nothing for the ones that only have to be read. */
export type RemarkStep =
  | { kind: "account"; customerId: string; name: string }
  | { kind: "line"; span: Span }
  /** A picture that may hold more than a logo. row is where it stands in the text. */
  | { kind: "text"; row: Span }
  /** answer is what to say, as far as the file knows it. */
  | { kind: "reply"; answer: string | null };

export interface Said {
  id: RemarkId;
  /** Their words, on one line. */
  words: string;
  /** What we know about it, or what follows from it. */
  note: string | null;
  step: RemarkStep | null;
}

export const remarkId = ({ start }: Pick<Remark, "start">): RemarkId => `said-${start}`;

const wordsOf = (text: string, { start, end }: Span) => text.slice(start, end).replace(/\s+/g, " ").trim();

/** What a message without a part is about, where it stands in the text: an answer to a quote, an order called off, a question. */
function gistOf(open: OpenOrder): Span | null {
  const answer = answerIn(open);
  const isAnswer = answer.kind === "no" || (answer.kind !== "asks" && numberNamed(open.doc) !== null);
  const { start, end } = isAnswer ? answer : leftOver(open);
  return end > start ? { start, end } : null;
}

/** Everything they say that no line uses, in reading order. Without a line, what the message is about is one of them. */
export function remarksOf(open: OpenOrder): Remark[] {
  const { doc, result, work, order, ctx } = open;
  if (order.lines.length === 0) {
    const gist = gistOf(open);
    if (!gist) return result.remarks;
    const isIn = ({ start, end }: Remark) => start < gist.end && end > gist.start;
    const about: Remark = { ...(result.remarks.find(isIn) ?? { topic: "change" }), ...gist };
    return [about, ...result.remarks.filter((remark) => !isIn(remark))].sort((a, b) => a.start - b.start);
  }
  // An account chosen by hand answers some of them, and what they wrote still stands there.
  const { remarks } = work.customerId === undefined ? result : resultFor(doc, undefined, ctx.book, ctx.rules);
  const byHand = result.lines.filter(isAdded);
  // "But double the wire" was on show and counted with when the earlier order was put on this one.
  const repeats = work.added?.some(({ from }) => from) ?? false;
  const isFree = ({ topic, start, end }: Remark) =>
    !(repeats && topic === "change") && !byHand.some(({ source }) => source.start < end && source.end > start);
  return remarks.every(isFree) ? remarks : remarks.filter(isFree);
}

/** The engine's answer as it is drawn on the document. */
export function withRemarks(open: OpenOrder): EngineResult {
  const remarks = remarksOf(open);
  return remarks === open.result.remarks ? open.result : { ...open.result, remarks };
}

const ABOUT_LAST_TIME = /\b(?:pay|paid|price|cost|charged?)\b.*\b(?:last|before|previous)|\blast\b.*\b(?:pay|paid|price|cost|charged?)\b/i;

/** "Can you deliver before 8": whatever it is about, they wait for an answer. */
const ASKS_US = /\?$|^(?:can|could|will|would|do|did|are|when|what time|how (?:soon|late|early)) (?:can |could |will |do )?(?:you|u|ya|we|it|they)\b/i;

/** "What did we pay for the C230A last time": the items on the order they name, with what this account paid. */
export function paidBefore({ ctx, order }: Pick<OpenOrder, "ctx" | "order">, words: string): string | null {
  const { customer } = ctx;
  if (!customer || !ABOUT_LAST_TIME.test(words)) return null;
  const said = words.toLowerCase();
  const items = new Set(order.lines.flatMap(({ sku }) => (sku && said.includes(sku.mpn.toLowerCase()) ? [sku] : [])));
  const paid = [...items].flatMap(({ id, mpn }) => {
    const last = customer.lastPaid[id];
    return last ? [`${money(last.price)} for ${mpn}, ${plural(last.daysAgo, "day")} ago`] : [];
  });
  return paid.length > 0 ? paid.join(" and ") : null;
}

function about(remark: Remark, words: string, open: OpenOrder): Pick<Said, "note" | "step"> {
  const { customer, book } = open.ctx;
  switch (remark.topic) {
    case "bill-to": {
      const payer = book.customer(remark.customerId);
      if (!payer) return { note: null, step: null };
      if (payer.id === customer?.id) return { note: `The quote is for ${payer.name}.`, step: null };
      return { note: null, step: { kind: "account", customerId: payer.id, name: payer.name } };
    }
    case "tax":
      return {
        note: customer?.taxExempt ? "This account pays no sales tax." : "The quote charges sales tax until the certificate is on file.",
        step: null,
      };
    case "goods":
      return { note: null, step: { kind: "line", span: remark } };
    case "question": {
      const paid = paidBefore(open, words);
      return { note: paid && `They paid ${paid}.`, step: { kind: "reply", answer: paid && `You paid ${paid}.` } };
    }
    default:
      return { note: null, step: ASKS_US.test(words) ? { kind: "reply", answer: null } : null };
  }
}

/** A file nobody could read, by its name. The rest of its row is ours and not theirs. */
function aboutFile({ start, end }: Remark, words: string): Pick<Said, "words" | "note" | "step"> | null {
  const file = fileNoteIn(`[${words}]`);
  if (!file) return null;
  if (file.kind !== "picture") return { words: file.name, note: "Attached, and not read.", step: null };
  return { words: file.name, note: "A picture in the message. Most of them are logos.", step: { kind: "text", row: { start: start - 1, end: end + 1 } } };
}

/** The sentences no line uses, each with what follows from it. Nothing changes a filed order, but it can still be answered. */
export function saidBesides(open: OpenOrder): Said[] {
  return remarksOf(open).map((remark) => {
    const words = wordsOf(open.doc.text, remark);
    const file = aboutFile(remark, words);
    const said = about(remark, words, open);
    const step = file ? file.step : said.step;
    return {
      id: remarkId(remark),
      words: file?.words ?? words,
      note: said.note ?? file?.note ?? null,
      step: open.work.approved && step?.kind !== "reply" ? null : step,
    };
  });
}
