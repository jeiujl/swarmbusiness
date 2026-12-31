import type { TextRow } from "@/lib/engine/rows";
import type { Role } from "@/lib/engine/tables";
import type { Span } from "@/lib/types";

/**
 * Requests that write one item over several rows, with a label on each: "Part
 * no: LPJ-60SP", "Quantity: 12 EA". Purchasing systems and web forms send them.
 */

export interface Field extends Span {
  role: Role;
}

export interface FieldRecord {
  /** The rows of it. */
  rows: TextRow[];
  fields: Field[];
}

/** "ITEM 1", "Line 2 of 4", "#3": opens the next record, and counts nothing. */
const STARTS_RECORD = /^\W{0,4}(?:(?:item|line|ln|pos|position|part|product|articulo|partida)\s?(?:#|no\.?|number)?\s?\d{1,4}(?: of \d{1,4})?|#\s?\d{1,4}|\d{1,3}[.)])\W{0,4}$/;
/** A list of records shows a whole one within this many rows. */
const FIRST_WHOLE = 60;
/** No label is longer than this many words. */
const LONGEST = 4;

type Naming = (name: string, exact?: boolean) => Role | null;

/** The label that ends at a colon: where it starts and what it heads. */
function labelBefore(text: string, colon: number, roleNamed: Naming): { start: number; role: Role } | null {
  let best: { start: number; role: Role } | null = null;
  let start = colon;
  for (let words = 0; words < LONGEST && start > 0; words++) {
    while (start > 0 && text[start - 1] === " ") start--;
    while (start > 0 && !/[\s:|,;]/.test(text[start - 1])) start--;
    // Inside a row the words in front of a label belong to the value before it.
    const role = roleNamed(text.slice(start, colon).trim(), start > 0);
    if (role) best = { start, role };
  }
  return best;
}

/** The labelled values in a row, or none when it does not start with a label. */
function fieldsIn({ text, start }: TextRow, roleNamed: Naming): Field[] {
  const fields: Field[] = [];
  for (let colon = text.indexOf(":"); colon >= 0; colon = text.indexOf(":", colon + 1)) {
    const label = labelBefore(text, colon, roleNamed);
    if (!label) continue;
    const last = fields.at(-1);
    if (!last && text.slice(0, label.start).search(/[a-z\d]/) >= 0) return [];
    if (last) last.end = start + label.start;
    fields.push({ role: label.role, start: start + colon + 1, end: start + text.length });
  }
  return fields;
}

/** The records that start at a row, and how many rows they take. Null when these rows are none. */
export function recordsAt(rows: TextRow[], i: number, roleNamed: Naming): { records: FieldRecord[]; rows: number } | null {
  const opensRecord = (j: number) => STARTS_RECORD.test(rows[j].text) && rows[j + 1] !== undefined && fieldsIn(rows[j + 1], roleNamed).length > 0;
  if (!opensRecord(i) && fieldsIn(rows[i], roleNamed).length === 0) return null;
  const records: FieldRecord[] = [{ rows: [], fields: [] }];
  const goods = ({ role }: Field) => role === "part" || role === "item";
  const isWhole = ({ fields }: FieldRecord) => fields.some(goods) && fields.some(({ role }) => role === "qty");
  let j = i;
  for (; j < rows.length; j++) {
    if (j - i === FIRST_WHOLE && !records.some(isWhole)) return null;
    const row = rows[j];
    let record = records[records.length - 1];
    const starts = opensRecord(j);
    const fields = starts ? [] : fieldsIn(row, roleNamed);
    const again = fields.some(({ role }) => (role === "part" || role === "qty") && record.fields.some((field) => field.role === role));
    // After a blank row the label that opened the last record opens the next one.
    if (starts || again || (row.opens && fields.length > 0 && fields[0].role === record.fields[0]?.role)) {
      if (record.fields.length > 0) records.push((record = { rows: [], fields: [] }));
    }
    const last = record.fields.at(-1);
    if (starts || fields.length > 0) record.fields.push(...fields);
    // A value that stands below its label, or a description that ran on.
    else if (last && !row.opens) last.end = row.end;
    else break;
    record.rows.push(row);
  }
  const whole = records.filter(isWhole);
  // One record in a letter full of "Date:" and "Attn:" has to show both of its fields.
  return whole.length > 0 && whole.length * 2 > records.length ? { records: records.filter(({ fields }) => fields.some(goods)), rows: j - i } : null;
}
