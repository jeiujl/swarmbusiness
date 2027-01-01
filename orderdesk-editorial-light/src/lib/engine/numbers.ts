import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";

/** Numbers as people write and say them: 12, 1,000, 3/4, 1-1/4, 2.5, twelve, one twenty. */

export interface NumberRead {
  /** Canonical form: "20", "3/4", "1-1/4", "7.5". */
  value: string;
  /** What it is worth. For a pair such as 12/2 this is not a quantity. */
  n: number;
  /** Index of the first atom after it. */
  next: number;
  /** Written out in words. */
  spoken: boolean;
  /** A whole number and a fraction with only a space between: "1 1/4", or one of 1/4? */
  loose: boolean;
}

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12,
  quince: 15,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50,
};
/** "two nineties", "some forty fives": a size, and never a count. */
const PLURALS: Record<string, number> = { twenties: 20, thirties: 30, forties: 40, fifties: 50, sixties: 60, nineties: 90, fives: 5 };
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, cien: 100, mil: 1000 };

const isUnit = (word: string) => Object.hasOwn(UNITS, word);
const isTens = (word: string) => Object.hasOwn(TENS, word);
const isScale = (word: string) => Object.hasOwn(SCALES, word);
const isPlural = (word: string) => Object.hasOwn(PLURALS, word);
export const isNumberWord = (word: string) => isUnit(word) || isTens(word) || isPlural(word);

/** Trade sizes that exist, so "6 3/4" can be told from "1 1/4". Shafts go by sixteenths. */
const TRADE_SIZES = new Set([
  "1-1/8", "1-1/4", "1-3/8", "1-1/2", "1-5/8", "1-3/4", "2-1/8", "2-1/4", "2-1/2", "3-1/2", "4-11/16",
  "1-1/16", "1-3/16", "1-7/16", "1-11/16", "1-15/16", "2-3/16", "2-7/16", "2-11/16", "2-15/16", "3-7/16", "3-15/16",
]);

const DECIMALS: Record<string, string> = {
  "125": "1/8", "1875": "3/16", "25": "1/4", "3125": "5/16", "375": "3/8", "5": "1/2", "50": "1/2", "625": "5/8", "75": "3/4", "875": "7/8",
};

/** A decimal as the fraction it stands for: "1.25" is "1-1/4". Null when it is not one. */
export function asFraction(value: string): string | null {
  if (!/^\d*\.\d+$/.test(value)) return null;
  const [whole, decimals] = value.split(".");
  const part = decimals ? DECIMALS[decimals] : undefined;
  if (!part) return null;
  return Number(whole) > 0 ? `${Number(whole)}-${part}` : part;
}

export function worth(value: string): number {
  const [head, tail] = value.includes("-") ? value.split("-") : ["0", value];
  const [over, under] = tail.split("/");
  return Number(head) + (under ? Number(over) / Number(under) : Number(over));
}

/** A fraction of one, not a pair such as 12/2 or 120/240. */
export const isProperFraction = (value: string): boolean => {
  const slash = value.indexOf("/");
  if (slash < 0) return false;
  const over = Number(value.slice(0, slash));
  const under = Number(value.slice(slash + 1));
  return over > 0 && over < under && [2, 3, 4, 8, 16, 32, 64].includes(under);
};

/** Whether a whole number runs on into a fraction: the 1 of "H 1-1/8", and not the 120 of "QO120 1/2". */
export function runsIntoFraction(atoms: Atom[], at: number): boolean {
  const size = readNumber(atoms, at);
  return size !== null && size.next > at + 1 && isSize(size.value);
}

/** A size as printed: "3/4", "1-1/4", or "1.25" written for it. */
export const isSize = (value: string): boolean =>
  isProperFraction(value.slice(value.indexOf("-") + 1)) || asFraction(value) !== null;

