import { recordsAt } from "@/lib/engine/fields";
import type { TextRow } from "@/lib/engine/rows";
import { APART, type Atom, CELL_END, TOUCHING } from "@/lib/engine/text";
import { isMeasure, printedUnit, unitOf, type Unit } from "@/lib/engine/units";
import type { Span } from "@/lib/types";

/** Finds tables, however they are drawn: tabs, pipes, commas or columns lined up with spaces. */

/**
 * "rival" is a second column of bare numbers, with nothing to say which of the two counts.
 * "held" is what a stock sheet says they have, when no column says how many they want.
 */
export type Role = "qty" | "rival" | "held" | "unit" | "part" | "item" | "price" | "note" | "skip";

export interface Cell extends Span {
  /** Atoms in the cell. */
  from: number;
  to: number;
  role: Role;
  /** What the column is called, when the table says so. */
  heading?: string;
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

const HEADINGS: Record<Exclude<Role, "rival" | "held">, string> = {
  qty: "qty,quantity,qnty,quan,order qty,qty ordered,qty req,qty reqd,qty req'd,qty needed,qty need,req qty,ord qty,qty ord,count,cant,cantidad,needed,req,reqd,how many,ordered,no. req'd,pcs,order,to order,to buy,buy,reorder,restock,need,short,shortage,cases,boxes,rolls,pieces,cartons,bags,sticks",
  unit: "uom,u/m,um,unit,units,unit of measure,unit of meas,u of m,unidad,per",
  part: "part,part #,part no,part no.,part num,part number,part numbers,p/n,pn,item #,item no,item no.,item number,catalog,catalog #,catalog no,catalog no.,catalog number,cat,cat #,cat no,cat no.,cat. no.,model,model #,model no,model number,mfr #,mfg #,mfr part,mfg part,mfr part #,mfg part #,mfr part no,mfg part no,mfr p/n,mfg p/n,sku,sku #,stock #,stock no,item code,vendor part,vendor part #,numero de parte,no. de parte,parte",
  item: "description,desc,item,items,item description,product,product description,material,materials,material description,details,descripcion,articulo,size,color,type,mfr,mfg,manufacturer,brand,make,marca,spec,name,merv",
  price: "price,unit price,unit cost,cost,target,target price,your price,price ea,price each,price/ea,net price,net,each,ea price,precio,$ ea,$/ea,bid price,budget",
  note: "note,notes,remarks,comment,comments,location,where used,area,tag,tags,equipment,unit tag,use,for,ahu,rtu,room,floor,zone",
  skip: "ext,ext.,ext price,extended,extended price,extension,total,total price,amount,line total,importe,line,ln,line #,line no,line no.,#,no,no.,pos,seq,lead time,avail,availability,stock,on hand,date,need by,required,req'd by,date req,date needed,status,weight,upc,lead,page,cost code,section,spec section,csi,division,bin,min,max,par,oh,qoh,used,last order,last price",
};
/** Longer headings, by the word that gives them away: "Qty to order", "Budget (each)", "Mfr. catalog no". */
const TELLTALE: [RegExp, Role][] = [
  [/^(?:qty|quantity|count) (?:o\/?h|on ?hand|in stock|have)$|^(?:o\/?h|on ?hand) (?:qty|quantity|count)$/, "skip"],
  // "Qty per box" says how many are in one.
  [/\b(?:qty|quantity|count) ?(?:per|\/) ?(?:box|bx|case|cs|carton|ctn|pack|pk|pkg|bag|bg|roll|reel|bundle|skid|pallet)\b|\b(?:pack|pk|box|case) (?:qty|quantity)\b/, "skip"],
  // "12 per floor" beside "3 floors".
  [/^(?:no\. of |# of |number of )?(?:floors|houses|buildings|bldgs|apartments|apts|homes|lots|rooms|systems)$/, "rival"],
  [/\b(?:on hand|in stock|avail\w{0,6}|section|ext(?:ended)?|total|date|last|on order|back ?order\w{0,3})\b/, "skip"],
  [/\b(?:stock|shelf|current) (?:qty|quantity|count|level)\b|\b(?:qty|quantity|count) (?:in|on) (?:the )?(?:stock|shelf|truck|van)\b/, "skip"],
  [/\b(?:qty|quantity|quan|cant|cantidad)\b/, "qty"],
  [/\b(?:part|catalog|cat|model|mfr|mfg|sku|item|stock)\b.{0,2}(?:#|\bno\b|\bnum(?:ber)?\b|\bcode\b)/, "part"],
  [/\bdesc\w{0,8}\b/, "item"],
  [/\b(?:price|cost|budget|precio)\b/, "price"],
];
const ROLE_OF = new Map(Object.entries(HEADINGS).flatMap(([role, names]) => names.split(",").map((name) => [name, role as Role] as const)));

/** "QO120 qty 2" is an order and no heading. */
const COUNTS_ONE = /\d.*\b(?:qty|quantity|quan|cant|cantidad)\W{0,3}\d{1,5}$/;

/** What a heading stands over. `exact` leaves out the longer ones that only hold a telling word. */
const roleNamed = (text: string, exact = false): Role | null => {
  const name = text.replace(/["*_:()]/g, " ").replace(/ {2,}/g, " ").trim();
  const known = ROLE_OF.get(name) ?? ROLE_OF.get(name.replace(/\.$/, ""));
  if (known || exact || name.length > 30 || name.split(" ").length > 4 || COUNTS_ONE.test(name)) return known ?? null;
  return TELLTALE.find(([words]) => words.test(name))?.[1] ?? null;
};

/** What is left of an order, and how many they still want: "Ordered", "Received" and "Balance". */
const BALANCE = /^(?:(?:qty|quantity) )?(?:bal(?:ance)?(?: due)?|remaining|outstanding|to (?:order|buy|send)|still (?:need(?:ed)?|due|owed)|owed)(?: (?:qty|quantity))?$|^(?:qty|quantity) due$/;
/** The same, beside a column of what came. Alone, "Due" is a day. */
const LEFT_OVER = /^(?:(?:qty|quantity) )?(?:due|open|short(?:age)?|back ?order(?:ed)?|b\/?o)(?: (?:qty|quantity))?$/;
const CAME = /^(?:(?:qty|quantity) )?(?:rec(?:ei)?ve?d|rec'?d|rcvd|recvd|shipped|ship'?d|delivered|on ?hand|o\/?h|have|in stock)(?: (?:qty|quantity|to date))?$/;

/** What a stock sheet says of a part, and none of it is how many they want. */
const ON_SHELF = /^(?:(?:qty|quantity|count) )?(?:on hand|in stock|on (?:the )?(?:shelf|truck|van)|o\/?h|qoh|stock|shelf|current|avail\w{0,6}|min(?:imum)?|max(?:imum)?|par)(?: (?:qty|quantity|count|level|stock))?$/;
/** "Qty on hand", "stock qty": two headings by their words, and one by what they say. */
const HELD = /\b(?:on hand|in stock|avail\w{0,6}|stock|on order|back ?order\w{0,3}|shipped|total|last|used|min|max|par|per)\b/;
const MONEY = /^\$? ?[\d,]{1,9}\.\d{2,4}$/;
/** A row of its own under a table: "Also 2 rolls of 33 tape", "We need these by Friday". */
const NEXT_THING =
  /^\W{0,3}(?:(?:also|plus|add|need|needs|want|please|pls|thanks|thank|thx|we|we'?ll|i|i'?ll|you|can|could|send|call|ship|deliver|let me|if)\b|and (?:an?|\d|the|some|also|one|two|three|four)\b)/;
const OWN_COUNT = /^\W{0,3}\d{1,4} ?([a-z]{2,8})\b/;

/** Rows looked at to tell how many columns there are. */
const LOOKED_AT = 8;
/** No table people send has more columns than this. */
const MOST_COLUMNS = 16;
/** More atoms than this in a row are a sentence. */
const LONGEST_HEADER = 20;
/** What stands in a column that holds no words. */
const FIGURES: Partial<Record<Role, RegExp>> = {
  qty: /^\(?\d{1,3}(?:,?\d{3})?\)?(?:[a-z]{2,4})?$/,
  rival: /^\d{1,6}$/,
  unit: /^[a-z]{1,8}\.?$/,
  price: /^\$?\d{1,3}(?:,?\d{3}){0,2}(?:\.\d{1,4})?$/,
  skip: /^[$#]?\d[\d,./-]{0,11}\.?\)?$/,
};

/** "24", "(24)", "24 bx", "24ctn", "1,200 ea". */
function isCounted(words: string): boolean {
  const [, unit] = /^\(?(?:\d{1,5}|\d{1,3},\d{3})\)?(?: ?([a-z]{1,8}))?\.?$/.exec(words) ?? [null, null];
  return unit !== null && (unit === undefined || printedUnit(unit) !== null);
}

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

/** From one line number in tens to the next, when some rows between them went elsewhere. */
const MOST_LEFT_OUT = 100;

/** 1, 2, 3 or 010, 020, 030, with rows left out or not. 670 over 5460 are two item numbers. */
function areLineNumbers(numbers: number[]): boolean {
  const [first] = numbers;
  if (numbers.length < 2 || !numbers.every((number, i) => i === 0 || number > numbers[i - 1])) return false;
  return numbers.every((number, i) => number === first * (i + 1)) ? [1, 10, 100].includes(first) : numbers.every((number, i) => number > 0 && number % 10 === 0 && number - (numbers[i - 1] ?? 0) <= MOST_LEFT_OUT);
}

/** A heading, in characters from the edge of the page. */
interface Column extends Span {
  role: Role;
  heading?: string;
}

/** Characters between a cell and a column, or 0 where one stands over the other. */
const gapTo = (cell: Span, column: Span, origin: number) => Math.max(column.start - (cell.end - origin), cell.start - origin - column.end, 0);

/** Whether a row was set under its headings, edge under edge. Then the place of a cell tells more than its number. */
function isLinedUp(cells: Span[], columns: Span[], row: TextRow): boolean {
  const origin = row.start - row.indent;
  const flush = cells.filter((cell) => columns.some(({ start, end }) => cell.start - origin === start || cell.end - origin === end));
  return flush.length > 1 && flush.length * 3 >= cells.length * 2;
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
      const headed = this.headed(rows, i, mark, cells) ?? this.headedTightly(rows, i, mark) ?? this.ranTogether(rows, i, mark, cells);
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
    for (let role = roleNamed(rows[i].text); role && roles.length < MOST_COLUMNS; role = rows[i + roles.length] ? roleNamed(rows[i + roles.length].text) : null) roles.push(role);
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
    const roles = this.owed(cells, cells.map((cell) => roleNamed(this.words(cell))));
    const known = roles.filter((role) => role !== null);
    const useful = new Set(known);
    const names = useful.has("part") || useful.has("item");
    if (!names || known.length < 2 || known.length * 3 < cells.filter((cell) => this.words(cell)).length * 2) return null;
    if (useful.has("qty")) return roles;
    const held = roles.map((role, c) => (role === "skip" && ON_SHELF.test(this.words(cells[c])) ? "held" : role));
    return held.includes("held") ? held : null;
  }

  /** Of "Ordered", "Received" and "Balance" the last is what they want. */
  private owed(cells: Span[], roles: (Role | null)[]): (Role | null)[] {
    const names = cells.map(this.words);
    const came = names.some((name) => CAME.test(name));
    const at = names.findIndex((name) => BALANCE.test(name) || (came && LEFT_OVER.test(name)));
    if (at < 0) return roles;
    return roles.map((role, c) => (c === at ? "qty" : CAME.test(names[c]) ? "skip" : role !== "qty" ? role : came ? "skip" : "rival"));
  }

  private headed(rows: TextRow[], i: number, mark: Mark | null, cells: Span[]) {
    const apart = cells.flatMap((cell) => this.headingsIn(cell) ?? [cell]);
    const header = apart.length > cells.length && this.standsOver(rows, i, mark, cells) ? apart : cells;
    const roles = this.roles(header);
    return roles ? this.body(rows, i, mark, header, roles) : null;
  }

  /** "QTY UM", "LN QTY", "QTY UNIT PRICE": the headings in one cell, when one space is all that parts them. */
  private headingsIn(cell: Span): Span[] | null {
    const words = this.words(cell);
    if (roleNamed(words, true) || (HELD.test(words) && /\b(?:qty|quantity|quan|count)\b/.test(words))) return null;
    const found: Span[] = [];
    const roles = new Set<Role>();
    const { from, to } = this.cell(cell, "skip");
    for (let at = from; at < to; ) {
      let next = Math.min(to, at + 4);
      const named = () => roleNamed(this.text.slice(this.atoms[at].start, this.atoms[next - 1].end), true);
      while (next > at && !named()) next--;
      if (next === at) return null;
      roles.add(named()!);
      found.push({ start: this.atoms[at].start, end: this.atoms[next - 1].end });
      at = next;
    }
    return roles.size > 1 ? found : null;
  }

  /** Whether the rows below a header have more columns than it has cells. */
  private standsOver(rows: TextRow[], i: number, mark: Mark | null, header: Span[]): boolean {
    const origin = rows[i].start - rows[i].indent;
    const below = rows.slice(i + 1, i + 1 + LOOKED_AT).map((row) => ({ row, cells: this.split(row, mark) })).filter(({ cells }) => cells.length > 1);
    const wider = below.filter(({ row, cells }) => {
      if (cells.length > header.length || mark) return cells.length > header.length;
      const from = row.start - row.indent;
      return header.some((head) => cells.filter((cell) => cell.start - from < head.end - origin && cell.end - from > head.start - origin).length > 1);
    });
    return wider.length * 2 > below.length;
  }

  /** Every column of the table came out one space apart: "LN QTY UM DESCRIPTION" over "1 24 BX 9V BATTERY". */
  private ranTogether(rows: TextRow[], i: number, mark: Mark | null, cells: Span[]): { table: Table; rows: number } | null {
    if (mark !== null || rows[i].to - rows[i].from > LONGEST_HEADER) return null;
    const header = cells.flatMap((cell) => this.headingsIn(cell) ?? [cell]);
    const roles = header.map((cell) => roleNamed(this.words(cell), true));
    const known = roles.filter((role) => role !== null);
    const says = (words: RegExp) => header.some((cell) => words.test(this.words(cell)));
    // "Items needed" over a plain list heads no columns.
    if (known.length < roles.length || !this.roles(header) || (known.length < 3 && !says(/^(?:qty|quantity|quan|cant|cantidad)\b/))) return null;
    const taken: TableRow[] = [];
    let passed: TableRow[] = [];
    let next = i + 1;
    for (let j = next; j < rows.length && passed.length < 3; j++) {
      const row = rows[j];
      const own = this.inOrder(row, known);
      if (own) {
        this.priced(own);
        taken.push(...passed, { row, cells: own });
        [passed, next] = [[], j + 1];
      } else if (/\b(?:need|needs|want|also|send|add|plus|please|thanks|thank|we|i|you|can)\b/.test(row.text)) break;
      // A description that ran over, or "SECOND FLOOR" between the rows.
      else if (/[a-z]/.test(row.text)) passed.push({ row, cells: [this.cell({ start: row.start, end: row.end }, "item")] });
    }
    return taken.length > 0 ? { table: { header: rows[i], rows: taken }, rows: next - i } : null;
  }

  /** The cells of a row by the order of the headings: figures and units from either end, and the goods in the middle. */
  private inOrder(row: TextRow, roles: Role[]): Cell[] | null {
    const isName = (role: Role) => role === "part" || role === "item" || role === "note";
    const [first, last] = [roles.findIndex(isName), roles.findLastIndex(isName)];
    if (first < 0 || roles.slice(first, last).some((role) => !isName(role))) return null;
    const words: Span[] = [];
    for (let at = row.from; at < row.to; at++) {
      const { start, end, gap } = this.atoms[at];
      if (gap === TOUCHING && words.length > 0 && at > row.from) words[words.length - 1].end = end;
      else words.push({ start, end });
    }
    const cells: Cell[] = [];
    const take = (role: Role, word: Span | undefined): boolean => {
      const fits = word !== undefined && FIGURES[role]!.test(this.words(word)) && (role !== "unit" || printedUnit(this.words(word)) !== null);
      if (fits) cells.push(this.cell(word, role));
      return fits;
    };
    let [from, to] = [0, words.length];
    for (const role of roles.slice(0, first)) {
      if (take(role, words[from])) from++;
      else if (role === "qty") return null;
    }
    for (const role of roles.slice(last + 1).reverse()) {
      if (take(role, words[to - 1])) to--;
      else if (role === "qty") return null;
    }
    if (from >= to || !cells.some(({ role }) => role === "qty")) return null;
    cells.push(this.cell({ start: words[from].start, end: words[to - 1].end }, "item"));
    return cells.sort((a, b) => a.start - b.start);
  }

  /** "QTY PART DESCRIPTION" with single spaces, over columns that are lined up. */
  private headedTightly(rows: TextRow[], i: number, mark: Mark | null) {
    if (mark !== null || rows[i].to - rows[i].from > LONGEST_HEADER) return null;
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
    const columns = header.map((cell, c) => ({ start: cell.start - origin, end: cell.end - origin, role: named[c] ?? ("item" as Role), heading: this.words(cell) }));
    const taken: TableRow[] = [];
    let j = i + 1;
    for (; j < rows.length; j++) {
      const row = rows[j];
      // Rules drawn under the header.
      if (/^[-=_+|\s:]{3,}$/.test(row.text)) continue;
      const cells = this.split(row, mark);
      if (this.roles(cells)) {
        // On the next page the columns may stand elsewhere.
        if (mark === null && taken.length > 0) break;
        continue;
      }
      // A sentence under the table ends it.
      if (cells.length < 2 && (row.opens || cells.length === 0 || (mark !== null && mark !== "\t") || this.isNextThing(row))) break;
      taken.push({ row, cells: mark !== null ? this.byOrder(cells, columns) : this.inColumns(cells, columns, row) });
    }
    if (taken.length === 0) return null;
    this.demote(taken);
    for (const { cells } of taken) this.priced(cells);
    const counted = header.find((_, c) => named[c] === "qty");
    return { table: { header: rows[i], rows: taken, unit: counted ? unitOf(this.words(counted).toLowerCase()) : null }, rows: j - i };
  }

  /** "Also 2 rolls of 33 tape" and "2 boxes of wire nuts" are no more words about the row above. */
  private isNextThing({ text }: TextRow): boolean {
    const unit = unitOf(OWN_COUNT.exec(text)?.[1] ?? "");
    return NEXT_THING.test(text) || (unit !== null && !isMeasure(unit));
  }

  private cell(span: Span, role: Role, heading?: string): Cell {
    let from = this.atomAt(span.start);
    let to = this.atomAt(span.end);
    // The quotes a spreadsheet puts around a cell are not inch marks.
    if (from < to && this.atoms[from].text === '"' && this.atoms[from].start === span.start + (this.text.slice(span.start, span.end).search(/\S/) || 0)) {
      from++;
      if (from < to && this.atoms[to - 1].text === CELL_END) to--;
    }
    return { ...span, from, to, role, ...(heading && { heading }) };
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

  /** The cells of a row lined up with spaces: by their order when there is one for every heading, unless the page itself says otherwise. */
  private inColumns(cells: Span[], columns: Column[], row: TextRow): Cell[] {
    const placed = this.byPlace(cells, columns, row);
    if (cells.length !== columns.length) return placed;
    const ordered = this.byOrder(cells, columns);
    const counts = (some: Cell[]) => some.some((cell) => cell.role === "qty" && isCounted(this.words(cell)));
    // "1  QO120 Square D  In stock  12 EA": a line number without a heading moves every cell on by one.
    return counts(placed) && (!counts(ordered) || isLinedUp(cells, columns, row)) ? placed : ordered;
  }

  private byOrder(cells: Span[], columns: { role: Role; heading?: string }[]): Cell[] {
    return cells.map((cell, c) => this.cell(cell, columns[c]?.role ?? "note", columns[c]?.heading)).filter((cell) => cell.to > cell.from);
  }

  /** Puts a cell under the heading it stands below, or the nearest one. */
  private byPlace(cells: Span[], columns: Column[], row: TextRow): Cell[] {
    const origin = row.start - row.indent;
    return cells.map((cell) => {
      const apart = (column: Span) => gapTo(cell, column, origin) + Math.abs(column.start - (cell.start - origin)) / 100;
      // "24  9V BATTERY" under "QTY UM  DESCRIPTION" leaves out the unit, and the battery is neither unit nor count.
      const holding = columns.filter(({ role }) => (role === "unit" ? this.isUnit(cell) : role !== "qty" || !this.isGoods(cell)));
      const column = (holding.length > 0 ? holding : columns).reduce((a, b) => (apart(b) < apart(a) ? b : a));
      return this.cell(cell, column.role, column.heading);
    });
  }

  /** "EA", "BX/100" or "per C", and the money that stands under UNIT as often. */
  private isUnit(cell: Span): boolean {
    const words = this.words(cell);
    return MONEY.test(words) || (words.length < 14 && words.split(/[ ./]{1,3}/).some((word) => printedUnit(word) !== null));
  }

  /** "QO120" and "wire nut red box" are never a count, however close they stand to its heading. */
  private isGoods(cell: Span): boolean {
    const words = this.words(cell);
    return !isCounted(words) && (/^[a-z]{1,6}-?\d/.test(words) || (/^[^\d(]/.test(words) && words.split(" ").length > 2));
  }

  /** UNIT stands over EA or over 412.00, and only the second is a price. */
  private priced(cells: Cell[]) {
    if (cells.some((cell) => cell.role === "price")) return;
    const money = cells.find((cell) => cell.role === "unit" && MONEY.test(this.words(cell)));
    if (money) money.role = "price";
  }

  /** A column headed ITEM that only counts the rows is a line number. */
  private demote(rows: TableRow[]) {
    // Without the rows a description ran over onto.
    const counted = rows.filter(({ cells }) => cells.some((cell, c) => c > 0 && cell.role === "qty"));
    if (areLineNumbers(counted.map(({ cells }) => this.numberIn(cells[0])))) for (const { cells } of counted) cells[0].role = "skip";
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
    const share = (c: number, pattern: { test: (words: string) => boolean }) => split.filter((cells) => pattern.test(this.words(cells[c]))).length / split.length;
    const columns = split[0].map((_, c): { role: Role } => {
      const isCounting = split.length > 2 && split.every((cells, r) => this.numberIn(cells[c]) === r + 1);
      const role: Role =
        isCounting && c === 0 ? "skip"
        : share(c, /^\$ ?[\d,.]{1,12}$|^\d{1,6}\.\d{2}$/) > 0.7 ? "price"
        : share(c, { test: isCounted }) > 0.7 ? "qty"
        : share(c, { test: (words) => printedUnit(words) !== null }) > 0.7 ? "unit"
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
