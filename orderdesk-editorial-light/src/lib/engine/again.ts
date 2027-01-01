import { indexCatalog, type Item } from "@/lib/engine/book-index";
import { convertedFor } from "@/lib/engine/assemble";
import { inPlainLetters } from "@/lib/engine/letters";
import { LineFinder } from "@/lib/engine/lines";
import { Matcher } from "@/lib/engine/match";
import { names, type Piece } from "@/lib/engine/pieces";
import { EARLIER_ORDER, timesOver } from "@/lib/engine/request";
import { openPage } from "@/lib/engine/run";
import type { Book, EngineInput } from "@/lib/types";

/**
 * "Same as last time, but double the wire" changes an order that is not in the
 * text. Once a person has said which one, this works out how many of each they
 * want now, so that the "but" is not overlooked.
 */

export interface AgainCount {
  /** How many this time. */
  qty: number;
  why:
    /** As many as they had then. */
    | "same"
    /** Their words change it: "double the wire", "no connectors". */
    | "said"
    /** Their words could be about this one or another: "40 of the breakers", and they had two kinds. */
    | "unclear"
    /** They name this very item with a count, so the request has a line for it. */
    | "own-line";
}

/** Sure enough of an item to take it for the one they mean. */
const SURE = 70;
/** What leads from the old order to what is different: "same as last time but". */
const LEADS_ON = /^[ ,;:.\u2013\u2014-]{0,3}(?:(?:but|except(?: for)?|only|just|with|and|this time|please|pero)\b[ ,]{0,2}){0,3}/;
/** Ways to say "not that one" that only make sense about a list both sides know. */
const WITHOUT = /\b(?:without|minus|less|no|not|skip|hold)(?: any| the| of the)? (?=[a-z0-9#/"-]{2,})(?!(?:later|more|than|rush|hurry|problem|subs?|substitut\w+|need|longer)\b)/g;
/** "Twice as much wire" is "double the wire", and "40 of the breakers" is "40 breakers". */
const REWORDED: [RegExp, string][] = [
  [/\btwice (?:as (?:much|many)|the)(?: of the)? /g, "double the "],
  [/\bdouble(?: up)?(?: on)? (?!the|that|all|everything|both|it)/g, "double the "],
  [/\bhalf (?:as (?:much|many)|of)(?: the)? /g, "half the "],
  [/\b(\d{1,5}) of the /g, "$1 "],
];
/** In front of a count that comes on top. */
const ON_TOP = /\b(?:plus|add|also|another|extra|additional|and)(?: (?:an?|the|me|us|in|on))? ?$/;

/** What a thing is, by its own noun, the last word of its kind or the shelf it stands on: THHN is a building wire. */
const isKind = ({ nouns, sku: { kind, category } }: Item, meaning: string) => nouns.has(meaning) || kind.split(" ").at(-1) === meaning || category === meaning || category === `${meaning}s`;

export function countsAgain(input: Pick<EngineInput, "text" | "from">, past: { skuId: string; qty: number }[], book: Book): AgainCount[] {
  const counts = past.map(({ qty }): AgainCount => ({ qty, why: "same" }));
  const index = indexCatalog(book);
  const items = past.map(({ skuId }) => index.items.find((item) => item.sku.id === skuId) ?? null);

  const [top] = openPage({ ...input, text: inPlainLetters(input.text).text }, index).sections;
  if (!top) return counts;
  const said = top.request.map((row) => row.text).join("\n");
  const back = EARLIER_ORDER.exec(said);
  if (!back) return counts;
  const times = timesOver(said.slice(0, back.index), said.slice(back.index + back[0].length));
  if (times !== null && times > 0) return past.map(({ qty }) => ({ qty: qty * times, why: "said" }));
  const [before, after] = [said.slice(0, back.index), said.slice(back.index + back[0].length).replace(LEADS_ON, "")];
  const rest = REWORDED.reduce((text, [pattern, words]) => text.replace(pattern, words), `${before}\n${after}`.replace(WITHOUT, "scratch the "));

  const page = openPage({ text: rest }, index);
  const matcher = new Matcher(index, new Set());
  const finder = new LineFinder(page.text, page.reader, index, matcher, () => false);
  /** Everything on the old order that some words are about, and whether they fit it to the last word. */
  const meant = ({ answer, ask }: Piece): { about: number[]; fits: boolean } => {
    const named = answer.match ? items.indexOf(answer.match.item) : -1;
    if (named >= 0) return { about: [named], fits: true };
    const own = { ...ask, words: ask.words.filter(({ lent }) => !lent) };
    const picked = matcher.pickAll(own, items);
    // "The wire" is no wire nut, though the word stands in its name, and "no motor" leaves the contactors on.
    const said = own.words.filter(({ role }) => role === "noun").flatMap(({ token }) => token.means);
    const main = picked.filter((i) => said.length === 0 || said.some((meaning) => isKind(items[i]!, meaning)));
    if (main.length > 0) return { about: main, fits: true };
    if (picked.length > 0) return { about: picked, fits: false };
    // "Make the romex 14/2": it is about the romex, and we have none like that on the list.
    const things = { ...own, words: own.words.filter(({ role }) => role === "noun") };
    const kind = matcher.ofKind(own, items);
    const fits = kind.length > 0 && !own.words.some(({ role }) => role === "fact");
    return { about: kind.length > 0 ? kind : matcher.pickAll(things, items), fits };
  };
  /** Named, and rightly left alone. */
  const settled = new Set<number>();
  const set = (i: number, qty: number, why: AgainCount["why"]) => (counts[i] = { qty, why });
  const amount = (i: number, piece: Piece) => convertedFor(items[i]!.sku, piece, piece.reading).converted.qty;

  for (const one of finder.find(page.sections.flatMap((section) => section.request))) {
    if ("change" in one) {
      const { cue, piece, all } = one.change;
      const everything = { about: counts.map((_, i) => i), fits: true };
      const { about, fits } = all && (cue === "double" || cue === "halve") ? everything : names(piece) ? meant(piece) : { about: [], fits: true };
      for (const i of about) {
        const { qty } = counts[i];
        if (!fits) set(i, qty, "unclear");
        else if (cue === "remove") set(i, 0, "said");
        else if (cue === "double") set(i, qty * 2, "said");
        else if (cue === "halve") set(i, Math.ceil(qty / 2), "said");
        else if (piece.reading.qty === null || about.length > 1) set(i, qty, "unclear");
        else set(i, cue === "more" ? qty + amount(i, piece) : amount(i, piece), "said");
      }
    } else if ("draft" in one && names(one.draft.piece) && one.draft.piece.reading.qty !== null) {
      const { piece } = one.draft;
      const { match } = piece.answer;
      // "And 3 QO230": another item altogether is a line of the request.
      if (match && match.confidence >= SURE && !items.includes(match.item)) continue;
      const { about, fits } = meant(piece);
      const start = page.atoms[piece.ranges[0][0]].start;
      const onTop = ON_TOP.test(page.text.slice(Math.max(0, start - 24), start));
      for (const i of about) {
        const own = match !== null && match.item === items[i] && match.confidence >= 90;
        // "Plus 3 QO120": a line of its own, on top of what they had.
        if (own && onTop) {
          settled.add(i);
          continue;
        }
        if (own) set(i, 0, "own-line");
        else if (about.length > 1 || !fits) set(i, counts[i].qty, "unclear");
        else set(i, amount(i, piece) + (onTop ? counts[i].qty : 0), "said");
      }
    }
  }
  // "QO130 instead of QO120": an item they name and we could do nothing with is for a person.
  for (const { hits } of page.reader.tokens(0, page.atoms.length)) {
    for (const { item, how } of hits) {
      const i = how === "exact" ? items.indexOf(index.items[item]) : -1;
      if (i >= 0 && counts[i].why === "same" && !settled.has(i)) set(i, counts[i].qty, "unclear");
    }
  }
  return counts;
}