/** "twenty three quarter nineties" is twenty of 3/4, because nothing measures 23 quarters. */
const startsFraction = (atoms: Atom[], at: number) =>
  /^(?:three|five|seven)$/.test(atoms[at].text) && /^(?:quarters?|eighths?|sixteenths?)$/.test(atoms[at + 1]?.text ?? "") && atoms[at + 1].gap <= SPACED;

/**
 * Where the rest of "a hundred and twenty" starts, or 0. A hundred with nothing
 * behind it is left to the units, as a dozen is.
 */
function afterOneHundred(atoms: Atom[], at: number): number {
  const article = /^(?:a|an|one)$/.test(atoms[at].text) ? at + 1 : at;
  const isSpaced = (i: number) => i === at || atoms[i]?.gap === SPACED;
  if (!/^(?:hundred|thousand)$/.test(atoms[article]?.text ?? "") || !isSpaced(article)) return 0;
  const rest = atoms[article + 1]?.text === "and" ? article + 2 : article + 1;
  const word = atoms[rest]?.text ?? "";
  // "a hundred two pole breakers" may be a hundred of them, and "a hundred and two" may not.
  return isSpaced(article + 1) && isSpaced(rest) && (isTens(word) || (isUnit(word) && (UNITS[word] >= 10 || rest > article + 1))) ? article : 0;
}

/** "twenty five" is 25, "one twenty" is 120, "two hundred fifty" is 250. */
function spokenNumber(atoms: Atom[], at: number): NumberRead | null {
  const hundred = afterOneHundred(atoms, at);
  let digits = "";
  let total = 0;
  let current = hundred ? 1 : 0;
  let next = hundred || at;
  let scaled = false;
  let last: "unit" | "teen" | "tens" | null = hundred ? "unit" : null;
  while (next < atoms.length) {
    const { kind, text, gap } = atoms[next];
    if (next > at && text === "-" && gap === TOUCHING && isNumberWord(atoms[next + 1]?.text ?? "")) {
      next++;
      continue;
    }
    if (kind !== "word" || (next > at && gap > SPACED)) break;
    if (isPlural(text)) {
      const whole = PLURALS[text] >= 20;
      if (last !== (whole ? null : "tens") || scaled) break;
      return { value: whole ? String(PLURALS[text]) : digits.slice(0, -1) + PLURALS[text], n: NaN, next: next + 1, spoken: true, loose: false };
    }
    if (isTens(text)) {
      if (last === "tens" || last === "teen") break;
      digits += String(TENS[text]);
      // "one twenty" is how people say 120.
      current = last === "unit" && !scaled ? current * 100 + TENS[text] : current + TENS[text];
      last = "tens";
    } else if (isUnit(text)) {
      if (next > at && startsFraction(atoms, next)) break;
      const n = UNITS[text];
      if (last === "tens" && n < 10 && n > 0) digits = digits.slice(0, -1) + String(n);
      else if (last === null || (last === "unit" && n >= 10)) digits += String(n);
      else break;
      current = last === "unit" && n >= 10 && !scaled ? current * 100 + n : current + n;
      last = last === "tens" ? "teen" : n >= 10 ? "teen" : "unit";
    } else if (isScale(text) && last !== null) {
      if (text === "thousand" || text === "mil") {
        total += current * 1000;
        current = 0;
      } else current *= 100;
      scaled = true;
      last = null;
    } else if (text === "and" && scaled && isNumberWord(atoms[next + 1]?.text ?? "")) {
      next++;
      continue;
    } else break;
    next++;
  }
  if (next === at) return null;
  const n = total + current;
  return { value: scaled ? String(n) : digits || String(n), n, next, spoken: true, loose: false };
}

