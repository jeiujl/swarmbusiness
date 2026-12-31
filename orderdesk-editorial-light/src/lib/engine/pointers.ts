import { NO_QUANTITY, readingsOf, type Reading } from "@/lib/engine/amounts";
import type { TextRow } from "@/lib/engine/rows";
import type { Range } from "@/lib/engine/segments";
import type { Reader } from "@/lib/engine/tokens";

/**
 * "3 of these", "2 of the ones in the photo", "and 12 rolls": they ask for
 * something without naming it. That has to stay on the order whatever else they
 * wrote, so it is looked for by its own words, apart from the reading of items.
 */
export interface Pointer {
  range: Range;
  /** From the "and" in front of it, for cutting it out of the line before. */
  joined: Range;
  reading: Reading;
  /**
   * apart: something the text does not name. back: "those", "more of the same",
   * so something named before. bare: only a count, "and 12 rolls", so likely that too.
   */
  kind: "apart" | "back" | "bare";
  riddle: string;
}

const COUNT =
  "(?:(?:an? )?(?:couple|few|dozen|pair)|another|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|\\d{1,4})";
const PACK = "(?:x|ea|each|pcs?|pieces?|box(?:es)?|rolls?|spools?|cases?|cartons?|bags?|sets?|sticks?|lengths?|feet|ft|dozen)";
const MORE = "(?:more|extra|additional)";
const PICTURE = "(?:(?:attached|enclosed) )?(?:pics?|pictures?|photos?|images?|screenshots?|attachments?|attached|pictured)\\b";
const KIND = "(?:ones?|things?|guys?|parts?|items?|pieces?|kind|type)";
/** Words that lead on to where it goes or what comes next, and say nothing about the thing. */
const ONWARD =
  "(?:(?:in|on)(?= (?:the|my|our|a|stock|hand)\\b|$|[.,;:!?])|for|to|at|from|by|with|and|or|plus|if|when|so|because|cause|since|before|until|but|while|instead|again|now|right|then|too|also|as|please|pls|asap|today|tomorrow|this|next|is|are|was|were|go|goes|going|will|would|that|which|we|i|you|they|it|week|month|year|job|order)";
const END = "(?= ?(?:$|[.,;:!?)\\n]|for |to |at |please|pls|thx|thanks|too\\b|as well|also\\b|today|tomorrow|asap|by |if ))";

/** After a count: what stands for the thing, and what is said about it. */
const STANDS_FOR = [
  `(?<own>(?:of|like) (?:these|this|those|them|that)(?![\\w'’])(?: ${KIND})?(?<said>(?: (?!${ONWARD}\\b)[a-z][a-z'-]*(?!\\w)){0,7}))`,
  `(?:of|like|as|per|from|in) (?:(?:the|my|that|same|${KIND}|what(?:ever)?(?:['’]?s)?|i|we|you|is|are|was|sent|shown|see|in|on|from|this) ){0,7}${PICTURE}`,
  `like (?:the|my|our) (?:old|last|other|existing|broken|bad) ones?`,
  `(?<same>of the same(?: ${KIND})?)${END}`,
].join("|");
const COUNTED = new RegExp(`(?<![\\w./#-])(?<count>${COUNT})(?: ?${PACK})?(?: ${MORE})? (?:${STANDS_FOR})`, "g");
/** "Need 2 QO120 and 6 more", "and 12 rolls" on a row by itself, "need 1". */
const WITHOUT_WORDS = new RegExp(
  `(?:(?:^|\\band |\\bplus |\\balso |[&+] ?)(?:(?:i|we|also|just|can|you|please|pls|get|send|me|us|give|add|and|then) ){0,5}` +
    `(?<count>${COUNT})(?: ?${PACK}(?: ${MORE})?| ${MORE}(?: ${PACK})?)` +
    `|\\b(?:needs?|wants?|qty) (?<bare>${COUNT})(?: ?${PACK})?(?: ${MORE})?)${END}`,
  "g",
);
/** "Plus the one in the pic", "need this one too (photo attached)". */
const PICTURED = new RegExp(
  `(?:\\b(?:and|also|plus) |[&+] ?)(?:(?:i|we|need|want|get|send|me|us|quote|price) ){0,3}(?<what>(?:this|that|these|those|the|what(?:ever)?(?:['’]?s)?) (?:[a-z'’]+ ){0,6}\\(?${PICTURE}\\)?)` +
    `|\\b(?:need|want|get|send|quote|price) (?:me |us )?(?<too>(?:this|that|the) ${KIND} (?:too|also|as well)\\b[^.!?]{0,20}\\b${PICTURE}\\)?)`,
  "g",
);
const SHOWN = new RegExp(`\\b${PICTURE}`);
const ATTACHED_ONLY = /^(?:attachments?|attached)$/;

/** What a count that is asked for stands behind. */
const WANTED =
  /\b(?:needs?|wants?|get|send|order|quote|price|pricing|give|grab|take|add|looking|throw|ship|bring|please|pls|require|necesito|quiero|(?:you|ya|u)(?: guys)? (?:still )?(?:have|got|carry|stock|do))\b/;
