import { isAdded } from "@/lib/added-lines";
import type { CalledOff } from "@/lib/called-off";
import { poWords } from "@/lib/export/acceptance";
import { listed } from "@/lib/export/quote-sheet";
import type { NamedAnswer } from "@/lib/named-quote";
import { fitsSeveral, noMatchOf, type NoMatch } from "@/lib/no-match";
import type { LeftOver } from "@/lib/no-parts";
import { contactOf } from "@/lib/order-details";
import { helloIn } from "@/lib/quote-answer";
import { saidAtTheEnd } from "@/lib/sentences";
import type { OpenOrder } from "@/lib/store";
import type { Brand, QuoteStatus, SourceDoc } from "@/lib/types";
import { candidatesOn } from "./actions";
import { differences } from "./attributes";
import { asWritten, questionsOn, takenBackOn, type LineView, type TakenBack } from "./line-view";

/** First name of whoever wrote. A name that starts with an initial is used whole. */
export function writerOf({ doc, result }: Pick<OpenOrder, "doc" | "result">): string | null {
  const name = contactOf(result.header, doc)?.trim();
  if (!name) return null;
  const [first] = name.split(/\s+/);
  return first.length === 1 || first.endsWith(".") ? name : first;
}

/** What a reply to the contractor is written from. */
export interface ReplyFacts {
  doc: Pick<SourceDoc, "origin" | "channel" | "title" | "text" | "attachment">;
  /** Who gets it. Null when nobody signed. */
  writer: string | null;
  lines: LineView[];
  /** Full name of whoever is signed in. */
  me: string;
  brand: Pick<Brand, "name" | "phone">;
  /** Something they asked us, and the answer as far as we have it. */
  asked?: string;
  answer?: string | null;
  /** They call an earlier order off, and that is all they write. */
  off?: CalledOff | null;
  /** What they say about a quote of ours in a message without a part, how that quote stands, and the PO they give. */
  about?: { answer: NamedAnswer; status: QuoteStatus; po: string | null } | null;
  /** What else a message without a part is about. */
  left?: LeftOver | null;
}

const either = (choices: string[]) => `${choices.slice(0, -1).join(", ")} or ${choices.at(-1)}`;

/** "is that 16x25x1, 20x20x1 or 24x24x2?" */
function whichOne(view: LineView): string {
  const items = candidatesOn(view).flatMap(({ skuId }) => view.ctx.book.sku(skuId) ?? []);
  const apart = new Set(differences(items).map((ways) => ways.join(" ")));
  apart.delete("");
  const choices = apart.size > 1 ? [...apart] : items.map(({ brand, mpn }) => `${brand} ${mpn}`);
  return choices.length > 1 ? `is that ${either(choices)}?` : `do you mean ${choices[0]}?`;
}

const WHICH_ITEM: Record<NoMatch, string> = {
  unsaid: "which item is that? The part number or a photo of the label is enough.",
  earlier: "which order do you mean? A quote number or the date is enough.",
  unread: "I could not read that. Can you type what it says into your reply?",
  near: "can you send the part number, or a photo of the label?",
  none: "can you send the part number, or a photo of the label?",
};

/** "“6 QO120” and “2 QO230”: you also wrote “leave off the breakers”. Do you still want them?" */
function stillWanted({ at, words, title }: TakenBack, lines: LineView[]): string {
  const many = at.length > 1;
  if (at.length === lines.length) return `You ${words ? `wrote “${words}”` : many ? "crossed all of it out" : "crossed it out"}. Do you still want any of it?`;
  const which = at.length > 3 ? `${at.length} of the lines` : listed(at.map((n) => `“${asWritten(lines[n - 1].read)}”`));
  const mark = title.includes("empty") ? (many ? "left their boxes empty" : "left its box empty") : many ? "crossed them out" : "crossed it out";
  return `${which}: you ${words ? `also wrote “${words}”` : mark}. Do you still want ${many ? "them" : "it"}?`;
}

/**
 * What a line leaves open that only the person who wrote it can say. Null when
 * nothing does, or when an earlier line asks for this one too. lines are all of
 * the order.
 */
export function whatToAsk(view: LineView, lines: LineView[] = [view]): string | null {
  if (isAdded(view.read)) return null;
  const taken = takenBackOn(view.line, lines.map(({ line }) => line));
  if (taken) return taken.lineIds[0] === view.line.id ? stillWanted(taken, lines) : null;
  const open = new Set(questionsOn(view).map(({ kind }) => kind));
  const questions = [
    open.has("no-match") && !fitsSeveral(view.line) && WHICH_ITEM[noMatchOf(view.line) ?? "none"],
    (open.has("match") || (open.has("no-match") && fitsSeveral(view.line))) && whichOne(view),
    open.has("quantity") && "how many do you need?",
  ].filter((question) => question !== false);
  return questions.length > 0 ? `“${asWritten(view.read)}”: ${questions.join(" And ")}` : null;
}

/** They point at something that is not there. Only a request we hold in full can tell. */
function missing({ origin, text, attachment }: ReplyFacts["doc"]): string | null {
  if (origin !== "rfq" || attachment) return null;
  if (/\b(pics?|pictures?|photos?)\b/i.test(text)) return "You mention a picture, but none came with it.";
  return /\battach(ed|ment)\b/i.test(text) ? "You mention an attachment, but none came with it." : null;
}

const together = (...sentences: (string | null)[]) => sentences.filter(Boolean).join(" ");