/** "half a dozen" is 6, "a dozen and a half" is 18 and "two and a half dozen" is 30. */
export function brokenDozen(atoms: Atom[], at: number): NumberRead | null {
  const word = (i: number) => (atoms[i] && (i === at || atoms[i].gap <= SPACED) ? atoms[i].text : "");
  const isDozen = (i: number) => /^(?:dozen|doz|dz|docena)$/.test(word(i));
  const isHalf = (i: number) => /^(?:half|1\/2|media)$/.test(word(i));
  const past = (i: number) => (word(i) === "a" ? i + 1 : i);
  const count = (n: number, next: number): NumberRead => ({ value: String(n), n, next, spoken: true, loose: false });
  if (isHalf(at) && isDozen(past(at + 1))) return count(6, past(at + 1) + 1);
  const article = word(at) === "a" && isDozen(at + 1) ? at + 1 : at;
  if (isDozen(article) && word(article + 1) === "and" && isHalf(past(article + 2))) return count(18, past(article + 2) + 1);
  const whole = isUnit(word(at)) ? UNITS[word(at)] : /^\d$/.test(word(at)) ? Number(word(at)) : 0;
  const half = whole > 0 ? past(word(at + 1) === "and" ? at + 2 : at + 1) : at;
  return half > at && isHalf(half) && isDozen(half + 1) ? count(whole * 12 + 6, half + 2) : null;
}

const DIGIT_WORDS: Record<string, string> = {
  oh: "0", o: "0", zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};
/** "Two double oh sevens": the last figure takes the plural. */
const LAST_DIGITS: Record<string, string> = { ones: "1", twos: "2", threes: "3", fours: "4", fives: "5", sixes: "6", sevens: "7", eights: "8", nines: "9" };

/** Longer than any number people say figure by figure, a phone number included. */
const SAID = 12;

/** A number spelled out figure by figure, as over the phone: "double oh seven", "one oh five". */
export function spelledOut(atoms: Atom[], at: number): { value: string; next: number } | null {
  let value = "";
  let next = at;
  // "Double-oh-seven"
  const past = (i: number) => (atoms[i]?.text === "-" && atoms[i].gap === TOUCHING ? i + 1 : i);
  while (next < atoms.length && value.length < SAID) {
    const from = next === at ? at : past(next);
    if (atoms[from]?.kind !== "word" || (from > at && atoms[from].gap > SPACED)) break;
    const times = { double: 2, triple: 3 }[atoms[from].text] ?? 1;
    const figure = times > 1 ? past(from + 1) : from;
    const said = atoms[figure]?.text ?? "";
    const digit = DIGIT_WORDS[said] ?? LAST_DIGITS[said];
    if (digit === undefined) break;
    value += digit.repeat(times);
    next = figure + 1;
    if (LAST_DIGITS[said]) break;
  }
  // Without a nought or a "double" in it, "two three" is more likely two of something.
  return value.length >= 3 && value.includes("0") ? { value, next } : null;
}

/** The number behind the letters of a part, where "one twenties" is 120 and never one of the twenties. */
export function saidNumber(atoms: Atom[], at: number): { value: string; next: number } | null {
  const said = spelledOut(atoms, at) ?? readNumber(atoms, at);
  const after = said && atoms[said.next];
  const tens = after && after.gap === SPACED ? PLURALS[after.text] : undefined;
  return said && tens !== undefined && tens >= 20 && said.value.length === 1 ? { value: said.value + tens, next: said.next + 1 } : said;
}

const SPOKEN_PARTS: Record<string, string> = {
  half: "1/2", quarter: "1/4", quarters: "1/4", eighth: "1/8", eighths: "1/8", sixteenths: "1/16", medio: "1/2", media: "1/2",
};

const isInchWord = (word: string) => word === "inch" || word === "in" || word === "inches" || word === '"';

/**
 * A size said in words: "half inch", "three quarter", "inch and a quarter",
 * "one and a half inch", "three eighths".
 */
