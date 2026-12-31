import { FILLER, withoutMarks } from "@/lib/engine/markup";
import type { Span } from "@/lib/types";

/**
 * The lowest layer: characters, rows and atoms. Nothing here knows about parts.
 * Every position handed out is a position in the original text, which is never
 * altered, so the interface can point at the exact words.
 */

/** Look-alikes and accents, one character for one character. */
const PLAIN: Record<string, string> = Object.fromEntries(
  [
    ["\u2018\u2019\u201a\u201b\u2032\u02bc\u00b4`", "'"],
    ["\u201c\u201d\u201e\u2033\u00ab\u00bb", '"'],
    ["\u2010\u2011\u2012\u2013\u2014\u2015\u2212\ufe58\uff0d", "-"],
    ["\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2008\u2009\u200a\u202f\u205f\u3000", " "],
    ["\u200b\u200c\u200d\u2060\ufeff\u00ad\u200e\u200f\u202a\u202b\u202c\u202d\u202e", " "],
    ["\u0000\u0001\u0002\u0003\u0004\u0005\u0006\u0007\b\u000e\u000f\u001b", " "],
    ["\u2022\u00b7\u2023\u25aa\u25ab\u25cf\u25cb\u25e6\u2043\u2219\u25a0\u25a1\u2610\u2611\u2713\u2714\u27a2\u25ba", "\u2022"],
    ["\u00d7\u2715\u2716\u2a2f", "x"],
    ["\u2044\u2215", "/"],
    ["\u00b5\u03bc", "u"],
    ["\u2116", "#"],
    ["\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5", "a"],
    ["\u00e8\u00e9\u00ea\u00eb", "e"],
    ["\u00ec\u00ed\u00ee\u00ef", "i"],
    ["\u00f2\u00f3\u00f4\u00f5\u00f6", "o"],
    ["\u00f9\u00fa\u00fb\u00fc", "u"],
    ["\u00f1", "n"],
    ["\u00e7", "c"],
    ["\u2028\u2029\u0085", "\n"],
    ["\uff10", "0"],
    ["\uff11", "1"],
    ["\uff12", "2"],
    ["\uff13", "3"],
    ["\uff14", "4"],
    ["\uff15", "5"],
    ["\uff16", "6"],
    ["\uff17", "7"],
    ["\uff18", "8"],
    ["\uff19", "9"],
  ].flatMap(([from, to]) => [...from].map((ch) => [ch, to])),
);

/** Matches everything PLAIN might change. */
const UNUSUAL = /[^\t\n\v\f\r -_a-~]/g;

/** Stands for the quote that ends a spreadsheet's cell in `plain()`, because it is no inch mark: "25","T5320-W". */
export const CELL_END = "\u201d";
const QUOTED_CELL = /(^|[,;\t]) ?"(?:[^"\n\r]|"")*"(?= *(?:[,;\t\r\n]|$))/gm;

const lowerOne = (ch: string) => {
  const lower = ch.toLowerCase();
  return lower.length === 1 ? lower : ch;
};

/**
 * The text in lower case with look-alike characters made plain. It has the same
 * length as the original, so a position in one is a position in the other.
 */
export function plain(text: string): string {
  const seen = withoutMarks(text.includes(FILLER) ? text.replaceAll(FILLER, " ") : text);
  const lower = seen.toLowerCase();
  // A few capitals grow when lowered (the Turkish dotted I). Then go one by one.
  const same = lower.length === seen.length ? lower : seen.replace(/[\s\S]/g, lowerOne);
  const simple = same.replace(UNUSUAL, (ch) => PLAIN[ch] ?? ch);
  return simple.includes('"') ? simple.replace(QUOTED_CELL, (cell) => cell.slice(0, -1) + CELL_END) : simple;
}

export interface Row extends Span {
  /** The row as plain text, without the line break, not trimmed. */
  text: string;
}

/** Lines of the text without their line breaks. Takes the output of plain(). */
export function splitRows(text: string): Row[] {
  const rows: Row[] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const ch = text.charCodeAt(i);
    const end = i === text.length || ch === 10 || ch === 13 || ch === 12 || ch === 11;
    if (!end) continue;
    rows.push({ start, end: i, text: text.slice(start, i) });
    if (ch === 13 && text.charCodeAt(i + 1) === 10) i++;
    start = i + 1;
  }
  return rows;
}

