import { splitRows, trimSpan, type Atom } from "@/lib/engine/text";
import type { Span } from "@/lib/types";

/** The rows of a document that have anything on them, each with the atoms it holds. */

/** What stands on a nameplate, label first: "HP 1/4   RPM 1075   V 208-230   PH 1   HZ 60". */
const PLATE_LABEL =
  /(?<![\w/-]|\d )(?:(?:mfr|mod(?:el)?|ser(?:ial)?|encl|ins|rot)(?: ?no\.?)?[ :\t]{1,8}(?=\w)|(?:hp|rpm|v|volts|ph|hz|fr|frame|fla|rla|lra|sfa?|amb)[ :\t]{1,8}(?=\.?\d)|a[ :\t]{1,8}(?=\d{1,2}\.\d))/g;
/** One of them may be any word. Two on a row are copied off a machine. */
export const isPlate = ({ text }: Pick<TextRow, "text">): boolean => [...text.matchAll(PLATE_LABEL)].length > 1;

export interface TextRow extends Span {
  /** First atom of the row, past any quote marks, and the one after its last. */
  from: number;
  to: number;
  /** Trimmed, in plain lower case, without quote marks. */
  text: string;
  /** How many ">" stand in front of it. */
  quoted: number;
  /** Characters before the first word. */
  indent: number;
  /** An empty row stands above it. */
  opens: boolean;
}

/** "1)" and "a)" with something behind them, and "2." with a space on both sides. */
const NUMBERED_ITEM = /(?<![\w(.$/#-])(?:(\d{1,2}|[a-h])\)(?= ?[a-z\d(#])|(\d{1,2})\.(?= +[a-z\d(#]))/g;
/** No row holds more items than this. */
const MOST_IN_A_ROW = 40;

/** Where the items start of a list that stands side by side: "1) A48 x2   2) B68 x1". They are read as rows of their own. */
export function listedInRows(text: string): number[] {
  const starts: number[] = [];
  for (const row of splitRows(text)) {
    if (!/[).]/.test(row.text)) continue;
    const found = [...row.text.matchAll(NUMBERED_ITEM)].filter(({ index }) => {
      const before = row.text.slice(0, index);
      // "QO120 (qty 1), QO230 (qty 2)"
      return before.lastIndexOf("(") <= before.lastIndexOf(")");
    });
    const isClosed = found[0]?.[1] !== undefined;
    const valueOf = (one: RegExpMatchArray) => (one[1] ? (/\d/.test(one[1]) ? Number(one[1]) : one[1].charCodeAt(0) - 96) : Number(one[2]));
    if (found.length < 2 || found.length > MOST_IN_A_ROW || valueOf(found[0]) !== 1) continue;
    // "1." may end a sentence, unless the row opens with it.
    if (!isClosed && row.text.slice(0, found[0].index).trim() !== "") continue;
    const isRun = found.every((one, i) => valueOf(one) === i + 1 && (one[1] !== undefined) === isClosed);
    const says = (from: number, to?: number) => /[a-z]{2}|\d{3}|[a-z]\d/.test(row.text.slice(from, to));
    if (isRun && found.every((one, i) => says(one.index + one[0].length, found[i + 1]?.index))) starts.push(...found.map(({ index }) => row.start + index));
  }
  return starts;
}

/** Rows of plain text. An empty row, or one with nothing but quote marks, is left out. `items` start rows of their own. */
export function textRows(text: string, atoms: Atom[], items: number[] = []): TextRow[] {
  const rows: TextRow[] = [];
  const pieces = splitRows(text).flatMap((row) => {
    const inside = items.filter((at) => at > row.start && at < row.end);
    return inside.length === 0 ? [row] : [row.start, ...inside].map((start, i) => ({ start, end: inside[i] ?? row.end, text: "", isItem: i > 0 }));
  });
  let at = 0;
  let opens = true;
  for (const row of pieces) {
    let from = at;
    while (at < atoms.length && atoms[at].start < row.end) at++;
    let quoted = "isItem" in row && row.isItem ? (rows.at(-1)?.quoted ?? 0) : 0;
    while (from < at && atoms[from].text === ">") {
      from++;
      quoted++;
    }
    if (from === at) {
      opens = true;
      continue;
    }
    const span = trimSpan(text, { start: atoms[from].start, end: row.end });
    rows.push({
      ...span, from, to: at, quoted, opens,
      text: text.slice(span.start, span.end),
      indent: Math.max(0, span.start - row.start - quoted),
    });
    opens = false;
  }
  return rows;
}
