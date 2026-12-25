import { COMMON_WORDS, FUNCTION_WORDS } from "../../lexicons/words";
import { findSlots, sentences } from "../../text";
import type { Span } from "../../types";
import { withoutOverlaps, type Token } from "./phrases";
import { matches, spanOf, type Found } from "./reading";

const EMOJI =
  /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])*)*)/gu;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const URL =
  /(?:https?:\/\/|www\.)[^\s|]+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|co|uk|net|org|io|me|app|shop|store|studio|design|art|blog|biz|info|tv|fm|link|bio|page|site|online|example|dev|ie|de|fr|es|it|nl|ca|au|eu)(?:\/[^\s|]*)?(?![\w])/gi;
const HANDLE = /@[\w.]{2,}/g;
const PHONE = /\+?\d[\d ()-]{7,}\d/g;
const HASHTAG = /#[\p{L}\p{N}_]+/gu;

/** Letters from the maths and enclosed blocks that people paste in as a "font". */
const FANCY = /[\u{1D400}-\u{1D7FF}\u{1F130}-\u{1F189}\u24B6-\u24E9]/gu;

/** A character that can't be part of a word, so blanked text keeps its length and every offset. */
const BLANK = "\u0001";

/** Anything that separates one thought from the next on a profile. */
const DIVIDER =
  /[\n\r\u2028\u2029\u0001|\u2022\u00B7\u25CF\u25AA\u25E6\u2023\u2043\u2219\u2605\u2606\u2726\u2727\u25BA\u25B6\u2192\u279C\u27A4\u21D2\u2193\u2191\u2190~;]+|\/\/| [/\u2013\u2014-] /g;

/** Three or more are lookalike letters, so it wasn't a stray symbol. */
export const isFancy = (text: string) => (text.match(FANCY)?.length ?? 0) >= 3;

export interface PlainBio {
  plain: string;
  emoji: Found[];
  slots: Span[];
  contacts: Found[];
  hashtags: Found[];
}

/** Blanks out everything that isn't a word, without moving anything. */
export function plainBio(text: string): PlainBio {
  const emoji = matches(text, EMOJI).filter((item) => !/^[\u00A9\u00AE\u2122]/.test(item.text));
  const slots = findSlots(text);
  const contacts = withoutOverlaps([EMAIL, URL, HANDLE, PHONE].flatMap((pattern) => matches(text, pattern)));
  let plain = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00A0\u202F\u2009\t]/g, " ");
  for (const { start, end } of [...emoji, ...slots, ...contacts]) {
    plain = plain.slice(0, start) + BLANK.repeat(end - start) + plain.slice(end);
  }
  return { plain, emoji, slots, contacts, hashtags: matches(text, HASHTAG) };
}

/** One thought per piece, split wherever a profile would put a line, a bar or an emoji. */
export function splitSegments(text: string, plain: string): Found[] {
  const segments: Found[] = [];
  const add = (from: number, to: number) => {
    for (const line of sentences(plain.slice(from, to))) {
      if (/[\p{L}\p{N}]/u.test(line.text)) segments.push(spanOf(text, { start: from + line.start, end: from + line.end }));
    }
  };
  let from = 0;
  for (const match of plain.matchAll(DIVIDER)) {
    add(from, match.index);
    from = match.index + match[0].length;
  }
  add(from, plain.length);
  return segments;
}

const OTHER_LANGUAGES = new Set(
  ("de la el los las y en para con por del que una un le les des et pour dans sur avec du au und der die das fur mit im zu " +
    "ein eine il di per e gli della nel van het een voor met os as do da em com uma och att pa ik je tu mi su si " +
    "seit ab uhr bei auf von wir ich nicht jeden jour chez notre nos vos sus mis hoy cada dia ogni giorno tutti hoje todos").split(" "),
);
/** Words English borrowed along with their accents. */
const BORROWED = /^(?:cafe|cafes|pate|rose|resume|decor|creme|brulee|naive|fiance|fiancee|saute|protege|cliche|puree|soiree)$/;

/** True when hardly any of the words are English ones. A guess, and only used to say the score is one. */
export function looksForeign(tokens: readonly Token[]): boolean {
  if (tokens.length < 4) return false;
  const isLatin = tokens.filter((token) => /^[\p{Script=Latin}\p{N}'-]+$/u.test(token.low)).length;
  if (isLatin < tokens.length / 2) return true;
  const plain = tokens.map((token) => token.low.normalize("NFD").replace(/\p{M}/gu, ""));
  const english = plain.filter((word) => FUNCTION_WORDS.has(word) || COMMON_WORDS.has(word)).length;
  const isAccented = (word: string, at: number) => word !== tokens[at]!.low && !BORROWED.test(word);
  const isOther = (word: string) => OTHER_LANGUAGES.has(word) && !/^(?:do|as|die|met|per|van|com|pa|mi|il|tu)$/.test(word);
  const other = plain.filter((word, at) => isOther(word) || isAccented(word, at)).length;
  return other > english && (other >= 2 || english === 0);
}
