/** Numbers the way people say them: "fourteen", "twenty five", "three hundred", "10k", "1,000". */

const UNITS: Readonly<Record<string, number>> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Readonly<Record<string, number>> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const SCALES: Readonly<Record<string, number>> = { hundred: 100, thousand: 1000, million: 1000000 };

export interface SpokenNumber {
  value: number;
  /** How many words it took. */
  length: number;
}

const DIGITS = /^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(k|m)?$/;

function fromDigits(word: string): number | null {
  const match = DIGITS.exec(word);
  if (!match) return null;
  const value = Number(match[1]!.replace(/,/g, "") + (match[2] ?? ""));
  return value * (match[3] === "k" ? 1000 : match[3] === "m" ? 1000000 : 1);
}

/** One word that is a number on its own: "nineteen", "twenty-five", "41", "10k". */
function single(word: string): number | null {
  if (word in UNITS) return UNITS[word]!;
  if (word in TENS) return TENS[word]!;
  const [tens = "", unit = ""] = word.split("-");
  if (tens in TENS && unit in UNITS) return TENS[tens]! + UNITS[unit]!;
  return fromDigits(word);
}

/**
 * Reads the number that starts at `from`, or null. Words are lower case. "One"
 * is left alone: "one of them" and "that one" are not counts.
 */
export function readNumber(words: readonly string[], from = 0): SpokenNumber | null {
  let total = 0;
  let group: number | null = null;
  let at = from;

  while (at < words.length) {
    const word = words[at]!;
    if (word in SCALES) {
      const scale = SCALES[word]!;
      if (group === null) break;
      if (scale === 100) {
        group *= 100;
      } else {
        total += group * scale;
        group = 0;
      }
      at++;
      continue;
    }
    if (word === "and" && group !== null && at > from && SCALES[words[at - 1]!] && single(words[at + 1] ?? "") !== null) {
      at++;
      continue;
    }
    const value = single(word);
    if (value === null) break;
    const previous = words[at - 1] ?? "";
    const joins = group === null || group === 0 || (previous in TENS && value < 10) || previous in SCALES || previous === "and";
    if (!joins) break;
    group = (group ?? 0) + value;
    at++;
  }

  if (group === null) return null;
  return { value: total + group, length: at - from };
}
