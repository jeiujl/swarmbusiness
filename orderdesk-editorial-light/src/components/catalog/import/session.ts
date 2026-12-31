"use client";

import { create } from "zustand";
import { decodeText } from "@/lib/csv";
import { count } from "@/lib/format";
import { snapshotOf, type Snapshot } from "@/lib/impact";
import { openIds } from "@/lib/inbox";
import { readSheet } from "@/lib/intake";
import {
  applyPriceFile,
  guessColumns,
  movesCosts,
  priceTableOf,
  readPriceTable,
  usualBrand,
  type ColumnMap,
  type PriceField,
  type PriceRow,
  type PriceTable,
} from "@/lib/price-file";
import { startUsing, type PriceList } from "@/lib/price-list";
import { openOrder, personOf, useDesk } from "@/lib/store";
import type { CategoryId, Person } from "@/lib/types";

/**
 * The import someone is in the middle of. It outlives the screen, so looking
 * something up in between loses nothing, and ends with the tab.
 */

export const STEPS = ["File", "Columns", "Check", "Done"];
export const [FILE, COLUMNS, CHECK, DONE] = [0, 1, 2, 3];

export interface Outcome {
  list: PriceList;
  undo: () => void;
  /** The new costs are back after a reload. False when the file was too long to keep. */
  kept: boolean;
  /** How the open orders stood before. */
  before: Snapshot;
}

export interface ImportSession {
  step: number;
  /** A file is being opened. */
  reading: boolean;
  file: { name: string; table: PriceTable } | null;
  columns: ColumnMap;
  /** Who makes the new items, when the file has no column for it. */
  brand: string;
  /** Rows a person ticked or unticked against our proposal. */
  flipped: ReadonlySet<number>;
  /** The categories a person confirmed or chose for new items, by row. */
  categories: ReadonlyMap<number, CategoryId>;
  /** What is wrong with the last file, and what to do. */
  problem: { title: string; help: string } | null;
  /** Rows typed or pasted into the field, kept for the way back. */
  typed: string;
  outcome: Outcome | null;
}

const EMPTY: ImportSession = {
  step: FILE,
  reading: false,
  file: null,
  columns: {},
  brand: "",
  flipped: new Set(),
  categories: new Map(),
  problem: null,
  typed: "",
  outcome: null,
};

export const useImport = create<ImportSession>(() => EMPTY);
const { getState: session, setState: set } = useImport;

export const startOver = () => set(EMPTY);
export const go = (step: number) => set({ step });
export const keepTyped = (typed: string) => set({ typed, problem: null });

function takeTable(table: PriceTable, name: string) {
  const problem =
    table.rows.length === 0
      ? { title: `There are no rows in ${name}`, help: "It needs a line for each item, with the part number and the cost." }
      : table.header.length < 2
        ? { title: `We cannot see columns in ${name}`, help: "Separate them with commas, semicolons or tabs. Rows copied from a spreadsheet already are." }
        : null;
  if (problem) return set({ step: FILE, problem });
  const { book } = useDesk.getState();
  const columns = guessColumns(table, book);
  set({
    step: COLUMNS,
    file: { name, table },
    columns,
    brand: usualBrand(table, columns, book) ?? "",
    flipped: new Set(),
    categories: new Map(),
    problem: null,
    outcome: null,
  });
}

/** Rows with columns in them, from a file or pasted. */
export const takeText = (text: string, name: string) => takeTable(readPriceTable(text), name);

const startsWith = (bytes: Uint8Array, ...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
const isPacked = (bytes: Uint8Array) => startsWith(bytes, 0x50, 0x4b);
/** Excel up to 2003, and any later file with a password on it. */
const isOldOffice = (bytes: Uint8Array) => startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0);
const isPdf = (bytes: Uint8Array) => startsWith(bytes, 0x25, 0x50, 0x44, 0x46);

/** The workbook reader stops here, and prices may not go missing without a word. */
const MOST_SHEET_ROWS = 20_000;

