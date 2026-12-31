import { GROUPS } from "@/lib/engine/amounts";
import type { Piece } from "@/lib/engine/pieces";
import { isSize } from "@/lib/engine/numbers";
import type { Group } from "@/lib/engine/segments";
import type { Token } from "@/lib/engine/tokens";

/**
 * Tells words that ask for goods from words that only mention them. "2 cases of
 * 20x20x1" is a line, and "2 cases of the 20x20x1 were crushed" is not.
 */

const oneOf = (...phrases: string[]) => phrases.join("|");

/** Goods that are here already, came wrong, or nobody wants. */
const TALKING = oneOf(
  "(?:don't|dont|do not|doesn't|does not|didn't|did not|won't|will not|not|no longer|never) (?:need|want|order|add)(?:ed)?(?: to (?:order|buy|send|get))?",
  "received", "got (?:the|your|my|our|his|here)", "arrived", "showed up", "never (?:came|showed|arrived|got)",
  "(?:you|they|he|she|you guys|driver) (?:sent|shipped|delivered|brought|left|dropped|charged|shorted|billed)",
  // "The number he gave me is TH6220U2000" only says where they have it from.
  "(?<!(?:number|model|part|#) )(?:you|they|you guys|driver) gave", "(?:sent|shipped|charged|billed) (?:me|us)",
  "wrong", "return(?:s|ing|ed)?(?! air| grill| duct| bend| vent)", "(?:send|sending|take|taking|bring|bringing) (?:[a-z0-9]{1,12} ){0,3}back", "rma",
  "credit(?:s|ed|ing)?(?! card)", "refund(?:ed)?", "invoiced?", "statement", "already (?:have|has|got|ordered|installed|bought)",
  "ha(?:ve|s) plenty", "still (?:ha(?:ve|s)|waiting)", `(?:we|i) (?:have|had|got) \\d{1,4}(?! (?:${[...GROUPS].join("|")})\\b)`, "on hand", "on the truck", "on file", "not needed",
  "(?:ordered|bought|used|installed|purchased|picked up) (?:last|yesterday|on|in|\\d|the|some|from|these|those)",
  "tripp(?:ed|ing|s)", "blew", "burn(?:t|ed)", "fried", "failed", "cooked", "crushed", "damaged", "dented", "broken", "broke", "missing", "defective",
  "short(?:ed)? (?:on|me|us|by)", "(?:is|are|was|were|went) (?:bad|shot|dead|down|out|toast|short|junk|leaking|gone)", "work(?:s|ed) (?:great|fine|good|well)",
  "(?:spec|cut|data|safety) ?sheets?", "submittals?", "manuals?", "literature", "warranty", "tracking", "copy of", "ya no",
  "quantities are", "counts? (?:below|above)?(?: ?are)", "(?:listed|shown) (?:in|on)",
);
const ASKING = oneOf(
  "need(?:s|ed|ing)?", "want(?:s|ed)?", "(?:would|'d)(?: also| really)? like", "(?:send|get|give|grab|ship|hook|set|bring|deliver|order) (?:me|us|over|out)",
  "(?:send|get|grab|ship|bring|deliver|order|buy|take|quote|price|include)(?= (?:\\d|an? |the |some |more |another |one |two |three |four |five |six |ten |couple ))",
  "(?<!(?:your|the|an?|this|that|my|our|last|old|unit|list|target|same) )(?:quotes?|quoted|prices?|priced)", "pricing", "ordering",
  "looking (?:for|to (?:get|buy|order))", "(?:can|could) (?:you|i|we)", "do you(?: guys)?(?: still)? (?:have|stock|carry|got|sell|keep)",
  "(?:you|ya|y'all)(?: guys)? (?:have|got|carry|stock|sell)(?= (?:an? |any |some |the |\\d))", "(?:have|got) any", "add", "pick(?:ing)? up",
  "if (?:you|ya|u|y'all)(?: guys)?(?: (?:can|could|do|happen|have|got|carry|stock|sell|still))", "if (?:it's |its )?(?:available|possible|in stock)",
  "requir\\w{1,5}", "request(?:ing)?", "replac\\w{1,5}", "please", "pls", "plz", "(?:we'll|i'll|we will|i will) (?:need|take)", "run (?:me|us)", "how much",
  "what(?:'s|s| is| are) (?:(?:the|your|ur) (?:best |current |going )?(?:prices?|pricing|cost|rate)|an?)", "due", "necesit\\w{1,4}", "ocup\\w{1,3}", "quiero", "queremos", "mand[ae](?:me|nos)?", "favor",
  "cotiz\\w{1,5}", "aparta\\w{0,4}", "me (?:puede|das|da|manda)n?",
);
const CUES = new RegExp(String.raw`\b(?:(${TALKING})|${ASKING})\b`, "g");