export function spokenSize(atoms: Atom[], at: number): NumberRead | null {
  const word = (i: number) => (atoms[i] && (i === at || atoms[i].gap <= SPACED) ? atoms[i].text : "");
  const size = (value: string, next: number): NumberRead => ({ value, n: worth(value), next, spoken: true, loose: false });
  const article = (i: number) => (word(i) === "a" || word(i) === "an" ? i + 1 : i);

  // "inch and a quarter", "two inch and a half"
  const wholeInch = word(at) === "inch" ? 1 : isUnit(word(at)) && isInchWord(word(at + 1)) ? UNITS[word(at)] : 0;
  const afterInch = word(at) === "inch" ? at + 1 : at + 2;
  if (wholeInch && word(afterInch) === "and") {
    const i = article(afterInch + 1);
    const part = SPOKEN_PARTS[word(i)];
    if (part && part !== "1/16") return size(`${wholeInch}-${part}`, i + 1);
  }

  const lead = isUnit(word(at)) ? UNITS[word(at)] : /^\d$/.test(word(at)) ? Number(word(at)) : 0;
  if (lead > 0 && lead < 16) {
    // "three quarter", "three-eighths", "one half"
    const i = word(at + 1) === "-" ? at + 2 : at + 1;
    const part = SPOKEN_PARTS[word(i)];
    const under = part ? Number(part.slice(2)) : 0;
    if (part && lead % 2 === 1 && lead < under && (lead > 1 || word(at) === "one")) return size(`${lead}/${under}`, i + 1);
    // "one and a half", "1 and 1/2"
    if (word(at + 1) === "and" && lead < 7) {
      const j = article(at + 2);
      const rest = SPOKEN_PARTS[word(j)] ?? (isProperFraction(word(j)) ? word(j) : null);
      if (rest && rest !== "1/16") return size(`${lead}-${rest}`, j + 1);
    }
  }
  const alone = SPOKEN_PARTS[word(at)];
  return alone && alone !== "1/16" ? size(alone, at + 1) : null;
}

/**
 * The number that starts at an atom. With `join`, a whole number, a space and a
 * fraction are read as one size when that size exists.
 */
export function readNumber(atoms: Atom[], at: number, join = true): NumberRead | null {
  const first = atoms[at];
  if (!first) return null;
  if (first.kind === "word") return spokenNumber(atoms, at);
  if (first.kind !== "number") return null;

  const second = atoms[at + 1];
  const third = atoms[at + 2];
  const whole = /^\d{1,2}$/.test(first.text);
  if (whole && second) {
    const dashed = second.text === "-" && second.gap === TOUCHING && third?.gap === TOUCHING && isProperFraction(third.text);
    if (dashed) {
      const value = `${Number(first.text)}-${third.text}`;
      return { value, n: worth(value), next: at + 3, spoken: false, loose: false };
    }
    if (isProperFraction(second.text) && second.gap <= SPACED) {
      const value = `${Number(first.text)}-${second.text}`;
      const touching = second.gap === TOUCHING;
      // Nothing is counted across: "5 5/8 dia" is one size, whatever the trade stocks.
      const across = third !== undefined && third.gap <= SPACED && /^(?:dia|diam|diameter|od|bore|shaft)$/.test(third.text);
      if (touching || across || (join && TRADE_SIZES.has(value))) {
        return { value, n: worth(value), next: at + 2, spoken: false, loose: !touching && !across };
      }
    }
  }
  const text = first.text.replaceAll(",", "");
  const value = text.startsWith(".") ? `0${text}` : text;
  return { value, n: worth(value), next: at + 1, spoken: false, loose: false };
}

/** "2-2-2-4", "4/0-4/0-2/0": one gauge for each conductor of a service cable. */
const GAUGES = /^(?:[1-8]|1[02]|[1-4]\/0)(?:-(?:[1-8]|1[02]|[1-4]\/0)){2,3}$/;

/** "12/2" is gauge and conductors, "45/5" a capacitor for two motors. Null for other pairs. */
export function pairKind(value: string): "cable" | "service" | "capacitor" | null {
  if (GAUGES.test(value)) return "service";
  if (/^(?:(?:1[02468]|[1-8])\/[2-5]|18\/(?:[6-9]|1[02]))$/.test(value) && !isProperFraction(value)) return "cable";
  return /^[2-9][05]\/(?:3|4|5|6|7\.5|10|12\.5)$/.test(value) ? "capacitor" : null;
}