const JOINED = /(?:^|[,;:(&+*•-]|\band|\balso|\bplus|\bthen|\bwith|\bx) ?$/;
/** "We have 3 of these already": theirs, and nothing to quote. */
const THEIRS =
  /\b(?:(?:i|we|they|he|she|already)(?:['’]ve)? (?:still )?(?:have|has|had|got)|already|bought|pulled|took|returned|returning|return|received|found|there(?:['’]?s| is| are| were)|don['’]?t|do not|didn['’]?t|no longer|cancel|skip|without|used|counted)\b/;
const THEIRS_AFTER = /^[^.!?]{0,30}\b(?:already|on hand|left over|leftover|on the truck)\b/;

const UNSAID = "They do not say what they want here. Ask what they need.";
/** A file that came along may answer these two: see files.ts. */
export const IN_PICTURE = "They do not say what it is, only that it is in a picture. Ask for the part number.";
export const IN_FILE = "They do not say what it is, only that it is attached. Ask for the part number.";

const riddleOf = (text: string): string => {
  const shown = SHOWN.exec(text);
  if (!shown) return UNSAID;
  return ATTACHED_ONLY.test(shown[0]) ? IN_FILE : IN_PICTURE;
};

/** Further away than this, nothing belongs to it, and nobody points at more things than this in one message. */
const NEARBY = 300;
const MOST = 500;

/** What stands before it in the same sentence, and what follows. */
function around(text: string, from: number, to: number): [string, string] {
  const before = text.slice(Math.max(0, from - NEARBY), from);
  const start = Math.max(0, ...[". ", "! ", "? ", "; "].map((end) => before.lastIndexOf(end) + 1));
  return [before.slice(start), text.slice(to, to + NEARBY)];
}

export function pointersIn(rows: TextRow[], reader: Reader): Pointer[] {
  const found: Pointer[] = [];
  for (const row of rows) {
    if (found.length >= MOST) break;
    found.push(...pointersOf(row, reader));
  }
  return found;
}

function pointersOf(row: TextRow, reader: Reader): Pointer[] {
  const { text } = row;
  const riddle = riddleOf(text);
  const found: Pointer[] = [];
  const isNew = (range: Range) => !found.some((other) => range[0] < other.range[1] && other.range[0] < range[1]);

  /** The first atom of the row that starts here or later. */
  const atomAt = (position: number): number => {
    let [low, high] = [row.from, row.to];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (reader.atoms[middle].start < row.start + position) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const atoms = (from: number, to: number): Range | null => {
    const first = atomAt(from);
    let end = first;
    while (end < row.to && reader.atoms[end].end <= row.start + to) end++;
    return end > first ? [first, end] : null;
  };
  const joint = (from: number) => from - /(?:\b(?:and|also|plus) |[&+,] ?)*$/.exec(text.slice(Math.max(0, from - 30), from))![0].length;

  const count = (from: number, to: number, words: string, kind: Pointer["kind"], opens = from) => {
    const range = atoms(opens, to);
    const counted = atoms(from, from + words.length);
    if (!range || !counted || !isNew(range)) return;
    const reading = readingsOf(reader, reader.tokens(counted[0], range[1])).find(({ qty, used }) => qty !== null && used[0]?.[0] < counted[1]);
    if (!reading) return;
    const last = reader.atoms[counted[1]]?.text === "of" ? counted[1] + 1 : counted[1];
    found.push({ range, joined: atoms(joint(from), to) ?? range, reading: { ...reading, used: [[counted[0], last]] }, kind, riddle });
  };

  for (const { index, 0: words, groups } of text.matchAll(COUNTED)) {
    if (found.length >= MOST) return found;
    const [before, after] = around(text, index, index + words.length);
    if (THEIRS.test(before) || (!WANTED.test(before) && (!JOINED.test(before) || THEIRS_AFTER.test(after)))) continue;
    const { own, said, same } = groups!;
    const isBack = same !== undefined || (/^(?:of|like) (?:those|them|that)\b/.test(own ?? "") && !said);
    count(index, index + words.length, groups!.count, isBack ? "back" : "apart");
  }
  for (const { index, 0: words, groups } of text.matchAll(WITHOUT_WORDS)) {
    if (found.length >= MOST) return found;
    const [before] = around(text, index, index + words.length);
    if (THEIRS.test(before)) continue;
    const said = groups!.count ?? groups!.bare;
    const from = index + words.lastIndexOf(said);
    // "Can you match the part in the picture? Need 1"
    const opens = Math.max(0, index - NEARBY);
    const lead = text.slice(opens, index);
    const pictured = SHOWN.test(lead) && !/\d/.test(lead);
    count(from, index + words.length, said, pictured ? "apart" : "bare", pictured ? opens : from);
  }
  for (const { index, 0: words, groups } of text.matchAll(PICTURED)) {
    if (found.length >= MOST) return found;
    const what = groups!.what ?? groups!.too;
    const from = index + words.lastIndexOf(what);
    const range = atoms(from, from + what.length);
    if (range && isNew(range)) found.push({ range, joined: atoms(joint(from), from + what.length) ?? range, reading: NO_QUANTITY, kind: "apart", riddle: riddleOf(what) });
  }
  return found;
}