/** Every question, and how many of the other lines are clear. first goes before them. */
function questionsIn(asks: string[], lines: LineView[], first: string | null): string[] {
  const onIt = lines.filter(({ line }) => !line.removed);
  const clear = onIt.filter((view) => whatToAsk(view, lines) === null).length;
  // Whether they still want something does not keep us from pricing the rest.
  const holdsUp = clear < onIt.length;
  return [
    together(
      first,
      `${asks.length === 1 ? "One question" : `${asks.length} questions`}${holdsUp ? ` before I can price ${lines.length > 1 ? "all of it" : "it"}` : ""}:`,
    ),
    "",
    ...(asks.length === 1 ? asks : asks.map((ask, i) => `${i + 1}. ${ask}`)),
    ...(clear > 0 ? ["", clear === 1 ? "The other line is clear." : `The other ${clear} lines are clear.`] : []),
  ];
}

/** Nobody can say yet what of it is still on the shelf, so this promises to look and no more. */
const WILL_LOOK = "I will see how far that order is and tell you what can still be stopped.";

/** What goes back about a quote of ours. */
function aboutTheirQuote({ answer: { kind, words, quote }, status, po }: NonNullable<ReplyFacts["about"]>): string[] {
  const { id } = quote;
  switch (kind) {
    case "yes":
      return [`Thank you. I have your order on quote ${id}${po ? `, ${poWords(po)}` : ""}.`];
    case "no":
      return status === "won"
        ? [`You wrote ${saidAtTheEnd(words)}`, "", WILL_LOOK]
        : [`Thank you for telling me. Nothing was ordered on quote ${id}, so there is nothing to stop. I will close it.`];
    case "changes":
      return [`You wrote ${saidAtTheEnd(words)}`, "", `I will change quote ${id} and send you the new one.`];
    case "asks":
      return [`You mention quote ${id}. What can I do for you on it?`];
  }
}

/** What goes back about a quote or a PO that nothing on file here goes by. */
function aboutUnknown(words: string, { says, quoteId, po }: NonNullable<LeftOver["named"]>): string[] {
  if (!quoteId) return [`Thank you. I have your ${poWords(po!)}. Which quote is it for? The number or the date is enough.`];
  const copy = `I could not find quote ${quoteId} here. Can you send me a copy of it?`;
  return says === "yes" ? [`Thank you for your order${po ? `, ${poWords(po)}` : ""}. ${copy}`] : [...(words ? [`You wrote ${saidAtTheEnd(words)}`, ""] : []), copy];
}

/** What goes back where no part was found: an answer to what they do say, or a question for the part. */
function withoutPart({ doc, off, about, left }: ReplyFacts): string[] {
  if (about) return aboutTheirQuote(about);
  if (off) {
    const which = "Which order do you mean? A quote number, your PO number or the date is enough. I will tell you what can still be stopped.";
    return [`You wrote ${saidAtTheEnd(off.words)}`, "", off.isNamed ? WILL_LOOK : which];
  }
  if (left?.named) return aboutUnknown(left.words, left.named);
  if (left?.kind === "waiting") return [`You wrote ${saidAtTheEnd(left.words)}`, "", "I will look into it and get back to you."];
  const nothing =
    left?.kind === "elsewhere"
      ? `You wrote “${left.words.replace(/[.\s]+$/, "")}”, but I could not find a part number or a description in what came with it.`
      : left?.kind === "picture"
        ? "I could not read the picture in your message."
        : "I could not find a part number or a description in your message.";
  return [
    together(nothing, left?.kind === "picture" ? null : missing(doc)),
    "",
    "Can you send me the part number, or a photo of the label on the old one? Then I can give you a price and tell you when you can have it.",
  ];
}

export const somethingToAsk = (lines: LineView[]): boolean =>
  lines.length === 0 || lines.some((view) => whatToAsk(view, lines) !== null);

/**
 * One message with every open question in it, or one that asks for a part when
 * none was named. When it answers a question of theirs, that comes first, and at
 * is where the answer goes.
 */
export function writeReply(facts: ReplyFacts): { subject: string; body: string; at: number | null } {
  const { doc, writer, lines, me, brand, answer, about, left } = facts;
  // A question that is all there is to answer leads the message, whichever button opened it.
  const asked = facts.asked ?? (lines.length === 0 && !about && left?.kind === "question" ? left.words : undefined);
  const asks = lines.flatMap((view) => whatToAsk(view, lines) ?? []);
  const pointing = lines.some(({ line }) => noMatchOf(line) === "unsaid");
  const theirs = asked ? [`You asked: “${asked.slice(helloIn(asked))}”`, answer ?? ""] : [];
  const ours = asks.length > 0 ? questionsIn(asks, lines, pointing ? missing(doc) : null) : asked ? [] : withoutPart(facts);
  const questions = [...theirs, ...(theirs.length > 0 && ours.length > 0 ? [""] : []), ...ours];
  const texted = doc.channel === "text";
  const hello = writer ? `Hi ${writer},` : "Hello,";
  const written = texted
    ? [`${hello} this is ${me.split(" ")[0]} at ${brand.name.replace(/\.?$/, ".")}`, "", ...questions]
    : [hello, "", ...questions, "", me, `${brand.name}, ${brand.phone}`];
  const body = written.join("\n");
  const at = asked ? body.indexOf(theirs.join("\n")) + theirs.join("\n").length : null;
  return { subject: `Re: ${doc.title.replace(/^re:\s*/i, "")}`, body, at };
}
