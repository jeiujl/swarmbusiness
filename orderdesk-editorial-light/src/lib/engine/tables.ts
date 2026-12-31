import { recordsAt } from "@/lib/engine/fields";
import type { TextRow } from "@/lib/engine/rows";
import { APART, type Atom, CELL_END } from "@/lib/engine/text";
import { unitOf, type Unit } from "@/lib/engine/units";
import type { Span } from "@/lib/types";

/** Finds tables, however they are drawn: tabs, pipes, commas or columns lined up with spaces. */

/** "rival" is a second column of bare numbers, with nothing to say which of the two counts. */
export type Role = "qty" | "rival" | "unit" | "part" | "item" | "price" | "note" | "skip";

export interface Cell extends Span {
  /** Atoms in the cell. */
  from: number;
  to: number;
  role: Role;
}

export interface TableRow {
  row: TextRow;
  cells: Cell[];
}

export interface Table {
  header: TextRow | null;
  rows: TableRow[];
  /** What the counts are in when their heading says so: "Cases" over 3. */
  unit?: Unit | null;
}

export type Block = { table: Table } | { rows: TextRow[] };

const HEADINGS: Record<Exclude<Role, "rival">, string> = {
  qty: "qty,quantity,qnty,quan,order qty,qty ordered,qty req,qty reqd,qty req'd,qty needed,qty need,req qty,ord qty,qty ord,count,cant,cantidad,needed,req,reqd,how many,ordered,no. req'd,pcs,order,to order,buy,reorder,cases,boxes,rolls,pieces,cartons,bags,sticks",
  unit: "uom,u/m,um,unit,units,unit of measure,unit of meas,u of m,unidad",
  part: "part,part #,part no,part no.,part num,part number,part numbers,p/n,pn,item #,item no,item no.,item number,catalog,catalog #,catalog no,catalog no.,catalog number,cat,cat #,cat no,cat no.,cat. no.,model,model #,model no,model number,mfr #,mfg #,mfr part,mfg part,mfr part #,mfg part #,mfr part no,mfg part no,mfr p/n,mfg p/n,sku,sku #,stock #,stock no,item code,vendor part,vendor part #,numero de parte,no. de parte,parte",
  item: "description,desc,item,items,item description,product,product description,material,materials,material description,details,descripcion,articulo,size,color,type,mfr,mfg,manufacturer,brand,make,marca,spec,name,merv",
  price: "price,unit price,unit cost,cost,target,target price,your price,price ea,price each,price/ea,net price,net,each,ea price,precio,$ ea,$/ea,bid price,budget",
  note: "note,notes,remarks,comment,comments,location,where used,area,tag,tags,equipment,unit tag,use,for,ahu,rtu,room,floor,zone",
  skip: "ext,ext.,ext price,extended,extended price,extension,total,total price,amount,line total,importe,line,ln,line #,line no,line no.,#,no,no.,pos,seq,lead time,avail,availability,stock,on hand,date,need by,required,req'd by,date req,date needed,status,weight,upc,lead,page,cost code,section,spec section,csi,division,bin,min,max,par,oh,qoh,used,last order,last price",
};
/** Longer headings, by the word that gives them away: "Qty to order", "Budget (each)", "Mfr. catalog no". */
const TELLTALE: [RegExp, Role][] = [
  [/\b(?:on hand|in stock|avail\w{0,6}|section|ext(?:ended)?|total|date|last|on order|back ?order\w{0,3})\b/, "skip"],
  [/\b(?:qty|quantity|quan|cant|cantidad)\b/, "qty"],
  [/\b(?:part|catalog|cat|model|mfr|mfg|sku|item|stock)\b.{0,2}(?:#|\bno\b|\bnum(?:ber)?\b|\bcode\b)/, "part"],
  [/\bdesc\w{0,8}\b/, "item"],
  [/\b(?:price|cost|budget|precio)\b/, "price"],
];
const ROLE_OF = new Map(Object.entries(HEADINGS).flatMap(([role, names]) => names.split(",").map((name) => [name, role as Role] as const)));

/** What a heading stands over. `exact` leaves out the longer ones that only hold a telling word. */
const roleNamed = (text: string, exact = false): Role | null => {
  const name = text.replace(/["*_:()]/g, " ").replace(/ {2,}/g, " ").trim();
  const known = ROLE_OF.get(name) ?? ROLE_OF.get(name.replace(/\.$/, ""));
  if (known || exact || name.length > 30 || name.split(" ").length > 4) return known ?? null;
  return TELLTALE.find(([words]) => words.test(name))?.[1] ?? null;
};

type Mark = "\t" | "|" | "," | ";";

/** Cells between marks. Commas inside quotes do not count. */
function between(text: string, { start, end }: Span, mark: Mark): Span[] {
  const cells: Span[] = [];
  let from = start;
  let quoted = false;
  for (let i = start; i < end; i++) {
    const ch = text[i];
    // A quote inside a cell is written twice.
    if (ch === '"' && quoted && text[i + 1] === '"') i++;
    else if (ch === '"' && mark !== "|" && (quoted || i === from)) quoted = !quoted;
    else if (ch === CELL_END) quoted = false;
    else if (ch === mark && !quoted) {
      cells.push({ start: from, end: i });
      from = i + 1;
    }
  }
  cells.push({ start: from, end });
  // "| 12 | QO120 |" has nothing before its first pipe or after its last.
  const blank = (cell: Span | undefined) => cell !== undefined && text.slice(cell.start, cell.end).trim() === "";
  if (mark === "|" && cells.length > 2) {
    if (blank(cells[0])) cells.shift();
    if (blank(cells.at(-1))) cells.pop();
  }
  return cells;
}

/** Runs of atoms with wide gaps between them. */
function lined(atoms: Atom[], row: TextRow): Span[] {
  const cells: Span[] = [];
  for (let at = row.from; at < row.to; at++) {
    const last = cells.at(-1);
    if (last && atoms[at].gap < APART) last.end = atoms[at].end;
    else cells.push({ start: atoms[at].start, end: atoms[at].end });
  }
  return cells;
}

/** 1, 2, 3 or 010, 020, 030, with rows left out or not. */
function areLineNumbers(numbers: number[]): boolean {
  const [first] = numbers;
  if (numbers.length < 2 || !numbers.every((number, i) => i === 0 || number > numbers[i - 1])) return false;
  return numbers.every((number, i) => number === first * (i + 1)) ? [1, 10, 100].includes(first) : numbers.every((number) => number > 0 && number % 10 === 0);
}

export class TableFinder {
  constructor(
    private readonly text: string,
    private readonly atoms: Atom[],
  ) {}

  /** Splits rows into tables and everything else, in order. */
  blocks(rows: TextRow[]): Block[] {
    const blocks: Block[] = [];
    let loose: TextRow[] = [];
    for (let i = 0; i < rows.length; ) {
      const found = this.tableAt(rows, i);
      if (!found) {
        loose.push(rows[i++]);
        continue;
      }
      if (loose.length > 0) blocks.push({ rows: loose });
      loose = [];
      blocks.push({ table: found.table });
      i += found.rows;
    }
    if (loose.length > 0) blocks.push({ rows: loose });
    return blocks;
  }

  private split(row: TextRow, mark: Mark | null): Span[] {
    return mark ? between(this.text, row, mark) : lined(this.atoms, row);
  }

  /** What a cell says, without the quotes a spreadsheet puts around it. */
  private words = (cell: Span) => this.text.slice(cell.start, cell.end).trim().replace(/^"(.*)\u201d$/, "$1").trim();

  private tableAt(rows: TextRow[], i: number): { table: Table; rows: number } | null {
    const found = this.labelled(rows, i) ?? this.stacked(rows, i);
    if (found) return found;
    for (const mark of ["\t", "|", ",", ";", null] as const) {
      if (mark && !rows[i].text.includes(mark)) continue;
      const cells = this.split(rows[i], mark);
      if (cells.length < 2 && !(mark === null && rows[i].to - rows[i].from > 1)) continue;
      const headed = this.headed(rows, i, mark, cells) ?? this.headedTightly(rows, i, mark);
      if (headed) return headed;
      const bare = this.unheaded(rows, i, mark, cells.length);
      if (bare) return bare;
    }
    return null;
  }

  /** One item to a block, one field to a row: "Part no: LPJ-60SP", "Quantity: 12 EA". */
  private labelled(rows: TextRow[], i: number): { table: Table; rows: number } | null {
    const found = recordsAt(rows, i, roleNamed);
    if (!found) return null;
    const taken = found.records.map(({ rows: own, fields }): TableRow => {
      const cells = fields.map(({ role, ...span }) => this.cell(span, role)).filter((cell) => cell.to > cell.from);
      this.priced(cells);
      return { row: { ...own[0], opens: true, end: own[own.length - 1].end, to: own[own.length - 1].to }, cells };
    });
    return { table: { header: rows[i], rows: taken }, rows: found.rows };
  }

  /** A table that lost its columns on the way: "Qty", "Part", "Description" and then every cell on a row of its own. */
  private stacked(rows: TextRow[], i: number): { table: Table; rows: number } | null {
    const roles: Role[] = [];
    for (let role = roleNamed(rows[i].text); role; role = rows[i + roles.length] ? roleNamed(rows[i + roles.length].text) : null) roles.push(role);
    const width = roles.length;
    const count = roles.indexOf("qty");
    if (width < 2 || count < 0 || !roles.some((role) => role === "part" || role === "item")) return null;
    const taken: TableRow[] = [];
    for (let j = i + width; j + width <= rows.length && /^\(?\d{1,5}\)?(?: ?[a-z]{2,6}\.?)?$/.test(rows[j + count].text); j += width) {
      const cells = roles.map((role, c) => this.cell(rows[j + c], role));
      taken.push({ row: { ...rows[j], end: rows[j + width - 1].end, to: rows[j + width - 1].to }, cells });
    }
    if (taken.length === 0) return null;
    for (const { cells } of taken) this.priced(cells);
    return { table: { header: rows[i], rows: taken }, rows: width * (taken.length + 1) };
  }

  /** The roles of a header row, or null when it is none. */
  private roles(cells: Span[]): (Role | null)[] | null {
    const roles = cells.map((cell) => roleNamed(this.words(cell)));
    const known = roles.filter((role) => role !== null);
    const useful = new Set(known);
    const names = useful.has("part") || useful.has("item");
    return known.length >= 2 && known.length * 3 >= cells.filter((cell) => this.words(cell)).length * 2 && names && useful.has("qty") ? roles : null;
  }

  private headed(rows: TextRow[], i: number, mark: Mark | null, cells: Span[]) {
    const roles = this.roles(cells);
    return roles ? this.body(rows, i, mark, cells, roles) : null;
  }

  /** "QTY PART DESCRIPTION" with single spaces, over columns that are lined up. */
  private headedTightly(rows: TextRow[], i: number, mark: Mark | null) {
    if (mark !== null || rows[i].to - rows[i].from > 9) return null;
    const cells: Span[] = [];
    for (let at = rows[i].from; at < rows[i].to; ) {
      let next = at + 1;
      for (let to = Math.min(rows[i].to, at + 3); to > at; to--) {
        if (roleNamed(this.text.slice(this.atoms[at].start, this.atoms[to - 1].end))) {
          next = to;
          break;
        }
      }
      cells.push({ start: this.atoms[at].start, end: this.atoms[next - 1].end });
      at = next;
    }
    const roles = this.roles(cells);
    const found = roles?.every((role) => role !== null) ? this.body(rows, i, null, cells, roles) : null;
    // "Items needed" over a plain list heads no columns.
    const inColumns = found?.table.rows.filter((row) => row.cells.length > 1) ?? [];
    return found && inColumns.length * 2 >= found.table.rows.length ? found : null;
  }

  private body(rows: TextRow[], i: number, mark: Mark | null, header: Span[], named: (Role | null)[]): { table: Table; rows: number } | null {
    const origin = rows[i].start - rows[i].indent;
    const columns = header.map((cell, c) => ({ start: cell.start - origin, end: cell.end - origin, role: named[c] ?? ("item" as Role) }));
    const taken: TableRow[] = [];
    let j = i + 1;
    for (; j < rows.length; j++) {
      const row = rows[j];
      // Rules drawn under the header.
      if (/^[-=_+|\s:]{3,}$/.test(row.text)) continue;
      if (this.roles(this.split(row, mark))) continue;
      const cells = this.split(row, mark);
      // A sentence under the table ends it.
      if (cells.length < 2 && (row.opens || cells.length === 0 || (mark !== null && mark !== "\t"))) break;
      taken.push({ row, cells: mark || cells.length === columns.length ? this.byOrder(cells, columns) : this.byPlace(cells, columns, row) });
    }
    if (taken.length === 0) return null;
    this.demote(taken);
    for (const { cells } of taken) this.priced(cells);
    const counted = header.find((_, c) => named[c] === "qty");
    return { table: { header: rows[i], rows: taken, unit: counted ? unitOf(this.words(counted).toLowerCase()) : null }, rows: j - i };
  }

  private cell(span: Span, role: Role): Cell {
    let from = this.atomAt(span.start);
    let to = this.atomAt(span.end);
    // The quotes a spreadsheet puts around a cell are not inch marks.
    if (from < to && this.atoms[from].text === '"' && this.atoms[from].start === span.start + (this.text.slice(span.start, span.end).search(/\S/) || 0)) {
      from++;
      if (from < to && this.atoms[to - 1].text === CELL_END) to--;
    }
    return { ...span, from, to, role };
  }

  /** Index of the first atom that starts at or after a position. */
  private atomAt(position: number): number {
    let low = 0;
    let high = this.atoms.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.atoms[middle].start < position) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  private byOrder(cells: Span[], columns: { role: Role }[]): Cell[] {
    return cells.map((cell, c) => this.cell(cell, columns[c]?.role ?? "note")).filter((cell) => cell.to > cell.from);
  }

  /** Puts a cell under the heading it stands below, or the nearest one. */
  private byPlace(cells: Span[], columns: { start: number; end: number; role: Role }[], row: TextRow): Cell[] {
    const origin = row.start - row.indent;
    return cells.map((cell) => {
      const [start, end] = [cell.start - origin, cell.end - origin];
      const apart = (c: { start: number; end: number }) => Math.max(c.start - end, start - c.end, 0) + Math.abs(c.start - start) / 100;
      const column = columns.reduce((a, b) => (apart(b) < apart(a) ? b : a));
      return this.cell(cell, column.role);
    });
  }

  /** UNIT stands over EA or over 412.00, and only the second is a price. */
  private priced(cells: Cell[]) {
    if (cells.some((cell) => cell.role === "price")) return;
    const money = cells.find((cell) => cell.role === "unit" && /^\$? ?[\d,]{1,9}\.\d{2,4}$/.test(this.words(cell)));
    if (money) money.role = "price";
  }

  /** A column headed ITEM that only counts the rows is a line number. */
  private demote(rows: TableRow[]) {
    const numbers = rows.map(({ cells }) => (cells[0] ? this.numberIn(cells[0]) : NaN));
    if (!areLineNumbers(numbers) || rows.every(({ cells }) => cells.filter((cell) => cell.role === "qty").length === 0)) return;
    if (rows.every(({ cells }) => cells.some((cell, c) => c > 0 && cell.role === "qty"))) for (const { cells } of rows) cells[0].role = "skip";
  }

  /** "3." and "3)" are line numbers, too. */
  private numberIn = (cell: Span) => Number(this.words(cell).replace(/[.)]$/, ""));

  /** Rows of three or more cells with one column of plain numbers, and no header to say so. */
  private unheaded(rows: TextRow[], i: number, mark: Mark | null, width: number): { table: Table; rows: number } | null {
    if (mark === null || width < (mark === "," ? 3 : 2)) return null;
    let j = i;
    const split: Span[][] = [];
    while (j < rows.length && rows[j].text.includes(mark)) {
      const cells = this.split(rows[j], mark);
      if (cells.length !== width) break;
      split.push(cells);
      j++;
    }
    if (split.length < (mark === "," ? 3 : 2)) return null;
    const share = (c: number, pattern: RegExp) => split.filter((cells) => pattern.test(this.words(cells[c]))).length / split.length;
    const columns = split[0].map((_, c): { role: Role } => {
      const isCounting = split.length > 2 && split.every((cells, r) => this.numberIn(cells[c]) === r + 1);
      const role: Role =
        isCounting && c === 0 ? "skip"
        : share(c, /^\$ ?[\d,.]{1,12}$|^\d{1,6}\.\d{2}$/) > 0.7 ? "price"
        : share(c, /^\(?\d{1,5}\)?(?: ?(?:ea|each|pcs?|ft|rolls?|rl|bx|box(?:es)?|cs|cases?|sticks?))?$/) > 0.7 ? "qty"
        : share(c, /^(?:ea|each|pcs?|ft|rolls?|rl|bx|box|cs|case|pk|cyl)$/) > 0.7 ? "unit"
        : "item";
      return { role };
    });
    let counts = columns.filter((column) => column.role === "qty");
    if (counts.length === 0) return null;
    // "10 | QO120 | 4 | EA": a purchase order numbers its lines by tens.
    if (counts.length > 1 && counts[0] === columns[0] && areLineNumbers(split.map((cells) => this.numberIn(cells[0])))) {
      columns[0].role = "skip";
      counts = counts.slice(1);
    }
    const beside = counts.find((column) => [-1, 1].some((step) => columns[columns.indexOf(column) + step]?.role === "unit"));
    for (const extra of counts) if (extra !== (beside ?? counts[0])) extra.role = beside ? "skip" : "rival";
    const prices = columns.filter((column) => column.role === "price");
    for (const extra of prices.slice(1)) extra.role = "skip";
    return { table: { header: null, rows: split.map((cells, r) => ({ row: rows[i + r], cells: this.byOrder(cells, columns) })) }, rows: split.length };
  }
}