async function readFile(file: File): Promise<PriceTable | { title: string; help: string }> {
  const { name } = file;
  const bytes = await file.arrayBuffer().then(
    (buffer) => new Uint8Array(buffer),
    () => null,
  );
  if (!bytes) {
    return { title: `${name} cannot be opened`, help: "It may have been moved, or another program has it open." };
  }
  if (isPdf(bytes)) {
    return { title: `${name} is a PDF`, help: "A PDF does not keep its columns. Ask the vendor for the same list as Excel or CSV." };
  }
  if (isOldOffice(bytes)) {
    return /\.xlsx$/i.test(name)
      ? { title: `${name} has a password`, help: "Open it in Excel, save a copy without the password and drop that here." }
      : { title: `${name} is in an old Excel format`, help: "In Excel, choose Save as and then Excel Workbook, and drop that file here." };
  }
  if (!isPacked(bytes)) return readPriceTable(decodeText(bytes));

  const sheet = await readSheet(file);
  if (!sheet) return { title: `${name} is not a workbook we can open`, help: "Save the list as an Excel workbook or as CSV, and drop that here." };
  if (sheet.length >= MOST_SHEET_ROWS) {
    return {
      title: `${name} has more than ${count(MOST_SHEET_ROWS)} rows`,
      help: "Save it as CSV and drop that here. A CSV can be of any length.",
    };
  }
  return priceTableOf(sheet);
}

/** Which file was chosen last. A slow one that is overtaken stays out. */
let latest: File | null = null;

export async function takeFile(file: File): Promise<void> {
  latest = file;
  set({ reading: true, problem: null });
  const read = await readFile(file);
  if (latest !== file) return;
  set({ reading: false });
  if ("title" in read) set({ step: FILE, problem: read });
  else takeTable(read, file.name);
}

/** Says which column holds a field. A column can only hold one, so it leaves the field it had before. */
export function setColumn(field: PriceField, column: number | null) {
  const columns: ColumnMap = Object.fromEntries(
    Object.entries(session().columns).filter(([other, at]) => other !== field && at !== column),
  );
  if (column !== null) columns[field] = column;
  set({ columns, flipped: new Set(), categories: new Map() });
}

export const setBrand = (brand: string) => set({ brand });

/* ------------------------------------------------------------------ */
/* Which rows go in                                                    */
/* ------------------------------------------------------------------ */

export const canGoIn = ({ kind }: PriceRow): boolean => kind === "changed" || kind === "new";

/** Everything that changes something goes in, except costs too far off to be likely and categories nobody confirmed. */
export const goesIn = (row: PriceRow, flipped: ReadonlySet<number>): boolean =>
  canGoIn(row) && row.category !== "guessed" && row.hold === flipped.has(row.row);

/** A new item whose category was not in the file. A person says which it is, because it sets the floor. */
export const asksCategory = ({ kind, category }: PriceRow): boolean =>
  category === "unknown" || (kind === "new" && category !== "given");

export function chooseCategory({ row }: PriceRow, category: CategoryId) {
  const flipped = new Set(session().flipped);
  flipped.delete(row);
  set({ flipped, categories: new Map(session().categories).set(row, category) });
}

/** Ticking a new item whose category we guessed also says that the guess is right. */
export function tick(rows: PriceRow[], on: boolean) {
  const flipped = new Set(session().flipped);
  const categories = new Map(session().categories);
  for (const row of rows) {
    if (!canGoIn(row) || goesIn(row, flipped) === on) continue;
    if (row.category === "guessed") categories.set(row.row, row.after!.category);
    else if (!flipped.delete(row.row)) flipped.add(row.row);
  }
  set({ flipped, categories });
}

/* ------------------------------------------------------------------ */
/* Putting it to use                                                   */
/* ------------------------------------------------------------------ */

/** Anyone may add items and change stock or list prices. A cost takes the floors along, so that is a manager's. */
export const mayPutToUse = (going: PriceRow[], person: Person): boolean =>
  person.role === "manager" || !movesCosts(going);

/** Prices everything from the new catalog, and remembers how the open orders stood. */
export function putToUse(rows: PriceRow[]) {
  const state = useDesk.getState();
  const { file, flipped } = session();
  const going = rows.filter((row) => goesIn(row, flipped));
  if (!file || going.length === 0 || !mayPutToUse(going, personOf(state))) return;

  const before = snapshotOf(openIds(state).map((id) => openOrder(state, id)));
  const at = new Date();
  const list: PriceList = {
    book: applyPriceFile(state.book, going, `import-${at.getTime()}`),
    name: file.name,
    at: at.toISOString(),
    changed: going.filter((row) => row.kind === "changed").length,
    added: going.filter((row) => row.kind === "new").length,
    before: state.book,
  };
  set({ step: DONE, outcome: { list, before, ...startUsing(list) } });
}

/** Back to the check, with the catalog as it was. */
export function takeBack() {
  session().outcome?.undo();
  set({ step: CHECK, outcome: null });
}
