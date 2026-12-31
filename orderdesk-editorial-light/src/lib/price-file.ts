import { CATEGORIES, CATEGORY_BY_ID } from "@/data/categories";
import { BRANCHES } from "@/data/company";
import { indexBook, type BookIndex } from "@/lib/book";
import { parseCsvRows, sniffDelimiter, toCsv, type Cell, type Column, type CsvRow } from "@/lib/csv";
import { count, percentWhole } from "@/lib/format";
import { dayIn, headingWords, readHeading, replaces } from "@/lib/price-heading";
import type { BranchId, CategoryId, Sku, Uom } from "@/lib/types";

/**
 * Reads a vendor's price file against the catalog in use and says what each row
 * would do before anything changes. Pure, so the import wizard and the API give
 * the same answer.
 *
 * A file updates and adds. It never removes an item, and it never rewrites the
 * description of one we already carry, because requests are matched against it.
 */

/* ------------------------------------------------------------------ */
/* The table                                                           */
/* ------------------------------------------------------------------ */

export interface PriceTable {
  /** What stood between the cells. Empty for a workbook, whose cells are apart already. */
  delimiter: string;
  /** Column names, or "Column A" and so on when the file has none. */
  header: string[];
  hasHeader: boolean;
  /** Title rows above the table that were passed over. */
  skipped: number;
  /** What those rows say. */
  titles: string[];
  rows: CsvRow[];
}

export type PriceField =
  | "part"
  | "cost"
  | "unit"
  | "list"
  | "brand"
  | "description"
  | "category"
  | "lead"
  | `stock.${BranchId}`;

export interface PriceFieldInfo {
  id: PriceField;
  label: string;
  note: string;
  need: "always" | "new" | "optional";
  /** What people call this column, most telling first. Lower case, words only. */
  names: string[];
}

export const PRICE_FIELDS: PriceFieldInfo[] = [
  {
    id: "part",
    label: "Part number",
    note: "The maker's or ours. Dashes and spaces do not matter.",
    need: "always",
    names: [
      "part number", "part no", "mfr part number", "mfg part number", "manufacturer part number",
      "mfr part no", "mfg part no", "catalog number", "catalog no", "cat no", "mpn", "item number",
      "item no", "sku", "house number", "model number", "model", "product code", "stock number",
      "material number", "part", "item", "catalog", "cat",
    ],
  },
  {
    id: "cost",
    label: "Cost",
    note: "What we pay, before our margin.",
    need: "new",
    names: [
      "cost", "net cost", "your cost", "our cost", "unit cost", "dealer cost", "distributor cost",
      "new cost", "your net", "net price", "net", "into stock", "dealer net", "your price", "unit price", "price",
    ],
  },
  {
    id: "unit",
    label: "Price is per",
    note: "E, C, M or a unit such as BX. Each when left out.",
    need: "optional",
    names: [
      "uom", "u m", "um", "price uom", "pricing uom", "price per", "price unit", "pricing unit",
      "unit of measure", "per", "unit",
    ],
  },
  {
    id: "list",
    label: "List price",
    note: "The maker's published price.",
    need: "optional",
    names: ["list price", "list", "msrp", "published price", "trade price", "suggested list", "retail"],
  },
  {
    id: "brand",
    label: "Maker",
    note: "Tells two makers with the same number apart.",
    need: "new",
    names: ["maker", "brand", "manufacturer", "mfr", "mfg", "mfr name", "vendor", "supplier"],
  },
  {
    id: "description",
    label: "Description",
    note: "Only used for new items.",
    need: "new",
    names: ["description", "item description", "product description", "desc", "long description", "product name", "name"],
  },
  {
    id: "category",
    label: "Category",
    note: "Sets the margin rule. Read from the description if left out.",
    need: "optional",
    names: ["category", "product category", "class", "product class", "group", "product group", "department", "commodity"],
  },
  {
    id: "lead",
    label: "Lead time",
    note: "In days or weeks.",
    need: "optional",
    names: ["lead time", "lead time days", "lead days", "leadtime", "lead", "days to ship"],
  },
  ...BRANCHES.map(({ id, city }): PriceFieldInfo => {
    const [code, town] = [id.toLowerCase(), city.toLowerCase()];
    return {
      id: `stock.${id}`,
      label: `On hand, ${city}`,
      note: "Whole selling units.",
      need: "optional",
      names: [`on hand ${town}`, `${town} on hand`, `on hand ${code}`, `${code} on hand`, `${town} stock`, `${code} qty`, `${code} stock`, town, code],
    };
  }),
];

