/**
 * Whether two names, or two part numbers, are one to whoever reads them. A letter of
 * another alphabet and a character without a shape make them two for a program only.
 */

/** Cyrillic, Greek and Armenian letters behind the letter of ours they look like. */
const LOOKS_LIKE: Record<string, string> = {
  A: "АΑ", B: "ВΒ", C: "СϹ", E: "ЕΕ", G: "Ԍ", H: "НΗҺ", I: "ІΙӀ", J: "ЈͿ", K: "КΚ", M: "МΜϺ", N: "Ν", O: "ОΟՕ",
  P: "РΡ", Q: "Ԛ", S: "ЅՏ", T: "ТΤ", U: "Ս", V: "Ѵ", W: "Ԝ", X: "ХΧ", Y: "УΥҮ", Z: "Ζ",
  a: "аαɑ", c: "сϲ", d: "ԁ", e: "еҽ", g: "ɡց", h: "һհ", i: "іι", j: "јϳ", k: "кκ", l: "ӏ", n: "ո", o: "оοօ",
  p: "рρ", q: "ԛգ", r: "г", s: "ѕ", u: "υս", v: "νѵ", w: "ԝѡ", x: "хχ", y: "уγү", z: "ᴢ",
};
const OURS = new Map(Object.entries(LOOKS_LIKE).flatMap(([ours, others]) => [...others].map((other) => [other, ours] as const)));
/** One letter for one letter, so that a place in the text stays where it is. */
export const inOurs = (text: string): string => text.replace(/[^\p{ASCII}]/gu, (letter) => OURS.get(letter) ?? letter);

/** These take up room, and nobody sees anything there. */
const BLANK = /[\u115f\u1160\u2800\u3164\uffa0]/gu;
const UNSEEN = /[\p{Default_Ignorable_Code_Point}\p{M}]/gu;

/** A text in capitals and in our letters, without accents and without what nobody sees. For comparing only. */
export const asRead = (text: string): string =>
  inOurs(inOurs(text).replace(BLANK, " ").normalize("NFKD").replace(UNSEEN, "").toUpperCase());

/** Between small letters a capital i passes for an l, and so do a one and a stroke. */
const withLs = (name: string): string =>
  inOurs(name).replace(/(?<=\p{Ll})I|I(?=\p{Ll})|[1|]/gu, "l").replaceAll("0", "o");

const wordsOf = (name: string): string => asRead(name).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Names of people and of companies. "DaIe  Brandt." is Dale Brandt, whatever its letters are. */
export const sameName = (one: string, other: string): boolean =>
  wordsOf(one) === wordsOf(other) || wordsOf(withLs(one)) === wordsOf(withLs(other));
