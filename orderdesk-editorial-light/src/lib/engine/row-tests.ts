import type { CatalogIndex } from "@/lib/engine/book-index";
import type { TextRow } from "@/lib/engine/rows";
import { firstAfter } from "@/lib/engine/text";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, namesGoods, spokenWords, tells } from "@/lib/engine/traits";
import { isDescribing, isFiller } from "@/lib/engine/words";

/** What a row says about goods before anything is looked up. It tells a list from a greeting, a business card and small print. */
export interface RowTests {
  /**
   * It asks for goods by itself, whatever stands around it. `counted` wants a count
   * in front of them, because "Master lic. 30-452" is no part number.
   */
  isItem(row: TextRow, counted?: boolean): boolean;
  /**
   * It holds the name of some goods and nothing else: "electrical tape". `titled`
   * when every word has a capital, as in "Fan Motor" and in the name of a company.
   */
  thing(row: TextRow): "plain" | "titled" | null;
  /** Where somebody starts to say that they need something, know it or not, as a position in the row: 5 in "hey, need a mop". -1 when nobody does. */
  asksAt(row: TextRow): number;
  /** It says something: "ship it complete", "call me 563-555-0163 if any of it's not there". A business card only names. */
  talks(row: TextRow): boolean;
  /** What is left of a row from a position on. */
  from(row: TextRow, at: number): TextRow;
}

/** A mail address or a phone number. */
const REACHES = /[a-z0-9]@[a-z][a-z0-9-]{0,40}\.[a-z]|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}/;

function isItem(tokens: Token[], text: string, index: CatalogIndex, counted: boolean): boolean {
  const goods = tokens.some((token) => namesGoods(token, index));
  const surely = (token: Token | undefined) => token?.kind === "part" && token.hits[0].sure > 90;
  if (REACHES.test(text)) {
    // A whole request on one row may give a phone number on the way. A card does not talk, and counts no goods.
    // "2 rolls 12 thhn" does not stand on one either.
    const asked = tokens.some((token, k) => (surely(token) ? isCount(tokens[k - 1] ?? token) || (/[a-z]/i.test(token.value) && /\d/.test(token.value)) : isCount(token) && tokens[k + 1]?.kind === "unit" && goods));
    return asked || (goods && tokens.some(isCount) && spokenWords(text) > 4);
  }
  if (!counted && tokens.some(surely)) return true;
  const first = tokens.find((token) => tells(token) || isCount(token));
  return first !== undefined && isCount(first) && goods;
}

/** A word for a thing, stocked or not. "Electric" and "refrigeration" only say what it is like. */
const isThing = (token: Token, index: CatalogIndex) => namesGoods(token, index) || (token.kind === "word" && !isDescribing(token.value) && !AT_WORK.test(token.value));
const AT_WORK = /^(?:electric|electrical|mechanical|refrigeration|hvac|contractors?|foods?|water|gas|air|heat|johnson)$/;
const JOINS = /^(?:and|with|w|or|of)$/;
/** More words than this are a sentence. */
const LONGEST_NAME = 6;

/** See `thing` above. `written` is the row as they wrote it. */
export function thingIn(tokens: Token[], written: string, index: CatalogIndex): "plain" | "titled" | null {
  const said = tokens.filter(({ kind }) => kind !== "skip" && kind !== "sign");
  const head = said.at(-1);
  if (!head || said.length > LONGEST_NAME || !isThing(head, index) || said.some(({ kind, value }) => kind === "chat" && isFiller(value) && !JOINS.test(value))) return null;
  const titled = (written.match(/\p{L}[\p{L}'-]*/gu) ?? []).every((word) => /^\p{Lu}/u.test(word) || JOINS.test(word));
  // "Dorsey Pump" is a company whatever it sells.
  if (titled && said.some(({ kind }) => kind === "unknown")) return null;
  return titled ? "titled" : "plain";
}

/** Not "if you need anything". */
const ASKS =
  /(?<!\b(?:you|u|ya|they) )\b(?:need(?:s|ing)?|want(?:ing)?|looking for|looking to (?:get|order|buy)|got any|have any|how much|let me get|i'?ll take|send me|get me|price (?:on|for|check)|quote (?:on|for|me)|(?:do|would) (?:you|u|ya|you guys|y'?all) (?:have|carry|stock|sell|got)|(?:can|could) (?:you|u|i|we|ya) (?:please |pls )?(?:get|send|have|order|add|price|quote)|(?:please|pls|plz) (?:send|quote|price|add|order)|necesito|quiero|ocupo)\b/;

/** Words of an order that no card has, however they are written. */
const SAYS =
  /^(?:an?|some|another|couple|attn|attention)\b|\b(?:please|pls|plz|asap|rush|tomorrow|today|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|will ?call|pick ?up|tax exempt|no subs?|substitut\w+|quote only|price only|p\.?o\.? to follow|(?:call|text|ring|phone) (?:me|us|him|her)\b.{0,30}\b(?:if|when|before|once|after|as soon as|first)|if .{3,40} (?:call|text|ring|phone) (?:me|us|him|her))\b/;
/** "Buildings and Grounds" and "Center for Health" say no more than a name does, nor does the "attn" of an address. */
const NAMES = /^(?:and|or|of|the|for|at|to|in|on|by|with|a|w)$/;

export function rowTests(raw: string, reader: Reader, index: CatalogIndex): RowTests {
  const tokensOf = (row: TextRow) => reader.tokens(row.from, row.to);
  return {
    isItem: (row, counted = false) => isItem(tokensOf(row), row.text, index, counted),
    thing: (row) => thingIn(tokensOf(row), raw.slice(row.start, row.end), index),
    asksAt: ({ text }) => text.search(ASKS),
    // A card has a capital on every word that says something: "Service & Supply". People write "ship it complete".
    talks: (row) =>
      SAYS.test(row.text) ||
      (!REACHES.test(row.text) && tokensOf(row).some(({ kind, value, at }) => kind === "chat" && !NAMES.test(value) && /\p{Ll}/u.test(raw[reader.atoms[at].start]))),
    from: (row, at) => {
      const left = row.text.slice(at);
      const start = row.start + at + left.length - left.trimStart().length;
      return { ...row, start, from: firstAfter(reader.atoms, start), text: left.trim(), indent: row.indent + start - row.start };
    },
  };
}