/** Which column holds each field. Absent means the file does not have it. */
export type ColumnMap = Partial<Record<PriceField, number>>;

/** A part number, and something to update it with. */
export const canCheck = (columns: ColumnMap): boolean =>
  columns.part !== undefined &&
  Object.keys(columns).some((field) => /^(cost|list|lead|stock\..+)$/.test(field));

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .replace(/#/g, " number ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** How much a column heading sounds like a field. 0 when it does not. */
function sounds(heading: string, { names }: PriceFieldInfo): number {
  const said = headingWords(heading);
  if (!said) return 0;
  const exact = names.indexOf(said);
  if (exact >= 0) return 100 - exact;
  const within = names.findIndex((name) => ` ${said} `.includes(` ${name} `));
  return within >= 0 ? 60 - within : 0;
}

const soundsLikeHeader = (cells: string[]) => {
  const known = cells.filter((cell) => PRICE_FIELDS.some((field) => sounds(cell, field) > 0));
  return known.length >= 2 && !cells.some((cell) => /^\s*\$?\d+[.,]\d+\s*$/.test(cell));
};

const letterFor = (i: number): string =>
  (i >= 26 ? letterFor(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

/** Finds where the table starts and what its columns are called. */
function tableOf(all: CsvRow[], delimiter: string): PriceTable {
  const at = all.slice(0, 15).findIndex(({ cells }) => soundsLikeHeader(cells));
  const width = Math.max(0, ...all.slice(0, 200).map(({ cells }) => cells.length));
  const names = at >= 0 ? all[at].cells : [];
  return {
    delimiter,
    header: Array.from({ length: width }, (_, i) => names[i]?.trim() || `Column ${letterFor(i)}`),
    hasHeader: at >= 0,
    skipped: Math.max(0, at),
    titles: all.slice(0, Math.max(0, at)).map(({ cells }) => cells.filter(Boolean).join(" ")),
    rows: all.slice(at + 1),
  };
}

/** The table in a CSV, a TSV or rows copied out of a spreadsheet. */
export function readPriceTable(text: string): PriceTable {
  const delimiter = sniffDelimiter(text);
  return tableOf(parseCsvRows(text, delimiter), delimiter);
}

/** The table in a workbook, from the cells of its sheet. */
export const priceTableOf = (sheet: string[][]): PriceTable =>
  tableOf(
    sheet.flatMap((cells, i) => (cells.some((cell) => cell.trim() !== "") ? [{ row: i + 1, cells }] : [])),
    "",
  );

/* ------------------------------------------------------------------ */
/* Finding our item                                                    */
/* ------------------------------------------------------------------ */

const partKey = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

const itemsByBook = new WeakMap<BookIndex, Map<string, Sku[]>>();

/** Every number an item goes by. One number can belong to several makers. */
function itemsByNumber(book: BookIndex): Map<string, Sku[]> {
  const known = itemsByBook.get(book);
  if (known) return known;
  const items = new Map<string, Sku[]>();
  const add = (key: string, sku: Sku) => {
    const there = items.get(key);
    if (!there) items.set(key, [sku]);
    else if (!there.includes(sku)) there.push(sku);
  };
  for (const sku of book.skus) {
    add(partKey(sku.id), sku);
    add(partKey(sku.mpn), sku);
  }
  // Spreadsheets drop leading zeros. Accept the number without them when nothing else has it.
  for (const sku of book.skus) {
    const bare = partKey(sku.mpn).replace(/^0+/, "");
    if (!items.has(bare)) add(bare, sku);
  }
  itemsByBook.set(book, items);
  return items;
}

const vendorCode = (sku: Sku) => sku.id.slice(0, sku.id.indexOf("-"));

function madeBy(sku: Sku, brand: string): boolean {
  const [ours, theirs] = [partKey(sku.brand), partKey(brand)];
  return ours === theirs || ours.startsWith(theirs) || theirs.startsWith(ours) || vendorCode(sku) === theirs;
}

function findItems(book: BookIndex, part: string, brand: string): Sku[] {
  const found = itemsByNumber(book).get(partKey(part)) ?? [];
  return brand ? found.filter((sku) => madeBy(sku, brand)) : found;
}

/* ------------------------------------------------------------------ */
/* Guessing the columns                                                */
/* ------------------------------------------------------------------ */

/** Twice as much and half of it are as far from what we pay as a cost is likely to be. */
const NEAR = Math.log(2);

/** The columns, and every one that could be the cost. */
function readColumns(table: PriceTable, book: BookIndex): { map: ColumnMap; costs: number[] } {
  const sample = table.rows.slice(0, 200);
  const values = (column: number) => sample.map(({ cells }) => cells[column]?.trim() ?? "");
  const share = (column: number, test: (value: string) => boolean) =>
    values(column).filter((value) => value !== "" && test(value)).length / Math.max(1, sample.length);

  const headings = table.header.map((heading) => readHeading(table.hasHeader ? heading : ""));
  const scores = table.header.map((heading, column) => {
    // Of the cells that say something: list prices are often filled in for a few items only.
    const amounts = share(column, (value) => readAmount(value) !== null) / (share(column, () => true) || 1);
    const prices = share(column, (value) => /\d[.,]\d/.test(value) && readAmount(value) !== null);
    const scoreOf = (field: PriceFieldInfo): number => {
      const score = table.hasHeader ? sounds(heading, field) : 0;
      switch (field.id) {
        case "part":
          return score + 80 * share(column, (value) => findItems(book, value, "").length > 0);
        case "cost":
        case "list":
          // "New Net 2/1/27" is as much a net price as "Net" is.
          return amounts < 0.3 ? 0 : Math.max(score, sounds(headings[column].name, field));
        case "unit":
        case "brand":
        case "description":
          return prices > 0.3 ? 0 : score;
        default:
          return score;
      }
    };
    return new Map(PRICE_FIELDS.map((field) => [field.id, scoreOf(field)]));
  });

  /** The columns that sound like this field, and not more like another one. */
  const named = (field: PriceField) =>
    scores.flatMap((score, column) => (score.get(field)! >= Math.max(20, ...score.values()) ? [column] : []));
  /** What is left once every price that another one replaces is put aside, and of those the best name. */
  const newest = (field: PriceField, columns: number[]): number | undefined => {
    const standing = columns.filter((column) => !columns.some((other) => replaces(headings[other], headings[column])));
    const [first] = (standing.length > 0 ? standing : columns).sort((a, b) => scores[b].get(field)! - scores[a].get(field)!);
    return first;
  };
  const prices = new Map<PriceField, number | undefined>([
    ["cost", newest("cost", named("cost"))],
    ["list", newest("list", named("list"))],
  ]);

  const map: ColumnMap = {};
  const taken = new Set<number>();
  const claims = scores.flatMap((score, column) => [...score].map(([field, points]) => ({ field, column, score: points })));
  for (const { field, column, score } of claims.sort((a, b) => b.score - a.score)) {
    if (score < 20 || field in map || taken.has(column)) continue;
    if (prices.has(field) && prices.get(field) !== column) continue;
    map[field] = column;
    taken.add(column);
  }
  if (map.part === undefined) return { map, costs: named("cost") };

  /** How far the amounts in a column are from what we pay now. Two items at least have to say so. */
  const distance = (column: number): number => {
    const gaps = sample.flatMap(({ cells }) => {
      const amount = readAmount(cells[column] ?? "")?.amount ?? 0;
      const [item] = findItems(book, cells[map.part!] ?? "", "");
      return amount > 0 && item && item.cost > 0 ? [Math.abs(Math.log(amount / item.cost))] : [];
    });
    return gaps.length < 2 ? Infinity : gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  };
  const isNear = (column: number) => distance(column) < NEAR;
  const free = table.header.flatMap((_, column) => (taken.has(column) && column !== map.cost ? [] : [column]));
  const near = free.filter(isNear);

  // "Old" and "Eff 2/1/27" say how recent a price is and not which price. The amounts below them do.
  const byAge = near.filter((column) => table.hasHeader && headings[column].name === "" && table.header[column].trim() !== "");
  let costs = [...new Set([...named("cost").filter((column) => free.includes(column)), ...byAge])];
  if (costs.length > 0) map.cost = newest("cost", costs);
  else if (near.length > 0) {
    // No heading to go by: the cost is the column whose amounts sit closest to what we pay now, or its newer version.
    const [closest] = near.toSorted((a, b) => distance(a) - distance(b));
    const versions = near.filter((column) => table.hasHeader && headings[column].name === headings[closest].name);
    map.cost = newest("cost", versions.length > 0 ? versions : [closest]);
    costs = near;
  }
  // Codes, or prices for the public, are no choice beside a column that comes close to what we pay.
  if (map.cost !== undefined && isNear(map.cost)) costs = costs.filter(isNear);
  return { map, costs: costs.sort((a, b) => a - b) };
}

/**
 * Which column is which, from the headings first and the values second: a column
 * full of numbers we stock is the part number whatever it is called. Of an old
 * and a new price the new one counts, wherever they stand.
 */
export const guessColumns = (table: PriceTable, book: BookIndex): ColumnMap => readColumns(table, book).map;

/** Every column that could be the cost, in the order of the file. With more than one, a person should see which we took. */
export const costColumns = (table: PriceTable, book: BookIndex): number[] => readColumns(table, book).costs;

/** What most costs in the file do against what we pay now: 0.08 is 8% up. Null when we carry none of the items. */
export function usualMove(table: PriceTable, columns: ColumnMap, book: BookIndex): number | null {
  const moves = checkPriceFile({ ...table, rows: table.rows.slice(0, 200) }, columns, book).flatMap(({ kind, before, move }) =>
    before && kind !== "rejected" ? [move ?? 0] : [],
  );
  return moves.length === 0 ? null : moves.sort((a, b) => a - b)[Math.floor(moves.length / 2)];
}

/** Days as yyyy-mm-dd. First and last differ when the rows do. */
export interface HoldsFrom {
  first: string;
  last: string;
  /** The column that says so, when it is one of its own. */
  column: number | null;
}

/**
 * From which day the file says its costs hold: in the heading of the cost, in a
 * column of its own or in the title above. Null when it does not say.
 */
export function costsHoldFrom(table: PriceTable, { cost }: ColumnMap): HoldsFrom | null {
  if (cost === undefined || !table.hasHeader) return null;
  const on = (day: string | null | undefined, column: number | null): HoldsFrom | null =>
    day ? { first: day, last: day, column } : null;

  const own = dayIn(table.header[cost]);
  if (own) return on(own, null);

  for (const [column, heading] of table.header.entries()) {
    if (column === cost || !readHeading(heading).effect) continue;
    const cells = table.rows.flatMap((row) => row.cells[column]?.trim() || []);
    const days = cells.flatMap((cell) => dayIn(cell) ?? []).sort();
    if (days.length > cells.length / 2) return { first: days[0], last: days.at(-1)!, column };
    // Amounts below it make it a price of its own, and the day is about that one.
    if (dayIn(heading) && !cells.some((cell) => readAmount(cell))) return on(dayIn(heading), column);
  }
  const title = table.titles.find((words) => readHeading(words).effect && dayIn(words));
  return title ? on(dayIn(title), null) : null;
}

/** The maker of most items in the file, for new ones when the file never says. */
export function usualBrand(table: PriceTable, columns: ColumnMap, book: BookIndex): string | null {
  if (columns.part === undefined) return null;
  const tally = new Map<string, number>();
  for (const { cells } of table.rows.slice(0, 500)) {
    const [item] = findItems(book, cells[columns.part] ?? "", "");
    if (item) tally.set(item.brand, (tally.get(item.brand) ?? 0) + 1);
  }
  const [top] = [...tally].sort((a, b) => b[1] - a[1]);
  const all = [...tally.values()].reduce((sum, n) => sum + n, 0);
  return top && top[1] > all / 2 ? top[0] : null;
}

/* ------------------------------------------------------------------ */
/* Reading cells                                                       */
/* ------------------------------------------------------------------ */

/** "$1,234.50", "1.234,50" and "18.40/C". Null when there is no amount in it. */
export function readAmount(text: string): { amount: number; unit: string } | null {
  const cell = text.trim();
  const parts = /^(\(|-)?\s*(?:USD|US\$|\$)?\s*(-)?\s*([\d.,]+)\)?\s*(?:USD)?\s*(?:\/|per\s)?\s*([a-z]+|\d+)?$/i.exec(cell);
  if (!parts) return null;
  const [, before, after, digits, unit = ""] = parts;
  let plain: string;
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(digits)) plain = digits.replaceAll(",", "");
  else if (/^\d{1,3}(\.\d{3})+,\d+$|^\d*,\d+$/.test(digits)) {
    plain = digits.replaceAll(".", "").replace(",", ".");
  } else if (/^\d*\.?\d+$|^\d+\.$/.test(digits)) plain = digits;
  else return null;
  const amount = Number(plain);
  return { amount: before || after ? -amount : amount, unit };
}

const UNIT_WORDS: Record<string, Uom> = {
  E: "EA", EA: "EA", EACH: "EA", PC: "EA", PCS: "EA", "1": "EA",
  FT: "FT", LF: "FT", FOOT: "FT", FEET: "FT",
  RL: "RL", ROLL: "RL", REEL: "RL", SPL: "RL", COIL: "RL",
  BX: "BX", BOX: "BX", PK: "PK", PACK: "PK", PKG: "PK", CS: "CS", CASE: "CS", CTN: "CS",
  CYL: "CYL", BG: "BG", BAG: "BG", PR: "PR", PAIR: "PR", LB: "LB", LBS: "LB",
};

const HOW_SOLD: Record<Uom, string> = {
  EA: "one at a time", FT: "by the foot", RL: "by the roll", BX: "by the box", PK: "by the pack",
  CS: "by the case", CYL: "by the cylinder", BG: "by the bag", PR: "by the pair", LB: "by the pound",
};

/** Trade pricing: E is each, C is a hundred, M is a thousand. */
const HOW_MANY: Record<string, number> = { C: 100, "100": 100, HUN: 100, CWT: 100, M: 1000, "1000": 1000, THO: 1000, K: 1000 };

type PerUnit = { factor: number } | { problem: string };

/** What to multiply a price by to get the cost of one of what we sell. */
function perSellingUnit(unit: string, sku: Pick<Sku, "uom" | "pack">): PerUnit {
  const said = unit.trim().toUpperCase().replace(/^(PER|\/)\s*/, "").replace(/\.$/, "");
  if (!said) return { factor: 1 };
  const many = HOW_MANY[said];
  if (many) return { factor: (sku.pack?.qty ?? 1) / many };
  const uom = UNIT_WORDS[said];
  if (!uom) return { problem: `We do not know the price unit "${unit.trim()}".` };
  if (uom === sku.uom || uom === "EA") return { factor: 1 };
  if (uom === sku.pack?.unit) return { factor: sku.pack.qty };
  return { problem: `Priced ${HOW_SOLD[uom]}, and we sell it ${HOW_SOLD[sku.uom]}.` };
}

const readWhole = (text: string): number | null => {
  const plain = text.trim().replace(/,(?=\d{3}\b)/g, "").replace(/\.0+$/, "");
  return /^\d+$/.test(plain) ? Number(plain) : null;
};

/** "7", "10 days" and "2-3 weeks", which is counted as the longer. */
function readLead(text: string): number | null {
  const parts = /^(?:\d+\s*(?:-|to)\s*)?(\d+)\s*(d|w|day|week|wk)?s?\.?$/i.exec(text.trim());
  return parts && Number(parts[1]) * (/^w/i.test(parts[2] ?? "") ? 7 : 1);
}

/** What a spreadsheet does to part numbers it takes for a number or a date. */
function mangled(part: string): string | null {
  const what = /^\d(\.\d+)?E\+\d+$/i.test(part)
    ? "rounded this part number off"
    : /^\d{1,2}-(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/i.test(part)
      ? "made a date of this part number"
      : null;
  return what && `A spreadsheet ${what}. Export it with the column set to text.`;
}

/* ------------------------------------------------------------------ */
/* New items                                                           */
/* ------------------------------------------------------------------ */

const wordsByBook = new WeakMap<BookIndex, Map<string, Map<CategoryId, number>>>();

function wordTally(book: BookIndex) {
  const known = wordsByBook.get(book);
  if (known) return known;
  const tally = new Map<string, Map<CategoryId, number>>();
  for (const sku of book.skus) {
    const said = new Set(wordsIn(`${sku.description} ${sku.kind} ${sku.brand}`).split(" "));
    for (const word of said) {
      if (word.length < 3 || /\d/.test(word)) continue;
      const seen = tally.get(word) ?? new Map<CategoryId, number>();
      tally.set(word, seen.set(sku.category, (seen.get(sku.category) ?? 0) + 1));
    }
  }
  wordsByBook.set(book, tally);
  return tally;
}

/** The category whose items are described in the same words. Null when it is not clear. */
export function guessCategory(text: string, book: BookIndex): CategoryId | null {
  const tally = wordTally(book);
  const votes = new Map<CategoryId, number>();
  for (const word of new Set(wordsIn(text).split(" "))) {
    const seen = tally.get(word);
    if (!seen) continue;
    const all = [...seen.values()].reduce((sum, n) => sum + n, 0);
    for (const [category, n] of seen) votes.set(category, (votes.get(category) ?? 0) + n / all);
  }
  const [first, second] = [...votes].sort((a, b) => b[1] - a[1]);
  return first && first[1] >= 0.8 && first[1] >= 1.5 * (second?.[1] ?? 0) ? first[0] : null;
}

function namedCategory(text: string): CategoryId | null {
  const said = wordsIn(text);
  if (!said) return null;
  const known = CATEGORIES.find((c) => [wordsIn(c.label), wordsIn(c.id)].includes(said));
  return (known ?? CATEGORIES.find((c) => wordsIn(c.label).split(" ").some((w) => w.length > 3 && said.includes(w))))?.id ?? null;
}

/** "SQD" for a maker we carry, and something like it for one we do not. */
function codeFor(brand: string, book: BookIndex): string {
  const known = book.skus.find((sku) => madeBy(sku, brand));
  return known ? vendorCode(known) : partKey(brand).slice(0, 3).padEnd(3, "X");
}

/* ------------------------------------------------------------------ */
/* Checking                                                            */
/* ------------------------------------------------------------------ */

export type PriceRowKind = "new" | "changed" | "same" | "rejected";
export type PriceChange = "cost" | "list" | "lead" | "stock";

export interface PriceRow {
  /** Row number as a spreadsheet shows it. */
  row: number;
  kind: PriceRowKind;
  /** The part number as written. */
  part: string;
  /** The description as written. Empty when the file has none. */
  said: string;
  before: Sku | null;
  /** The item as the file would leave it. Null when the row is rejected. */
  after: Sku | null;
  changes: PriceChange[];
  /** 0.08 when the cost goes up 8%. Null when it stays or the item is new. */
  move: number | null;
  /** Why it was rejected, or what to look at first. */
  notes: string[];
  /** So far from today's cost that it is left out until a person says yes. */
  hold: boolean;
  /**
   * Where its category comes from, which sets its floor. An item we carry, and a row that names one,
   * are given. A guess is for a person to confirm, and without one the row stays out.
   */
  category: "given" | "guessed" | "chosen" | "unknown";
}

/** Costs carry the floors, so a file that moves one is a manager's to put to use. New items and list prices are not. */
export const movesCosts = (rows: PriceRow[]): boolean => rows.some(({ changes }) => changes.includes("cost"));

/** A cost that moves this much either way is pointed out. */
export const BIG_MOVE = 0.25;
/** Past this many times up or down, a price unit or a decimal point is the likelier story. */
const FAR_OFF = 3;

const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

function moveNote(move: number): string | null {
  const times = move + 1;
  for (const many of [100, 1000]) {
    if (times > many * 0.6 && times < many * 1.6) {
      return `About ${count(many)} times today's cost. The file may price this per ${many === 100 ? "hundred (C)" : "thousand (M)"}.`;
    }
    if (times > 0.6 / many && times < 1.6 / many) {
      return `About one ${many === 100 ? "hundredth" : "thousandth"} of today's cost. Check the price unit.`;
    }
  }
  if (Math.abs(move) < BIG_MOVE) return null;
  return times >= FAR_OFF
    ? `${times.toFixed(1)} times today's cost.`
    : `Cost ${move > 0 ? "up" : "down"} ${percentWhole(Math.abs(move))}.`;
}

export interface PriceFileOptions {
  /** Who makes new items when the file has no column for it. */
  brand?: string;
  /** What a person said about the category of a new item, by row. */
  categories?: ReadonlyMap<number, CategoryId>;
}

/** Says what every row would do. Nothing is changed. */
export function checkPriceFile(
  table: PriceTable,
  columns: ColumnMap,
  book: BookIndex,
  options: PriceFileOptions = {},
): PriceRow[] {
  const seenAt = new Map<string, number>();
  const heading = columns.part === undefined ? "" : wordsIn(table.header[columns.part] ?? "");

  return table.rows.flatMap(({ row, cells }): PriceRow[] => {
    const cell = (field: PriceField) => {
      const column = columns[field];
      return column === undefined ? "" : (cells[column]?.trim() ?? "");
    };
    const part = cell("part").replace(/^'/, "");
    // Reports printed to CSV repeat their headings on every page.
    if (table.hasHeader && wordsIn(part) === heading) return [];

    const said = cell("description").replace(/\s+/g, " ");
    let from: PriceRow["category"] = "given";
    const reject = (reason: string, before: Sku | null = null): PriceRow[] => [
      { row, kind: "rejected", part, said, before, after: null, changes: [], move: null, notes: [reason], hold: false, category: from },
    ];

    if (!part) return reject("No part number in this row.");
    const spoiled = mangled(part);
    if (spoiled) return reject(spoiled);

    const brand = cell("brand");
    const matches = findItems(book, part, brand);
    if (matches.length > 1) {
      const makers = [...new Set(matches.map((sku) => sku.brand))].join(" and ");
      return reject(`More than one item has this number: ${makers}. The row needs a maker.`);
    }
    const before = matches[0] ?? null;

    const cost = cell("cost");
    const amount = cost ? readAmount(cost) : null;
    if (cost && !amount) return reject(`The cost says "${cost}".`, before);
    if (amount && amount.amount <= 0) {
      return reject(amount.amount === 0 ? "The cost is zero." : "The cost is below zero.", before);
    }

    const notes: string[] = [];
    let base = before;
    if (!base) {
      if (!amount) return reject("New to us, and the row has no cost.");
      if (!said) return reject("New to us, and the row has no description.");
      const maker = brand || options.brand;
      if (!maker) return reject("New to us, and the row does not say who makes it.");
      const named = namedCategory(cell("category"));
      const chosen = options.categories?.get(row);
      const category = chosen ?? named ?? guessCategory(`${said} ${maker}`, book);
      if (!category) {
        from = "unknown";
        return reject("New to us, and we cannot tell which category prices it.");
      }
      const { label } = CATEGORY_BY_ID[category];
      from = chosen ? "chosen" : named ? "given" : "guessed";
      if (from === "guessed") notes.push(`Category read from the description: ${label}.`);

      const unit = (cell("unit") || amount.unit).toUpperCase();
      const byTheFoot = category === "wire" && HOW_MANY[unit] !== undefined;
      base = {
        id: `${codeFor(maker, book)}-${part.toUpperCase().replace(/[\s/]+/g, "-")}`,
        mpn: part,
        brand: book.skus.find((sku) => madeBy(sku, maker))?.brand ?? maker,
        description: said,
        kind: wordsIn(label).replace(/s$/, ""),
        category,
        attrs: {},
        uom: byTheFoot ? "FT" : (UNIT_WORDS[unit] ?? "EA"),
        cost: 0,
        list: 0,
        stock: { RFD: 0, MSN: 0, DBQ: 0 },
        leadDays: 7,
        aliases: [],
        subs: [],
        replaces: [],
      };
    }

    const earlier = seenAt.get(base.id);
    if (earlier) return reject(`Row ${count(earlier)} already has this item.`, before);
    seenAt.set(base.id, row);

    const after: Sku = { ...base, stock: { ...base.stock } };
    const list = readAmount(cell("list"));
    if (amount || list) {
      const per = perSellingUnit(cell("unit") || (amount ?? list)!.unit, base);
      if ("problem" in per) return reject(per.problem, before);
      if (amount) after.cost = round4(amount.amount * per.factor);
      if (list && list.amount > 0) after.list = round4(list.amount * per.factor);
    }

    const lead = cell("lead");
    if (lead) {
      const days = readLead(lead);
      if (days === null) notes.push(`Lead time "${lead}" is not a number of days, so it is left as it was.`);
      else after.leadDays = days;
    }
    for (const { id, city } of BRANCHES) {
      const onHand = cell(`stock.${id}`);
      if (!onHand) continue;
      const units = readWhole(onHand);
      if (units === null) notes.push(`${city} stock "${onHand}" is not a whole number, so it is left as it was.`);
      else after.stock[id] = units;
    }

    if (!before) {
      return [{ row, kind: "new", part, said, before, after, changes: [], move: null, notes, hold: false, category: from }];
    }

    const changes: PriceChange[] = [];
    if (after.cost !== before.cost) changes.push("cost");
    if (after.list !== before.list) changes.push("list");
    if (after.leadDays !== before.leadDays) changes.push("lead");
    if (BRANCHES.some(({ id }) => after.stock[id] !== before.stock[id])) changes.push("stock");
    if (changes.length === 0) {
      return cost || list || lead || BRANCHES.some(({ id }) => cell(`stock.${id}`))
        ? [{ row, kind: "same", part, said, before, after, changes, move: null, notes, hold: false, category: from }]
        : reject("Nothing in this row to update.", before);
    }

    const move = after.cost === before.cost ? null : after.cost / before.cost - 1;
    const jump = move === null ? null : moveNote(move);
    if (jump) notes.unshift(jump);
    const hold = move !== null && (move + 1 >= FAR_OFF || move + 1 <= 1 / FAR_OFF);
    return [{ row, kind: "changed", part, said, before, after, changes, move, notes, hold, category: from }];
  });
}

/** The catalog with these rows applied. Accounts and everything the file leaves out stay as they are. */
export function applyPriceFile(book: BookIndex, rows: PriceRow[], version: string): BookIndex {
  const changed = new Map<string, Sku>();
  const added: Sku[] = [];
  for (const { kind, after } of rows) {
    if (!after) continue;
    if (kind === "changed") changed.set(after.id, after);
    if (kind === "new") added.push(after);
  }
  return indexBook({
    version,
    skus: [...book.skus.map((sku) => changed.get(sku.id) ?? sku), ...added],
    customers: book.customers,
    ours: book.ours,
  });
}

/* ------------------------------------------------------------------ */
/* Files we hand out                                                   */
/* ------------------------------------------------------------------ */

/** The layout of the template and of a catalog export, so an export can be edited and read back in. */
export const PRICE_FILE_COLUMNS: Column<Sku>[] = [
  { header: "Part number", value: (sku) => sku.mpn },
  { header: "Maker", value: (sku) => sku.brand },
  { header: "Description", value: (sku) => sku.description },
  { header: "Category", value: (sku) => CATEGORY_BY_ID[sku.category].label },
  { header: "UOM", value: (sku) => sku.uom },
  { header: "Cost", value: (sku) => sku.cost },
  { header: "List price", value: (sku) => sku.list || null },
  { header: "Lead time (days)", value: (sku) => sku.leadDays },
  ...BRANCHES.map(({ id, city }) => ({
    header: `On hand ${city}`,
    value: (sku: Sku) => sku.stock[id],
  })),
];

/** The columns we read, with three of our own items filled in to show the shape. */
export function priceFileTemplate(book: BookIndex): string {
  const oneEach = new Map(book.skus.map((sku) => [sku.category, sku]));
  return toCsv([...oneEach.values()].slice(0, 3), PRICE_FILE_COLUMNS);
}

const NEW_ITEMS = [
  ["Square D", "QO3100", "BREAKER 3P 100A 240V 10KAIC QO PLUG-ON", 118.4, 214],
  ["Square D", "QO2125", "BREAKER 2P 125A 120/240V 10KAIC QO PLUG-ON", 96.75, 176],
] as const;

/**
 * An update file like the ones vendors send, made from the catalog in use: costs
 * up on what contractors are asking for today, a couple of new items, wire priced
 * per thousand feet, and the mistakes such files arrive with.
 */
export function samplePriceFile(book: BookIndex, inDemand: string[]): string {
  const asked = inDemand.flatMap((id) => book.sku(id) ?? []);
  const others = book.skus.filter((sku) => !inDemand.includes(sku.id));
  const spread = others.filter((_, i) => i % Math.max(1, Math.floor(others.length / 60)) === 0);
  const steady = new Set(spread.filter((_, i) => i % 3 === 0));

  const rows = [...asked.slice(0, 40), ...spread].map((sku, i): Cell[] => {
    const byTheFoot = sku.uom === "FT" || sku.pack?.unit === "FT";
    const per = byTheFoot ? 1000 / (sku.pack?.qty ?? 1) : 1;
    const rise = steady.has(sku) ? 1 : 1 + (4 + ((i * 7) % 9)) / 100;
    const at = (value: number) => round4(value * per * (value === sku.cost ? rise : 1));
    return [sku.brand, sku.mpn, sku.description, byTheFoot ? "M" : "E", at(sku.cost), at(sku.list), sku.leadDays];
  });

  const plain = rows.filter((row) => row[3] === "E");
  const [slip, unpriced, twice] = [plain.at(-1), plain.at(-3), plain.at(-5)];
  if (slip) slip[4] = Number(slip[4]) * 10;
  if (unpriced) unpriced[4] = "CALL";
  if (twice) rows.push(twice);
  rows.push(
    ...NEW_ITEMS.map(([brand, mpn, description, cost, list]): Cell[] => [brand, mpn, description, "E", cost, list, 5]),
    ["Square D", "1.10E+05", "BREAKER 1P 110A", "E", 41.2, 78, 5],
  );

  const headings = ["Mfr", "Catalog No.", "Description", "UOM", "Your Net", "List", "Lead (days)"];
  const columns = headings.map((header, i): Column<Cell[]> => ({ header, value: (row) => row[i] }));
  return `Cost update,,,,,,\r\n${toCsv(rows, columns)}`;
}
