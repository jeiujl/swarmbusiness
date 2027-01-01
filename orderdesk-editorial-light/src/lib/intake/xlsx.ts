import { unescaped } from "@/lib/intake/html";
import { scanXml } from "@/lib/intake/xml";
import type { Zip } from "@/lib/intake/zip";

/** Excel workbooks as rows of cells, each cell the way it shows on screen. */

const MOST_ROWS = 20_000;
const MOST_COLUMNS = 200;

/** How a number is written: the format codes Excel has built in, and the ones a workbook adds. */
const BUILT_IN: Record<number, string> = {
  1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 5: "$#,##0", 6: "$#,##0", 7: "$#,##0.00", 8: "$#,##0.00", 9: "0%", 10: "0.00%",
  12: "# ?/?", 13: "# ??/??", 14: "m/d/yyyy", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm", 19: "h:mm", 20: "h:mm", 21: "h:mm",
  22: "m/d/yyyy", 37: "#,##0", 38: "#,##0", 39: "#,##0.00", 40: "#,##0.00", 41: "#,##0", 42: "$#,##0", 43: "#,##0.00", 44: "$#,##0.00",
};

/** Days since the end of 1899, the way Excel counts them. */
const dateOf = (serial: number) => new Date(Math.round((serial - 25_569) * 86_400_000));

/** 0.75 as "3/4", 1.25 as "1-1/4". */
function fractionOf(value: number, most: number): string {
  const whole = Math.floor(value);
  const rest = value - whole;
  let [over, under, off] = [0, 1, rest];
  for (let d = 1; d <= most; d++) {
    const n = Math.round(rest * d);
    const miss = Math.abs(rest - n / d);
    if (miss < off - 1e-9) [over, under, off] = [n, d, miss];
  }
  if (over === under) return String(whole + 1);
  if (over === 0) return String(whole);
  return whole > 0 ? `${whole}-${over}/${under}` : `${over}/${under}`;
}

/** What a number looks like in its cell. */
export function shownAs(value: number, code: string): string {
  const [positive] = code.split(";");
  const bare = positive.replace(/"[^"]*"|\\.|\[[^\]]*\]|_./g, "");
  if (/^(?:general|@)?$/i.test(bare)) return String(Number(value.toPrecision(12)));
  // Type 3/4 or 12/2 into Excel and it makes a day in March or December of it. Nobody meant one.
  if (bare === "d-mmm") return `${dateOf(value).getUTCMonth() + 1}/${dateOf(value).getUTCDate()}`;
  if (bare === "mmm-yy") return `${dateOf(value).getUTCMonth() + 1}/${String(dateOf(value).getUTCFullYear()).slice(2)}`;
  if (/[yd]/i.test(bare) || /m{3,}/i.test(bare)) {
    const day = dateOf(value);
    return `${day.getUTCMonth() + 1}/${day.getUTCDate()}/${day.getUTCFullYear()}`;
  }
  if (/h/i.test(bare)) {
    const minutes = Math.round((value % 1) * 1440);
    return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  }
  if (/\?\/\?/.test(bare)) return fractionOf(value, /\?\?\/\?\?/.test(bare) ? 99 : 9);
  const percent = bare.includes("%");
  const places = /[0#]\.([0#?]+)/.exec(bare)?.[1].length ?? 0;
  const shown = (percent ? value * 100 : value).toFixed(Math.min(places, 10));
  // Part numbers kept as figures: 05089 under the code 00000.
  if (/^0{2,}$/.test(bare)) return shown.padStart(bare.length, "0");
  const grouped = bare.includes(",") ? shown.replace(/^-?\d+/, (whole) => whole.replace(/\B(?=(?:\d{3})+$)/g, ",")) : shown;
  return `${/\$/.test(positive) ? "$" : ""}${grouped}${percent ? "%" : ""}`;
}

/** The format code behind every cell style. */
function stylesIn(xml: string | null): string[] {
  const codes = new Map<string, string>();
  const styles: string[] = [];
  let inCells = false;
  scanXml(xml ?? "", ({ name, kind, attribute }) => {
    if (name === "numFmt") codes.set(attribute("numFmtId") ?? "", attribute("formatCode") ?? "");
    if (name === "cellXfs") inCells = kind === "open";
    if (name === "xf" && inCells && kind !== "close") {
      const id = attribute("numFmtId") ?? "0";
      styles.push(codes.get(id) ?? BUILT_IN[Number(id)] ?? "General");
    }
  });
  return styles;
}

/** Line ends inside a cell, which Excel writes as "_x000D_" or as they are. */
const oneLine = (text: string) => text.replace(/_x000D_|\s+/g, " ").trim();

/** Text that cells point to by number. */
function sharedIn(xml: string | null): string[] {
  const shared: string[] = [];
  let text = "";
  let spoken = false;
  scanXml(xml ?? "", ({ name, kind }, before) => {
    if (name === "rPh") spoken = kind === "open";
    if (name === "t" && kind === "close" && !spoken) text += before;
    if (name === "si" && kind !== "open") {
      shared.push(oneLine(unescaped(text)));
      text = "";
    }
  });
  return shared;
}

/** "AB12" is column 27, counting from nought. */
const columnOf = (reference: string): number => {
  let column = 0;
  for (const ch of reference) {
    const n = ch.charCodeAt(0) - 64;
    if (n < 1 || n > 26) break;
    column = column * 26 + n;
  }
  return column - 1;
};

function rowsOf(xml: string, shared: string[], styles: string[]): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  /** Number of the row being read, as Excel counts them. */
  let at = 0;
  let hidden = false;
  let cell: { column: number; type: string; style: number; value: string | null } | null = null;
  let column = -1;
  scanXml(xml, ({ name, kind, attribute }, before) => {
    if (rows.length >= MOST_ROWS) return;
    if (name === "row") {
      if (kind !== "close") {
        const number = Number(attribute("r") ?? at + 1);
        // Rows with nothing in them are not in the file, and they keep a title apart from its table.
        if (number > at + 1 && rows.length > 0) rows.push([]);
        at = number;
        row = [];
        column = -1;
        // A filter hides rows from whoever sent it, so they did not mean them.
        hidden = attribute("hidden") === "1" || attribute("hidden") === "true";
      }
      if (kind !== "open" && !hidden) rows.push(row);
      return;
    }
    if (name === "c") {
      if (kind !== "close") {
        const reference = attribute("r");
        column = reference ? columnOf(reference) : column + 1;
        cell = { column, type: attribute("t") ?? "n", style: Number(attribute("s") ?? 0), value: null };
      }
      if (kind !== "open" && cell) {
        const { type, style, value } = cell;
        if (value !== null && value !== "" && cell.column >= 0 && cell.column < MOST_COLUMNS) {
          while (row.length < cell.column) row.push("");
          row[cell.column] =
            type === "s" ? (shared[Number(value)] ?? "")
            : type === "b" ? (value === "1" ? "TRUE" : "FALSE")
            : type === "n" && Number.isFinite(Number(value)) ? shownAs(Number(value), styles[style] ?? "General")
            : oneLine(unescaped(value));
        }
        cell = null;
      }
      return;
    }
    // Inline text may come in several runs.
    if (cell && kind === "close" && (name === "v" || name === "t")) cell.value = (cell.value ?? "") + before;
  });
  return rows.map((cells) => cells.map((text) => text ?? ""));
}