/**
 * What some words do with the goods they name at `item`: ask for them, only talk
 * about them, or neither. What stands in front of the goods counts first.
 */
export function moodOf(text: string, item: number): boolean | null {
  let mood: boolean | null = null;
  for (const cue of text.matchAll(CUES)) {
    if (cue.index >= item && mood !== null) break;
    mood = cue[1] === undefined;
  }
  return mood;
}

/** What a piece says of its own accord, before anything is borrowed for it. */
export interface Evidence {
  /** A part number, ours or one we have never seen. */
  number: boolean;
  /** The thing itself: "breaker", "romex". */
  noun: boolean;
  /** Something that tells one from another: a size, a color, a brand. */
  detail: boolean;
  /** One of those that was measured: "30 amp". */
  figure: boolean;
  /** Words from outside the trade and outside everyday talk. */
  strange: Token[];
}

const isOwnNumber = ({ kind, value }: Token) => kind === "part" || (kind === "code" && value.length > 3 && /\d/.test(value));
const DETAILS = new Set(["fact", "brand", "feature", "code"]);

export function evidenceOf({ ask, answer }: Piece): Evidence {
  const own = ask.words.filter(({ lent, role }) => !lent && role !== "support");
  return {
    number: own.some(({ token }) => isOwnNumber(token)),
    noun: own.some(({ role }) => role === "noun") || answer.match?.comparison.called === true,
    detail: own.some(({ role, token }) => DETAILS.has(role) || (role === "number" && (Number.isNaN(token.n) || isSize(token.value)))),
    figure: own.some(({ role }) => role === "fact"),
    strange: own.flatMap(({ role, token }) => (role === "unknown" && token.value.length > 2 ? [token] : [])),
  };
}

/** How surely a piece says how many, whether as a number or as "a few". */
export const countedBy = ({ reading }: Piece): number => (reading.qty === null && reading.vague === null ? 0 : reading.prior);

/** Sure enough of the item to take a line for one that gives no count. */
export const TELLING = 70;
/** Sure enough of it to need no word for the kind of thing. */
const CERTAIN = 90;
/** A number this likely to be a count makes a line of anything we know. */
const COUNTED = 60;
/** "A disconnect": less than a count, and more than a figure that happens to stand there. */
export const HINTED = 45;
/** And one this likely makes a line of something we have never heard of. */
const PLAINLY_COUNTED = 78;

/** Whether a piece really asks for goods, or only mentions them. */
export function asksFor(piece: Piece, { asked, names }: Group, prose: boolean): boolean {
  if (asked === false) return false;
  const { answer, ask } = piece;
  const { number, noun, detail, figure, strange } = evidenceOf(piece);
  const said = countedBy(piece);
  if (ask.parts.length > 0) return !prose || said >= HINTED || asked === true;
  const known = answer.match !== null && answer.quality >= TELLING;
  // "a taco 007" has no word in it for what it is, and could be nothing else.
  const certain = known && answer.match!.confidence >= CERTAIN;
  if (said >= COUNTED) {
    if (noun || detail) return !prose || asked === true || known;
    return (number || strange.length > 0) && said >= PLAINLY_COUNTED && (!prose || asked === true);
  }
  // "a 30 amp disconnect", "do you have any 12/2 romex"
  if (prose) return asked === true && (noun || names || certain) && (said >= HINTED || detail || known);
  // "30 amp disconnect" could be any of several, and still asks for one of them.
  const listed = answer.match !== null || (figure && answer.others.length > 0);
  return ((noun || names || certain) && (known || (detail && strange.length === 0 && listed))) || (number && ask.words.length < 5);
}
