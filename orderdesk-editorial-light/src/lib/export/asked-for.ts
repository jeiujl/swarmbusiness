/**
 * What was asked for, told apart from how many. A size looks a lot like a
 * count: "3/4 union", "12 x 12 duct" and "2 pole breaker" want no 3, 12 or 2.
 */

const PACKS = "ea|each|pcs?|pieces?|bx|box(?:es)?|cs|cases?|ctn|rl|rolls?|reels?|pk|packs?|bags?|pr|pairs?|sets?|units?";
const UNITS = `${PACKS}|jugs?|cyl|cans?|tubes?|sticks?|qts?|ft|feet|x`;
const MEASURES =
  "poles?|p|phase|ph|way|gang|hole|wire|conductor|speed|stage|row|tons?|hp|amps?|a|volts?|vac|vdc|v|watts?|w|kw|kva|mfd|uf|in|inch(?:es)?|mm|cm|mil|ga|gauge|awg|lbs?|oz|gal|btu|tooth|t";

/** A number at the start, as in "2 bx ", "(4) ", "- 3" or "qty 6 - ", and what comes after it. */
const NUMBER_FIRST = /^(?:[-*]\s+)?(qty\.?:?\s*)?\(?\d[\d,]*\)?(?=(.*))/i;
/** What follows a number that is part of the thing. */
const SIZE = new RegExp(`^(?:["'/.]|-\\S|\\s*x\\s*\\d|[\\s-]*(?:${MEASURES})\\b|(?!(?:${UNITS})\\b)[a-z])`, "i");
/** Trade sizes with a fraction, not one union of a half inch. */
const MIXED = /^(?:1 1\/[24]|1 [1357]\/8|[23] 1\/2)(?!\d)/;
const UNIT = new RegExp(`^\\s*(?:(?:${UNITS})\\b\\.?\\s*)?(?:[-:]\\s+)?(?:of\\s+)?`, "i");

/** Ways to say how many at the end of a line. Every run has a limit, so a line of dashes costs nothing to read. */
const LAST = [
  // "CNT05165 x 2", but not the end of 20 x 25 x 1
  `(?<!(?:^|[\\sx])\\d[\\d/.]{0,9}["']?)[\\s,-]{1,4}x\\s*\\d{1,6}(?:\\s*(?:${PACKS})\\b)?`,
  // "union 3/4, qty 6"
  `[\\s,-]{1,4}qty\\.?:?\\s*\\d{1,6}(?:\\s*(?:${PACKS})\\b)?`,
  // "super 33, 10 rolls", but not the 50 ft of a line set
  `(?<!\\b(?:and|or|plus|with))[\\s,-]{1,4}\\d{1,6}\\s*(?:${PACKS})\\b`,
  // "LED floods BR30 - 24", "E-stop, 22mm ....... 2"
  `\\s-\\s\\d{1,6}`,
  `\\s?\\.{2,99}\\s?\\d{1,6}`,
  // "portable generator, 1", "Greenheck FD-150 or equal 8"
  `(?<=[a-z]),\\s\\d{1,4}`,
  `(?<=\\bor (?:equal|equivalent))\\s\\d{1,6}`,
];
const NUMBER_LAST = new RegExp(`(?:${LAST.join("|")})\\.?$`, "i");

/** "26 28 16.16   Disconnect, 60A   16": a take-off has the section of the spec in front and the count behind. */
const TAKE_OFF = /^\d{2} \d{2} \d{2}(?:\.\d{2})? (.*?[a-z].*?)(?: \d[\d,]*)?$/i;

function withoutNumberFirst(line: string): string {
  const [number, sure, rest] = NUMBER_FIRST.exec(line) ?? [""];
  if (!number || (!sure && (MIXED.test(line) || SIZE.test(rest)))) return line;
  return rest.replace(UNIT, "");
}

/** What was asked for, without how many. The rest stays as it was written. */
export function withoutQuantity(text: string): string {
  const line = text.trim().replace(/\s+/g, " ");
  const takeOff = TAKE_OFF.exec(line);
  if (takeOff) return takeOff[1];
  return withoutNumberFirst(line).replace(NUMBER_LAST, "").trim() || line;
}

/** The part number in a line of text, when there is one: letters and digits together, four or more. */
const partNumberIn = (text: string): string | null =>
  text
    .split(/[\s,;()]+/)
    .map((word) => word.toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .filter((word) => word.length >= 4 && /[A-Z]/.test(word) && /\d/.test(word) && !/^\d+(FT|IN|LB|AMP|V|A|W|HP|MFD)$/.test(word))
    .sort((a, b) => b.length - a.length)[0] ?? null;

/** Two lines with the same key ask for the same thing: the same part number, or the same words. */
export const wantKey = (text: string): string =>
  partNumberIn(withoutQuantity(text)) ??
  withoutQuantity(text)
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .split(" ")
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word))
    .join(" ")
    .trim();
