/**
 * Turns what people really type into something rules can match, without losing
 * where each word came from.
 *
 *   "A/C is OUT!! 84 upstairs, helppp"  ->  "ac is out . 84 upstairs help"
 *
 * Every word of the plain text remembers its place in the original, so the
 * screen can mark exactly what was caught.
 */

import type { Respell } from "./spelling";

export interface Span {
  start: number;
  end: number;
}

interface Word extends Span {
  text: string;
}

/** "Neck, Shoulder, Hip" is how it is filed, "neck, shoulder and hip" is how people say it. */
export function asList(values: string): string {
  return values.toLowerCase().replace(/, ([^,]+)$/, " and $1");
}

export interface PlainText {
  original: string;
  /** Lower case, no accents or apostrophes, one space between words, "." and "?" on their own. */
  plain: string;
  /** Whole words of the original behind plain[from, to). */
  spanOf: (from: number, to: number) => Span;
}

/** Written so often in texts that they count as spelling. */
const SHORTHAND: Record<string, string> = {
  "a/c": "ac",
  "w/": "with",
  "w/o": "without",
  "b/c": "because",
  "2day": "today",
  "2nite": "tonight",
  "2night": "tonight",
  "2morrow": "tomorrow",
  "2moro": "tomorrow",
  abt: "about",
  anyting: "anything",
  appt: "appointment",
  appts: "appointments",
  atty: "attorney",
  attny: "attorney",
  b4: "before",
  bc: "because",
  bldg: "building",
  bout: "about",
  coz: "because",
  cuz: "because",
  dr: "doctor",
  est: "estimate",
  gimme: "give me",
  gonna: "going to",
  gotta: "got to",
  hosp: "hospital",
  hrs: "hours",
  hr: "hour",
  ins: "insurance",
  insur: "insurance",
  lemme: "let me",
  min: "minutes",
  mins: "minutes",
  mos: "months",
  msg: "message",
  mtg: "meeting",
  n: "and",
  nite: "night",
  ofc: "office",
  plz: "please",
  pls: "please",
  r: "are",
  sched: "schedule",
  thx: "thanks",
  thru: "through",
  tmr: "tomorrow",
  tmrw: "tomorrow",
  tmw: "tomorrow",
  tonite: "tonight",
  txt: "text",
  u: "you",
  ur: "your",
  w: "with",
  wanna: "want to",
  watr: "water",
  wter: "water",
  wtr: "water",
  wk: "week",
  wks: "weeks",
  wknd: "weekend",
  yr: "year",
  yrs: "years",
  // Spanish
  pq: "porque",
  xq: "porque",
  q: "que",
  tmb: "tambien",
};

/** A full stop after these ends the abbreviation, not the sentence. */
const ABBREVIATIONS = new Set(
  "sq ft st ave blvd rd hwy dr mr mrs ms jr sr apt appt approx vs etc inc co no ext min hr hrs mon tue tues wed thu thur thurs fri sat sun jan feb mar apr jun jul aug sep sept oct nov dec".split(
    " ",
  ),
);

const WORDS = new RegExp(
  [
    String.raw`(?<short>(?:w\/o|[ab]\/c)(?!\p{L})|w\/|(?:b4|2day|2nite|2night|2morrow|2moro)(?![\p{L}\d]))`,
    // "a.m.", "U.S.", and names spelled out as D-E-T-T
    String.raw`(?<letters>(?<!\p{L})\p{L}(?:[.]\p{L})+[.]?(?!\p{L})|(?<!\p{L})\p{L}(?:-\p{L}){2,}(?!\p{L}))`,
    String.raw`(?<ordinal>\d+(?:st|nd|rd|th)(?!\p{L}))`,
    String.raw`(?<number>\$?\d[\d,]*(?:[.:]\d+)*)`,
    String.raw`(?<word>\p{L}[\p{L}\p{M}'’\x60]*)`,
    String.raw`(?<end>[.!?\n]+)`,
    String.raw`(?<sign>[&@])`,
  ].join("|"),
  "giu",
);

const SIGNS: Record<string, string> = { "&": "and", "@": "at" };

function bare(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\p{M}'’`]/gu, "");
}

function readWords(original: string, respell: Respell): Word[] {
  const words: Word[] = [];
  for (const match of original.matchAll(WORDS)) {
    const start = match.index;
    const end = start + match[0].length;
    const { short, letters, ordinal, number, word, sign } = match.groups ?? {};
    const previous = words.at(-1);

    if (short || word) {
      const text = bare(short ?? word);
      const thousands = text === "k" && previous?.end === start && /^\$?[\d.]+$/.test(previous.text);
      if (thousands && previous) {
        const dollars = previous.text.startsWith("$") ? "$" : "";
        previous.text = `${dollars}${Number(previous.text.replace("$", "")) * 1000}`;
        previous.end = end;
      } else {
        words.push({ text: SHORTHAND[text] ?? respell(text), start, end });
      }
    } else if (letters) {
      words.push({ text: bare(letters).replace(/[.-]/g, ""), start, end });
    } else if (ordinal || number) {
      words.push({ text: (ordinal ?? number).toLowerCase().replaceAll(",", ""), start, end });
    } else if (sign) {
      words.push({ text: SIGNS[sign], start, end });
    } else if (previous && previous.text !== "." && previous.text !== "?") {
      const isAbbreviation = match[0] === "." && ABBREVIATIONS.has(bare(original.slice(previous.start, previous.end)));
      if (!isAbbreviation) words.push({ text: match[0].includes("?") ? "?" : ".", start, end });
    }
  }
  return words;
}

export function readText(original: string, respell: Respell = (word) => word): PlainText {
  const words = readWords(original, respell);
  const starts: number[] = [];
  let plain = "";
  for (const word of words) {
    if (plain) plain += " ";
    starts.push(plain.length);
    plain += word.text;
  }
  return {
    original,
    plain,
    spanOf: (from, to) => {
      const touched = words.filter(
        (word, i) => starts[i] < to && starts[i] + word.text.length > from,
      );
      return { start: touched[0]?.start ?? 0, end: touched.at(-1)?.end ?? 0 };
    },
  };
}
