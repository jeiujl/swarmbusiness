import { isAdded } from "@/lib/added-lines";
import { fitsSeveral, noMatchOf, type NoMatch } from "@/lib/no-match";
import type { OpenOrder } from "@/lib/store";
import type { Brand, SourceDoc } from "@/lib/types";
import { candidatesOn } from "./actions";
import { differences } from "./attributes";
import { asWritten, questionsOn, type LineView } from "./line-view";

/** First name of whoever wrote. A name that starts with an initial is used whole. */
export function writerOf({ doc, result }: Pick<OpenOrder, "doc" | "result">): string | null {
  const name = (doc.from?.name ?? result.header.contact)?.trim();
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
  unread: "I cannot open that one here. Can you send it as a PDF, or type what is in it?",
  near: "can you send the part number, or a photo of the label?",
  none: "can you send the part number, or a photo of the label?",
};

/** What a line leaves open that only the person who wrote it can say. Null when nothing does. */
export function whatToAsk(view: LineView): string | null {
  if (isAdded(view.read)) return null;
  const open = new Set(questionsOn(view).map(({ kind }) => kind));
  const questions = [
    open.has("no-match") && !fitsSeveral(view.line) && WHICH_ITEM[noMatchOf(view.line) ?? "none"],
    (open.has("match") || (open.has("no-match") && fitsSeveral(view.line))) && whichOne(view),
    open.has("quantity") && "how many do you need?",
  ].filter((question) => question !== false);
  return questions.length > 0 ? `"${asWritten(view.read)}": ${questions.join(" And ")}` : null;
}

/** They point at something that is not there. Only a request we hold in full can tell. */
function missing({ origin, text, attachment }: ReplyFacts["doc"]): string | null {
  if (origin !== "rfq" || attachment) return null;
  if (/\b(pics?|pictures?|photos?)\b/i.test(text)) return "You mention a picture, but none came with it.";
  return /\battach(ed|ment)\b/i.test(text) ? "You mention an attachment, but none came with it." : null;
}

const together = (...sentences: (string | null)[]) => sentences.filter(Boolean).join(" ");

function questionsIn(asks: string[], total: number, first: string | null): string[] {
  const all = total > 1 ? "all of it" : "it";
  const clear = total - asks.length;
  return [
    together(first, `${asks.length === 1 ? "One question" : `${asks.length} questions`} before I can price ${all}:`),
    "",
    ...(asks.length === 1 ? asks : asks.map((ask, i) => `${i + 1}. ${ask}`)),
    ...(clear > 0 ? ["", clear === 1 ? "The other line is clear." : `The other ${clear} lines are clear.`] : []),
  ];
}

export const somethingToAsk = (lines: LineView[]): boolean =>
  lines.length === 0 || lines.some((view) => whatToAsk(view) !== null);

/**
 * One message with every open question in it, or one that asks for a part when
 * none was named. When it answers a question of theirs, that comes first, and at
 * is where the answer goes.
 */
export function writeReply({ doc, writer, lines, me, brand, asked, answer }: ReplyFacts): { subject: string; body: string; at: number | null } {
  const asks = lines.flatMap((view) => whatToAsk(view) ?? []);
  const pointing = lines.some(({ line }) => noMatchOf(line) === "unsaid");
  const theirs = asked ? [`You asked: "${asked}"`, answer ?? ""] : [];
  const ours =
    asks.length > 0
      ? questionsIn(asks, lines.length, pointing ? missing(doc) : null)
      : asked
        ? []
        : [
          together("I could not find a part number or a description in your message.", missing(doc)),
          "",
          "Can you send me the part number, or a photo of the label on the old one? Then I can give you a price and tell you when you can have it.",
        ];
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