const isFilled = (row: string[]) => row.some(Boolean);

/** The row that names the columns: the first of the widest ones. */
function headingOf(rows: string[][]): string | null {
  const filled = rows.map((row) => row.filter(Boolean).length);
  const widest = Math.max(0, ...filled.slice(0, 40));
  return widest > 1 ? rows[filled.indexOf(widest)].join("\t").toLowerCase() : null;
}

export interface Tab {
  name: string;
  rows: string[][];
}

/** The sheets people can see, in the order of their tabs, by where each one is kept. */
async function sheetsOf(zip: Zip): Promise<{ name: string; target: string }[]> {
  const targets = new Map<string, string>();
  scanXml((await zip.text("xl/_rels/workbook.xml.rels")) ?? "", ({ name, attribute }) => {
    if (name === "Relationship") targets.set(attribute("Id") ?? "", (attribute("Target") ?? "").replace(/^\/?(?:xl\/)?/, "xl/"));
  });
  const sheets: { name: string; target: string }[] = [];
  scanXml((await zip.text("xl/workbook.xml")) ?? "", ({ name, kind, attribute }) => {
    if (name !== "sheet" || kind === "close" || /hidden/i.test(attribute("state") ?? "")) return;
    const target = targets.get(attribute("r:id") ?? attribute("id") ?? "");
    if (target && zip.has(target)) sheets.push({ name: oneLine(unescaped(attribute("name") ?? "")) || `Sheet ${sheets.length + 1}`, target });
  });
  if (sheets.length > 0) return sheets;
  return zip.names.filter((name) => /^xl\/worksheets\/[^/]+\.xml$/.test(name)).sort().map((target, i) => ({ name: `Sheet ${i + 1}`, target }));
}

export const isWorkbook = (zip: Zip): boolean => zip.has("xl/workbook.xml");

/** Every tab somebody can see and that has anything on it. */
export async function tabsOf(zip: Zip): Promise<Tab[]> {
  const shared = sharedIn(await zip.text("xl/sharedStrings.xml"));
  const styles = stylesIn(await zip.text("xl/styles.xml"));
  const tabs: Tab[] = [];
  for (const { name, target } of await sheetsOf(zip)) {
    const rows = rowsOf((await zip.text(target)) ?? "", shared, styles);
    if (rows.some(isFilled)) tabs.push({ name, rows });
  }
  return tabs;
}

/** One table: the first tab, and more of them made from the same form, "Page 1" and "Page 2". */
export function tableIn([first, ...more]: Tab[]): string[][] {
  if (!first) return [];
  const heading = headingOf(first.rows);
  const goesOn = more.filter(({ rows }) => heading !== null && headingOf(rows) === heading);
  return [...first.rows, ...goesOn.flatMap(({ rows }) => [[], ...rows])];
}

/** Rows as text with tabs between the cells. Never more than one empty row in a row. */
export function rowsText(rows: string[][]): string {
  // Columns nobody filled in say nothing and push the rest apart.
  const used = new Set(rows.flatMap((row) => row.flatMap((cell, i) => (cell.trim() ? [i] : []))));
  return rows
    .map((row) => row.filter((_, i) => used.has(i)).map((cell) => cell.replace(/\s+/g, " ").trim()).join("\t").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
