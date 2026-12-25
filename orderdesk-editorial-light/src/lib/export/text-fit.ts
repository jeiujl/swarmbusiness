/**
 * Measures Public Sans without a browser, so the PDF, the HTML file and the
 * sheet on screen break their lines and pages in the same places.
 */

export type Weight = 400 | 600;

/** What the bundled fonts can draw. */
const DRAWABLE = /[ -~\u00a1-\u00ff\u0152\u0153\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039\u203a\u20ac\u2122]/;

const SPELLED: Record<string, string> = {
  "\u2032": "'",
  "\u2033": '"',
  "\u2192": "to",
  "\u2126": "ohm",
  "\u03a9": "ohm",
  "\u2264": "<=",
  "\u2265": ">=",
  "\u2212": "\u2013",
  "\u2010": "-",
  "\u2011": "-",
  "\u2015": "-",
};

/**
 * Spells out what the fonts have no glyph for, because contractors paste inch
 * marks, eighths and emoji. Anything with no plain equivalent is dropped.
 */
export const printable = (text: string): string =>
  text
    .replace(/(\d?)([\u2150-\u215e])/gu, (_, whole: string, fraction: string) => {
      const spelled = fraction.normalize("NFKD").replace("\u2044", "/");
      return whole ? `${whole}-${spelled}` : spelled;
    })
    .replace(/[^ -~]/gu, (ch) => {
      if (DRAWABLE.test(ch)) return ch;
      if (/\s/.test(ch)) return " ";
      const plain = SPELLED[ch] ?? ch.normalize("NFKD").replace(/\p{M}/gu, "");
      return [...plain].every((c) => DRAWABLE.test(c)) ? plain : "";
    })
    .replace(/ {2,}/g, " ")
    .trim();

const FIRST = 32;

/** Advance widths in thousandths of an em, for the characters from space to tilde. */
const WIDTHS: Record<Weight, number[]> = {
  400: `243 251 426 603 658 904 708 248 302 309 394 554 242 378 225 350 612 407 596 630 628 640 622
    600 648 624 226 240 546 554 546 521 831 710 670 688 694 620 594 733 766 283 388 682 578 886 754
    734 636 748 676 670 594 700 672 954 688 607 637 303 350 303 473 518 218 553 596 544 596 566 396
    622 576 248 262 562 303 865 577 566 596 596 391 506 389 580 504 780 564 535 480 328 263 332 568`
    .split(/\s+/)
    .map(Number),
  600: `234 268 455 610 670 923 750 255 320 324 437 573 260 386 250 368 630 418 618 649 644 659 643
    614 660 643 250 261 563 573 563 528 829 719 678 704 708 628 604 747 768 296 396 701 578 903 770
    748 645 762 687 682 606 714 690 962 704 640 654 322 368 322 479 536 243 560 603 546 603 572 396
    626 585 258 276 572 317 882 586 571 602 602 402 518 404 588 513 784 577 550 489 358 266 360 592`
    .split(/\s+/)
    .map(Number),
};

/** Punctuation outside ASCII is taken as wide, so an estimate errs towards more room. */
const UNKNOWN = 760;

/** Width in the same unit as size. Accented letters are as wide as their plain ones. */
export function textWidth(text: string, size: number, weight: Weight = 400): number {
  const widths = WIDTHS[weight];
  let total = 0;
  for (const ch of text.normalize("NFD").replace(/\p{M}/gu, "")) {
    total += widths[ch.codePointAt(0)! - FIRST] ?? UNKNOWN;
  }
  return (total * size) / 1000;
}

/** Digits in a column of numbers are all as wide as the widest one, 0.7 of their size, and so is the dollar sign. */
export function figuresWidth(text: string, size: number, weight: Weight = 400): number {
  const digits = text.match(/[\d$]/g)?.length ?? 0;
  return textWidth(text.replace(/[\d$]/g, ""), size, weight) + digits * 0.7 * size;
}

/** As much of a text as fits on one line, with an ellipsis where it was cut. */
export function oneLine(text: string, width: number, size: number, weight: Weight = 400): string {
  if (textWidth(text, size, weight) <= width) return text;
  let end = text.length;
  const cut = () => `${text.slice(0, end).replace(/[\s,.;:&-]+$/, "")}\u2026`;
  while (end > 0 && textWidth(cut(), size, weight) > width) end--;
  return cut();
}

/** Where a long part number, address or email can be broken: after one of these. */
const SEAMS = ["-", "/", ",", "@", "."];

/** Cuts a word that is wider than the line, after a seam where there is one. */
function splitWord(word: string, width: number, size: number, weight: Weight): string[] {
  const pieces: string[] = [];
  let rest = word;
  while (textWidth(rest, size, weight) > width) {
    const chars = [...rest];
    let fits = 1;
    while (fits < chars.length && textWidth(chars.slice(0, fits + 1).join(""), size, weight) <= width) {
      fits++;
    }
    const head = chars.slice(0, fits).join("");
    const seam = Math.max(...SEAMS.map((mark) => head.lastIndexOf(mark))) + 1;
    const cut = seam > head.length / 3 ? seam : head.length;
    pieces.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) pieces.push(rest);
  return pieces;
}

const ASCII_FOR: Record<string, string> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2022": "-",
  "\u2026": "...",
  "\u00d7": "x",
  "\u00b0": " deg",
  "\u00b1": "+/-",
  "\u00b5": "u",
  "\u00bd": "1/2",
  "\u00bc": "1/4",
  "\u00be": "3/4",
  "\u2122": "",
  "\u00ae": "",
  "\u00a9": "",
};

/** Text for systems older than Unicode: accents and marks become the nearest plain letters. */
export const plainAscii = (text: string): string =>
  printable(text.replace(/(\d)([\u00bc-\u00be])/g, "$1-$2"))
    .replace(/[^ -~]/gu, (ch) => ASCII_FOR[ch] ?? ch.normalize("NFKD").replace(/[^ -~]/gu, ""))
    .replace(/ {2,}/g, " ")
    .trim();

/** Kept free at the end of each line, because renderers round widths up. */
const IN_HAND = 0.75;

/** Breaks text into the lines it will take at this width. Always at least one line. */
export function wrapText(text: string, room: number, size: number, weight: Weight = 400): string[] {
  const width = room - IN_HAND;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (textWidth(joined, size, weight) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    const pieces = splitWord(word, width, size, weight);
    line = pieces.pop()!;
    lines.push(...pieces);
  }
  if (line || lines.length === 0) lines.push(line);
  return lines;
}
