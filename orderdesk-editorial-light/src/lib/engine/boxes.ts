import type { TextRow } from "@/lib/engine/rows";
import type { Span } from "@/lib/types";

/**
 * The boxes at the head of a printed form, with their labels side by side and
 * what they are for below:
 *
 *   P.O. NUMBER   JOB                 REQUIRED   SHIP VIA
 *   44712         Harlem Road school  01/14/27   Best way
 */

export type BoxField = "po" | "job" | "need-by" | "date" | "other";

/** What stands in a box. */
export interface Box extends Span {
  field: BoxField;
}

const NUMBERED = String.raw`(?: ?(?:no|num|number|name|ref|#)\.?)?`;
const LABELS: [RegExp, BoxField][] = [
  [new RegExp(String.raw`^(?:(?:your|our|customer|cust\.?|buyer'?s) )?(?:p\. ?o\.|po|purchase order)${NUMBERED}$|^order ?(?:no|num|number|#)\.?$`), "po"],
  [new RegExp(String.raw`^(?:your )?(?:job|project|proj\.?|job ?site|site)${NUMBERED}$`), "job"],
  [/^(?:needed|need|req'?d\.?|required|deliver|delivery|due|want|wanted|ship)(?: ?(?:by|on|date|before))$|^(?:needed|required|req'?d\.?|due)$|^date (?:needed|required|req'?d\.?|wanted|due)$/, "need-by"],
  [/^(?:(?:order|po|p\. ?o\.|issue|quote|req|requisition) )?date(?: (?:issued|ordered|of order))?$/, "date"],
  [
    new RegExp(
      String.raw`^(?:(?:payment )?terms|ship(?:ped|ping)? (?:via|method)|via|f\.?o\.?b\.?(?: point)?|freight|buyer|contact|attn\.?|attention|phone|fax|page|rep|sales ?(?:person|rep)|dep(?:t\.?|artment)|` +
        String.raw`(?:requested|ordered|approved|accepted|authori[sz]ed|signed|prepared|issued) by|(?:quote|req|requisition|acct\.?|account|vendor|supplier|customer|cust\.?|ref\.?|reference|cost code)${NUMBERED})$`,
    ),
    "other",
  ],
];
const fieldOf = (label: string): BoxField | null => LABELS.find(([pattern]) => pattern.test(label.replace(/[:_]+$/, "").trim()))?.[1] ?? null;

interface Cell extends Span {
  text: string;
  /** Characters from the edge of the page. */
  from: number;
  to: number;
}

/** What tabs or two spaces part. A cell with nothing in it keeps its place between tabs. */
function cellsOf(row: TextRow): Cell[] {
  const edge = row.start - row.indent;
  const cell = (start: number, text: string): Cell => ({ text, start, end: start + text.length, from: start - edge, to: start + text.length - edge });
  if (!row.text.includes("\t")) return Array.from(row.text.matchAll(/\S+(?: \S+)*/g), ({ index, 0: text }) => cell(row.start + index, text));
  let at = row.start;
  return row.text.split("\t").map((text) => {
    const found = cell(at + text.length - text.trimStart().length, text.trim());
    at += text.length + 1;
    return found;
  });
}

const gap = (a: Cell, b: Cell) => Math.max(a.from - b.to, b.from - a.to, 0) + Math.abs(a.from - b.from) / 100;
const MOST_BOXES = 12;

/** The labels of a row that heads boxes, or null when it is anything else. */
function labelsOf(cells: Cell[]): (BoxField | null)[] | null {
  if (cells.length < 2 || cells.length > MOST_BOXES) return null;
  const fields = cells.map(({ text }) => fieldOf(text));
  const known = fields.filter((field) => field !== null).length;
  return known > 1 && known * 3 >= cells.length * 2 ? fields : null;
}

/** Everything that stands in a box, in the order of the page. */
export function boxesIn(rows: TextRow[]): Box[] {
  const found: Box[] = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const labels = cellsOf(rows[i]);
    const fields = labelsOf(labels);
    if (!fields) continue;
    const values = cellsOf(rows[i + 1]);
    if (values.length > labels.length || labelsOf(values)) continue;
    const inOrder = values.length === labels.length || rows[i].text.includes("\t");
    values.forEach((value, k) => {
      const at = inOrder ? k : labels.reduce((best, label, c) => (gap(value, label) < gap(value, labels[best]) ? c : best), 0);
      const field = fields[at];
      if (field && value.text) found.push({ start: value.start, end: value.end, field });
    });
  }
  return found;
}
