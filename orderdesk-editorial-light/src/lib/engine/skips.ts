import type { Atom } from "@/lib/engine/text";
import type { Span } from "@/lib/types";

/** What may follow "another guy". A "shop vac" and a "time clock" are goods, and so is "another" of them. */
const GOES_ON = String.raw`(?= (?:will|is|was|has|had|got|did|does|would|can|could|may|might|on|with|for|to|than|who|that|came|took|from|and|or|instead|if|when|but|then|in|at|we|i|they|he|she|you|it|there|over|by|out|up|down|around|about|coming|going|later|before|after|so|today|tonight|tomorrow|next|this|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b| ?(?:$|[.,;:!?)\n]))`;

/**
 * Finds what is never part of an item: mail and web addresses, file names,
 * phone numbers, dates with a year, clock times. Their digits would otherwise
 * look like quantities.
 *
 * Every pattern starts at a fixed character and has bounded repeats, so a long
 * run of anything cannot make it slow.
 */
const PATTERNS = [
  // "[Attached: 12 QO120 breakers.csv]", as the intake writes it.
  /^\[(?:attached|tab|picture in the message): [^\]\n]{1,300}\]/gm,
  /(?:https?:\/\/|www\.)[^\s<>"]{1,300}/g,
  // A quote of ours: "Q-10432". No part number has that many figures behind a Q.
  /(?<![a-z\d/-])q-\d{5,9}(?![a-z\d/-])/g,
  // 815-555-0113, (815) 555-0113 x204, +1 815.555.0113
  /(?:\+?1[ .-])?\(?(?<!\d)\d{3}\)?[ .-]{1,2}\d{3}[ .-]\d{4}(?!\d)(?: ?(?:x|ext\.?|#) ?\d{1,5}(?!\d))?/g,
  /\b555-\d{4}(?!\d)/g,
  // 01/14/2027, 1-14-27, 2027-01-14
  /(?<![\d/.-])(?:\d{1,2}([/-])\d{1,2}\1(?:20)?\d{2}|20\d{2}-\d{2}-\d{2})(?![\d/-])/g,
  /(?<![a-z])(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)(?:uary|ruary|ch|il|ust|ember|tember|ober)?\.? \d{1,2}(?:st|nd|rd|th)?(?!\d)(?:,? 20\d{2}(?!\d))?/g,
  /(?<![\d:])\d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]\.?m\b\.?)?/g,
  /(?<![\d/.])\d{1,2} ?(?:am|pm|a\.m\.|p\.m\.)(?![a-z])/g,
  // "Call me at 5", "be there around 2 today", "before 3": a clock without its am or pm. "At 5 each" is money.
  /(?<![a-z\d-])(?:(?:i'll |we'll )?be )?(?:call|text|phone|ring|there|here|by|over|up|open|close[sd]?|see (?:you|ya)|meet|leav(?:e|ing)|arriv(?:e|ing)|come|coming|stop|swing|home|back|in|out|office|shop)(?: (?:me|us|you|him|her|them|it|there|here|back|over|today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day)){0,2} (?:at|before|after|around|until|till?) \d{1,2}(?:ish)?(?= ?(?:$|[.,;!?)\n]| (?:today|tomorrow|tonight|on|if|and|or|so|because|please|thanks|thx|o'?clock|sharp|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b))/g,
  /(?<![a-z\d-])(?:before|until|till) \d{1,2}(?:ish)?(?= ?(?:$|[.,;!?)\n]| (?:today|tomorrow|tonight|on|if|please|thanks|thx|o'?clock|sharp|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b))/g,
  /(?<![\d/.])\d{1,3}(?:st|nd|rd|th)(?![a-z])/g,
  // "The GC went another way", "one way or another", "another guy will pick it up": nothing to count.
  /(?<![a-z\d-])one way or (?:another|the other)(?![a-z\d-])/g,
  // What they work on. A "remodel box" is something else.
  /(?<![a-z\d-])(?:kitchen|bath|bathroom|basement|house|home|office|store|school|garage|attic|tenant|an?|the|our|their|this) remodel(?= ?(?:$|[.,;:!?)\n]|(?:on|at|in|for|and|so|next|this|job|project|over)\b))/g,
  // "One of us will drive over", "2 of my guys": people are no goods.
  /(?<![a-z\d-])(?:one|two|three|some|any|both|all|[1-4]) of (?:us|you(?: guys| all)?|(?:my|our|your|the|his|her|their) (?:guys?|drivers?|techs?|helpers?|men|crew|people|boys|fell(?:a|ow)s|apprentices|installers|electricians|plumbers|partners))(?![a-z])/g,
  // "Ship 6 units at a time" counts trips and no goods.
  /(?<=(?<![a-z])(?:ship|deliver|send|release|drop) (?:only )?)\d{1,4}(?: (?:units?|pcs?|pieces?|boxes|rolls|cases|sticks|of (?:them|these|each)|or so)){0,2} (?:at a time|per (?:release|drop|shipment|delivery|load|truck|week|month))(?![a-z])/g,
  // No lead for a roof.
  /(?<![a-z\d-])lead ?times?(?![a-z\d-])/g,
  // "One last thing", "have a good one"
  /(?<![a-z\d-])(?:one|1) (?:(?:more|last|other|final|quick|small|little) ){1,2}(?:thing|question|favou?r|request|note)(?![a-z\d-])/g,
  /(?<![a-z\d-])have an? (?:good|great|nice|safe|awesome|blessed) (?:one|day|night|evening|weekend|week|holiday)(?![a-z\d-])/g,
  new RegExp(`(?<![a-z\\d-])another (?:way|route|direction|guy|person|driver|truck|crew|tech|customer|contractor|company|supplier|vendor|distributor|shop|store|outfit|day|time|week|month|question|order|quote|request|job|project|site|delivery|trip|call|email|thing|reason)${GOES_ON}`, "g"),
];

const ADDRESS_CHARACTER = /[\w.+-]/;
const FILE_ENDING = /\.(?:pdf|jpe?g|png|gif|heic|docx?|xlsx?|csv|eml|msg|zip)(?![a-z\d])/g;

/** Walks outward from a landmark, at most 80 characters each way. */
function spread(text: string, from: number, to: number, belongs: (ch: string) => boolean): Span {
  let start = from;
  let end = to;
  while (start > 0 && from - start < 80 && belongs(text[start - 1])) start--;
  while (end < text.length && end - to < 80 && belongs(text[end])) end++;
  return { start, end };
}

/** Mail addresses in plain text, found from their @ sign. */
export function mailAddresses(text: string): Span[] {
  const found: Span[] = [];
  for (let at = text.indexOf("@"); at >= 0; at = text.indexOf("@", at + 1)) {
    const span = spread(text, at, at + 1, (ch) => ADDRESS_CHARACTER.test(ch));
    while (span.end > at && /[.\-+]/.test(text[span.end - 1])) span.end--;
    if (span.start < at && text.slice(at + 1, span.end).includes(".")) found.push(span);
    at = Math.max(at, span.end - 1);
  }
  return found;
}

function fileNames(text: string): Span[] {
  const found: Span[] = [];
  for (const { index, 0: ending } of text.matchAll(FILE_ENDING)) {
    if (found.length > 0 && index < found[found.length - 1].end) continue;
    found.push(spread(text, index, index + ending.length, (ch) => /[\w.()-]/.test(ch)));
  }
  return found;
}

/** Everything to skip, by the position it starts at. */
export function skipSpans(text: string): Span[] {
  const spans = [...mailAddresses(text), ...fileNames(text)];
  for (const pattern of PATTERNS) {
    for (const { index, 0: words } of text.matchAll(pattern)) {
      spans.push({ start: index, end: index + words.length });
    }
  }
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

/** For each atom that starts something to skip, the atom after it. */
export function skippedAtoms(text: string, atoms: Atom[]): Map<number, number> {
  const skips = new Map<number, number>();
  let i = 0;
  let covered = -1;
  for (const { start, end } of skipSpans(text)) {
    if (start < covered) continue;
    while (i < atoms.length && atoms[i].start < start) i++;
    const first = i;
    while (i < atoms.length && atoms[i].start < end) i++;
    if (i > first) skips.set(first, i);
    covered = end;
  }
  return skips;
}
