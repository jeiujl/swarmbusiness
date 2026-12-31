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

/** Rows of plain text. An empty row, or one with nothing but quote marks, is left out. */
export function textRows(text: string, atoms: Atom[]): TextRow[] {
  const rows: TextRow[] = [];
  let at = 0;
  let opens = true;
  for (const row of splitRows(text)) {
    let from = at;
    while (at < atoms.length && atoms[at].start < row.end) at++;
    let quoted = 0;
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
      indent: span.start - row.start - quoted,
    });
    opens = false;
  }
  return rows;
}
