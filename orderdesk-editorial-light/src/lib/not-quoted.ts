import { isAnswered, isInOurWords } from "@/lib/added-lines";
import { wantKey } from "@/lib/export/asked-for";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import type { LineSource, OrderLine, Quote, WorkingLine } from "@/lib/types";

/**
 * What the paper lists under "Not on this quote". The customer reads it, so it
 * names goods they asked for and get nowhere on the quote, each once, in whole
 * words of theirs.
 */

/** Why something they asked for is not on the quote, as it is filed. The paper says it to them in full: see quote-sheet.ts. */
export type WhyNotQuoted = "You took this off" | "Left off at approval" | "Could not be read" | "Not clear which item" | "Not in our catalog, sourcing";

interface Asked {
  line: WorkingLine;
  read: OrderLine;
}

/* ------------------------------------------------------------------ */
/* Goods, and not how they leave                                       */
/* ------------------------------------------------------------------ */

const HOW_MANY = String.raw`(?:(?:\d{1,3}|an?|one|two|three|four|five|six) )?`;
/** Words about the trip that name no goods. Each stands at the start: "6 wall clocks, 2 at a time" are still wall clocks. */
const INSTRUCTION = new RegExp(
  `^(?:please |pls )?(?:${[
    // "6 units at a time, first release"
    String.raw`${HOW_MANY}(?:units?|pcs?|pieces?|boxes|floors?|buildings?|houses?|rooms?)? ?at a time\b`,
    // "2 deliveries, one per floor", but not "3 drop cords"
    String.raw`(?:the )?${HOW_MANY}(?:(?:first|second|third|next|last|final|partial|separate|split) )?(?:deliver(?:y|ies)|drops?|shipments?|releases?|trips?)(?=$|[,.;:]| (?:only|total|please|per|to|on|at|for|by|each|this|next|if|the)\b)`,
    // "one of us will drive over to Rockford"
    String.raw`(?:(?:one|two|some|both) of )?(?:(?:my|our|the) )?(?:us|we|i|he|she|they|guys?|men|man|driver|crew|helper|somebody|someone)(?: will|'ll| can| could| may| might| is| are)?(?: be| going to)? (?:driv(?:e|ing)|com(?:e|ing)|swing(?:ing)?|stop(?:ping)? (?:by|in)|call|grab|pick(?:ing)?(?: \w+)? up)\b`,
    String.raw`(?:will ?call|pick(?:ing)? (?:it |them |these |everything )?up (?:at|by|on|in|today|tomorrow|this|next|before|after|around|later))\b`,
    // "ship complete", but not "drop in anchors"
    String.raw`(?:ship|deliver|send|drop|hold)(?: (?:it|them|this|these|all|everything|the (?:order|rest|lot)))? (?:complete|together|to|by|via|at|partial|asap|when|once|until)\b`,
  ].join("|")})`,
  "i",
);

/** What was read with an item in it names goods, whatever else they say in the same breath. */
const isInstruction = ({ line, read }: Asked): boolean =>
  (read.band === "none" || read.band === "low") && noMatchOf(line) !== "unread" && INSTRUCTION.test(line.source.text.trim());

/* ------------------------------------------------------------------ */
/* Nowhere on the quote                                                */
/* ------------------------------------------------------------------ */

/** The count they wrote themselves. A second line read from the same thing has none of its own. */
const countOf = ({ read }: Asked): number => (read.written.qty === null ? 0 : read.qty);
const sum = (counts: number[]): number => counts.reduce((a, b) => a + b, 0);
const sayTheSame = (one: Asked, other: Asked): boolean =>
  wantKey(one.line.source.text) === wantKey(other.line.source.text) && one.read.written.qty === other.read.written.qty;

/** They get all they asked for of it on another line: it was written or read twice, or its count went there. */
function isOnQuote(asked: Asked, sold: Asked[], all: Asked[]): boolean {
  if (sold.some((other) => sayTheSame(asked, other))) return true;
  const { sku } = asked.line;
  const isSame = ({ line }: Asked) => sku !== null && line.sku?.id === sku.id;
  const get = sum(sold.filter(isSame).map(({ line }) => line.qty));
  // What they took back themselves is not missing when they get some of it after all.
  return get > 0 && (asked.read.leftOff !== undefined || get >= sum(all.filter((one) => isSame(one) && !one.read.leftOff).map(countOf)));
}

/* ------------------------------------------------------------------ */
/* Whole words                                                         */
/* ------------------------------------------------------------------ */

/** They start something else: when, where, what for, or the next thing they say. */
const STARTS_ANEW = new Set(
  `and or plus also but if for by on in at with w/ to from of until till when while because since as than then so that this these those the a an
  my our your his her their i we you they he she it is are was were will can could should would do does did need needs want wants have has had
  please pls plz thanks thank thx today tomorrow tmrw tonight now asap mon monday tue tuesday wed wednesday thu thursday fri friday sat saturday sun sunday
  each ea pcs only again too not no nothing instead per see same attached below above first last next
  one two three four five six seven eight nine ten dozen couple few some another`.split(/\s+/),
);
/** A figure is the next count, and a capital a name or a new sentence. SO is a cord, whatever "so" is. */
const goesOn = (word: string): boolean =>
  word === "SO" || (/^[a-z]/i.test(word) && !/\d/.test(word) && !/^[A-Z][a-z]/.test(word) && !STARTS_ANEW.has(word.toLowerCase()));
const MOST_WORDS = 4;

/** What is left of the thing right behind the words: "free" behind "1 lb solder lead". */
function restOf(words: string, behind: string): string {
  const mark = (/[\p{L}\p{N}]$/u.test(words) && /^[\p{L}\p{N}]+/u.exec(behind)?.[0]) || (/\d$/.test(words) && /^["'\u2019\u201d\u2033]/.exec(behind)?.[0]) || "";
  const isOpen = words.lastIndexOf("(") > words.lastIndexOf(")");
  const bracket = isOpen ? (/^[^()]{0,40}\)/.exec(behind.slice(mark.length))?.[0] ?? "") : "";
  const said = mark + bracket;
  const [phrase] = /^(?: [^\s,;:.?!()]+)*/.exec(behind.slice(said.length))!;
  const run = phrase.split(" ").slice(1);
  const end = run.findIndex((word) => !goesOn(word));
  const more = end < 0 ? run : run.slice(0, end);
  return said + (more.length > 0 && more.length <= MOST_WORDS ? ` ${more.join(" ")}` : "");
}

/** The words of a line as they stand in the text, and not cut in the middle of the thing they name. */
export function wholeWords(text: string, { start, end, text: words }: Pick<LineSource, "start" | "end" | "text">): string {
  if (text.slice(start, end) !== words) return words.trim();
  const [behind] = /^[^\r\n]*/.exec(text.slice(end))!;
  return (words + restOf(words, behind)).trim();
}

/* ------------------------------------------------------------------ */

function whyNotQuoted({ line, read }: Asked): WhyNotQuoted {
  if (line.removed) return read.leftOff ? "You took this off" : "Left off at approval";
  if (noMatchOf(line) === "unread") return "Could not be read";
  return isUnclear(line) ? "Not clear which item" : "Not in our catalog, sourcing";
}

const COLORS = /\b(?:black|white|red|green|blue|yellow|orange|brown|gr[ae]y|purple|violet|pink|tan|ivory|almond|beige)\b/gi;
const butForColor = (text: string): string => wantKey(text.replace(COLORS, " "));

/** The rest of what they asked for, for the quote that is filed. text is the document the lines were read from. */
export function notQuotedOf(lines: WorkingLine[], read: OrderLine[], sold: WorkingLine[], text: string): Quote["notQuoted"] {
  const readById = new Map(read.map((line) => [line.id, line]));
  const all = lines.map((line): Asked => ({ line, read: readById.get(line.id)! }));
  const on = all.filter(({ line }) => sold.includes(line));
  const missing = all.filter(
    (asked) =>
      !on.includes(asked) &&
      asked.line.source.text !== "" &&
      // What was added in our own words and taken off again, they never asked for.
      !(asked.line.removed && isInOurWords(asked.line)) &&
      !isAnswered(asked.line, sold) &&
      !isInstruction(asked) &&
      !isOnQuote(asked, on, all),
  );
  const once = missing.filter((asked, i) => !missing.slice(0, i).some((before) => sayTheSame(asked, before)));
  const unknown = new Set(once.filter((asked) => whyNotQuoted(asked) === "Not in our catalog, sourcing").map(({ line }) => butForColor(line.source.text)));
  return once.map((asked) => {
    // The guess for the blue one was as wrong as there was none for the red one, so both get the same answer.
    const isGuess = asked.line.removed && asked.read.band === "low";
    const reason = isGuess && unknown.has(butForColor(asked.line.source.text)) ? "Not in our catalog, sourcing" : whyNotQuoted(asked);
    return { text: wholeWords(text, asked.line.source), reason };
  });
}