/** A span without the white space around it. */
export function trimSpan(text: string, { start, end }: Span): Span {
  const isBlank = (at: number) => text.charCodeAt(at) <= 32 || text[at] === FILLER;
  while (start < end && isBlank(start)) start++;
  while (end > start && isBlank(end - 1)) end--;
  return { start, end };
}

/** How far an atom stands from the one before it. */
export const TOUCHING = 0;
export const SPACED = 1;
/** Two spaces or a tab: a column edge, or someone lining things up by hand. */
export const APART = 2;
export const NEW_ROW = 3;
/** At least one empty row in between. */
export const NEW_BLOCK = 4;

/**
 * The smallest piece of text: a run of letters, a number (with its thousands
 * commas, decimals or slash: "1,000", "4.10", "3/4", "12/2"), or any other
 * character, a run of the same dots or dashes being one.
 */
export interface Atom extends Span {
  kind: "word" | "number" | "sign";
  text: string;
  gap: 0 | 1 | 2 | 3 | 4;
}

const FRACTION_SIGNS: Record<string, string> = {
  "\u00bc": "1/4",
  "\u00bd": "1/2",
  "\u00be": "3/4",
  "\u2153": "1/3",
  "\u2154": "2/3",
  "\u215b": "1/8",
  "\u215c": "3/8",
  "\u215d": "5/8",
  "\u215e": "7/8",
};

/**
 * Bounded or single-choice repeats only, so no input can make it backtrack far.
 * A line of dots or dashes that leads the eye across the page is one sign.
 */
const ATOM =
  /([a-z\u00df-\u024f\u0370-\u1fff\u3040-\ud7ff]+(?:'[a-z]+)*)|((?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?(?:\/\d{1,4}(?:\.\d+)?(?!\d))?|\.\d+)|([.\-_=*~])\3+|[^\s]/g;

/** "QO120,100" and "QO120,100,200" are cells. "1,000" alone is a thousand. */
const isList = (text: string, start: number, end: number) =>
  /[a-z\d,]/.test(text[start - 1] ?? " ") || (text[end] === "," && /\S/.test(text[end + 1] ?? " "));

function gapBetween(text: string, from: number, to: number): Atom["gap"] {
  if (from === to) return TOUCHING;
  let breaks = 0;
  let wide = false;
  let width = 0;
  for (let i = from; i < to; i++) {
    const ch = text.charCodeAt(i);
    if (text[i] !== FILLER) width++;
    if (ch === 10 || ch === 11 || ch === 12 || (ch === 13 && text.charCodeAt(i + 1) !== 10)) breaks++;
    else if (ch === 9) wide = true;
  }
  if (breaks > 1) return NEW_BLOCK;
  if (breaks === 1) return NEW_ROW;
  if (width === 0) return TOUCHING;
  return wide || width > 1 ? APART : SPACED;
}

/** Splits plain text, or a piece of it, into atoms. */
export function atomize(text: string, from = 0, to = text.length): Atom[] {
  const atoms: Atom[] = [];
  const piece = from === 0 && to === text.length ? text : text.slice(from, to);
  let last = 0;
  const add = (kind: Atom["kind"], written: string, start: number, end: number) => {
    const gap = atoms.length === 0 ? (start > 0 ? SPACED : TOUCHING) : gapBetween(piece, last, start);
    atoms.push({ kind, text: written, start: start + from, end: end + from, gap });
    last = end;
  };
  for (const found of piece.matchAll(ATOM)) {
    const start = found.index;
    const end = start + found[0].length;
    const fraction = FRACTION_SIGNS[found[0]];
    if (found[2]?.includes(",") && isList(piece, start, end)) {
      let at = start;
      for (const cell of found[0].split(/(,)/)) {
        add(cell === "," ? "sign" : "number", cell, at, at + cell.length);
        at += cell.length;
      }
    } else add(found[1] && !fraction ? "word" : found[2] || fraction ? "number" : "sign", fraction ?? found[0], start, end);
  }
  return atoms;
}

/** Letters and digits only, in capitals: how part numbers are compared. */
export const bare = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The first of some spans in order that ends behind a position. */
export function firstAfter(spans: { end: number }[], position: number): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (spans[middle].end <= position) low = middle + 1;
    else high = middle;
  }
  return low;
}
