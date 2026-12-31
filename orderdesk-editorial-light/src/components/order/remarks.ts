import type { RemarkId } from "@/components/workbench/marks";
import { isAdded } from "@/lib/added-lines";
import { resultFor } from "@/lib/desk";
import { money, plural } from "@/lib/format";
import type { OpenOrder } from "@/lib/store";
import type { EngineResult, Remark, Span } from "@/lib/types";

/** What the message says besides the lines, and what somebody can do about each. */

/** What one press does about a sentence. Nothing for the ones that only have to be read. */
export type RemarkStep =
  | { kind: "account"; customerId: string; name: string }
  | { kind: "line"; span: Span }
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

/** Everything they say that no line uses, in reading order. Empty when no line was found at all: the page is about the message then. */
export function remarksOf({ doc, result, work, order, ctx }: OpenOrder): Remark[] {
  if (order.lines.length === 0) return [];
  // An account chosen by hand answers some of them, and what they wrote still stands there.
  const { remarks } = work.customerId === undefined ? result : resultFor(doc, undefined, ctx.book, ctx.rules);
  const byHand = result.lines.filter(isAdded);
  const isFree = ({ start, end }: Remark) => !byHand.some(({ source }) => source.start < end && source.end > start);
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

/** The sentences no line uses, each with what follows from it. Nothing changes a filed order, but it can still be answered. */
export function saidBesides(open: OpenOrder): Said[] {
  return remarksOf(open).map((remark) => {
    const words = wordsOf(open.doc.text, remark);
    const { note, step } = about(remark, words, open);
    return { id: remarkId(remark), words, note, step: open.work.approved && step?.kind !== "reply" ? null : step };
  });
}
