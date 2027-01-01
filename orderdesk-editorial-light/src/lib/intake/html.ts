import { characterFor } from "@/lib/engine/markup";

/**
 * HTML as the text a person would see. Table rows come out as cells with tabs
 * between them, so that a list pasted into a mail program keeps its columns.
 * One pass over the text, and nothing in it is ever run or loaded.
 */

/** "&frac34;", "&#8243;" and "&#x2033;" as the characters they stand for. Works for XML too. */
export const unescaped = (text: string): string =>
  text.includes("&")
    ? text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}\d{0,2}));/gi, (whole, decimal, hex, name) => characterFor(decimal, hex, name) ?? whole)
    : text;

/** Tags whose text nobody sees. */
const UNSEEN = new Set(["script", "style", "head", "title", "template", "noscript", "svg", "object", "select", "textarea"]);
/** Tags that start a row of their own. */
const BLOCKS = new Set(
  "address article aside blockquote body center dd div dl dt fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table ul".split(" "),
);
/** Blocks with an empty row around them. */
const SPACED = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "table", "hr", "pre"]);
/** A cell with more rows than this was put in a table for its looks, unless figures stand next to it. */
const MOST_ROWS_IN_CELL = 3;
const LONGEST_CELL = 240;
/** "12 EA", "102.84": what stands next to the goods in a row of a list. */
const LONGEST_FIGURE = 16;

type Frame =
  | { kind: "page" | "quote" | "cell"; tag: string; out: string; across: number }
  | { kind: "table"; tag: string; rows: string[][]; row: string[] | null };

interface Tag {
  name: string;
  closes: boolean;
  attributes: string;
  end: number;
}

/** The tag that starts at a "<", or null when it is only a less-than sign. */
function tagAt(html: string, at: number): Tag | null {
  const closes = html[at + 1] === "/";
  const name = /^[a-z][a-z\d:-]{0,30}/i.exec(html.slice(at + (closes ? 2 : 1), at + 34))?.[0].toLowerCase();
  if (!name) return null;
  let quote = "";
  const limit = Math.min(html.length, at + 20_000);
  for (let i = at + 1 + name.length; i < limit; i++) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ">") return { name, closes, attributes: html.slice(at + 1, Math.min(i, at + 2_000)), end: i + 1 };
  }
  const end = html.indexOf(">", at);
  return end < 0 ? null : { name, closes, attributes: "", end: end + 1 };
}

const attribute = (tag: Tag, name: string): string =>
  new RegExp(`\\b${name}\\s{0,4}=\\s{0,4}(?:"([^"]{0,900})"|'([^']{0,900})'|([^\\s>]{1,200}))`, "i").exec(tag.attributes)?.slice(1).find(Boolean) ?? "";

/** Gmail, Outlook and Apple Mail each mark an older message in their own way. An indent is only an indent. */
const quotesMail = (tag: Tag) =>
  attribute(tag, "type").toLowerCase() === "cite" || /quote/i.test(attribute(tag, "class")) || /border-left/i.test(attribute(tag, "style"));

const tidy = (text: string) => text.replace(/[ \t]{1,2000}(?=\n)/g, "").replace(/\n{3,}/g, "\n\n").trim();

/** The rows of a table as text. Cells that hold whole paragraphs are read one after the other. */
function tableText(rows: string[][]): string {
  return rows
    .map((row) => {
      const cells = row.map(tidy);
      const filled = cells.filter(Boolean);
      if (filled.length === 0) return "";
      const figures = filled.filter((cell) => cell.length <= LONGEST_FIGURE && /\d/.test(cell));
      const isData = figures.length * 2 > filled.length || filled.every((cell) => cell.length <= LONGEST_CELL && cell.split("\n").length <= MOST_ROWS_IN_CELL);
      if (filled.length === 1 || !isData) return filled.join("\n");
      return cells.map((cell) => cell.replace(/\s+/g, " ")).join("\t").trimEnd();
    })
    .filter(Boolean)
    .join("\n");
}

class Page {
  private readonly frames: Frame[] = [{ kind: "page", tag: "", out: "", across: 1 }];

  /** Where text goes: the innermost frame that holds any. */
  private get top(): Extract<Frame, { out: string }> {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const frame = this.frames[i];
      if (frame.kind !== "table") return frame;
    }
    throw new Error("The page itself is never closed.");
  }

  text(written: string, asIs: boolean) {
    const { top } = this;
    const words = unescaped(asIs ? written : written.replace(/[ \t\r\n\f]+/g, " "));
    top.out += !asIs && (top.out === "" || /\s$/.test(top.out)) ? words.replace(/^ /, "") : words;
  }

  breakRow() {
    this.top.out += "\n";
  }

  /** How long the text was when a term of a list of terms ended. */
  private term = -1;

  closeTerm() {
    this.term = this.top.out.trimEnd().length;
  }

  /** "Your PO" and the 4471 behind it are one row. */
  openMeaning() {
    const { top } = this;
    const written = top.out.trimEnd();
    if (written === "" || written.length !== this.term) return this.startRow(false);
    top.out = `${written}${written.endsWith(":") ? " " : ": "}`;
    this.term = -1;
  }

  startRow(spaced: boolean) {
    const { top } = this;
    if (top.out === "") return;
    if (!top.out.endsWith("\n")) top.out += "\n";
    if (spaced && !top.out.endsWith("\n\n")) top.out += "\n";
  }

  open(frame: Frame) {
    if (this.frames.length < 400) this.frames.push(frame);
  }

  private table(): Extract<Frame, { kind: "table" }> | null {
    const frame = this.frames.findLast((f) => f.kind === "table");
    return frame?.kind === "table" ? frame : null;
  }

  /** Whether a cell or row of the innermost table is still open. */
  private closeInside() {
    while (this.frames.length > 1 && this.frames[this.frames.length - 1].kind !== "table") this.pop();
  }

  openRow() {
    const table = this.table();
    if (!table) return;
    this.closeInside();
    if (table.row) table.rows.push(table.row);
    table.row = [];
  }

  closeRow() {
    const table = this.table();
    if (!table) return;
    this.closeInside();
    if (table.row) table.rows.push(table.row);
    table.row = null;
  }

  openCell(across: number) {
    const table = this.table();
    if (!table) return;
    this.closeInside();
    table.row ??= [];
    this.open({ kind: "cell", tag: "td", out: "", across: Math.min(20, Math.max(1, across || 1)) });
  }

  closeCell() {
    if (this.table()) this.closeInside();
  }

  closeTable() {
    if (!this.table()) return;
    this.closeRow();
    this.pop();
  }

  closeQuote() {
    if (this.frames.at(-1)?.kind === "quote") this.pop();
  }

  private pop() {
    const frame = this.frames.pop()!;
    if (frame.kind === "cell") {
      const table = this.table();
      table?.row?.push(frame.out, ...Array<string>(frame.across - 1).fill(""));
      return;
    }
    if (frame.kind === "table") {
      this.startRow(false);
      const text = tableText(frame.row ? [...frame.rows, frame.row] : frame.rows);
      if (text) this.top.out += `${text}\n`;
      return;
    }
    this.startRow(true);
    const quoted = tidy(frame.out);
    if (quoted) this.top.out += `${quoted.split("\n").map((row) => `> ${row}`).join("\n")}\n\n`;
  }

  finish(): string {
    while (this.frames.length > 1) this.pop();
    return tidy(this.top.out);
  }
}

/** Past everything up to the end tag of something nobody sees. */
function pastUnseen(html: string, from: number, name: string): number {
  const closing = new RegExp(`</${name}`, "gi");
  closing.lastIndex = from;
  const found = closing.exec(html);
  const end = found ? html.indexOf(">", found.index) : -1;
  return end < 0 ? html.length : end + 1;
}

export function htmlText(html: string): string {
  const page = new Page();
  let at = 0;
  let asIs = 0;
  /** Inside something with display:none, and how deep its own tag is nested. */
  let hidden: { name: string; depth: number } | null = null;
  while (at < html.length) {
    const open = html.indexOf("<", at);
    const text = html.slice(at, open < 0 ? html.length : open);
    if (text && !hidden) page.text(text, asIs > 0);
    if (open < 0) break;
    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html[open + 1] === "!" || html[open + 1] === "?") {
      const end = html.indexOf(">", open);
      at = end < 0 ? html.length : end + 1;
      continue;
    }
    const tag = tagAt(html, open);
    if (!tag) {
      if (!hidden) page.text("<", true);
      at = open + 1;
      continue;
    }
    at = tag.end;
    const { name, closes } = tag;
    if (hidden) {
      if (name === hidden.name) hidden.depth += closes ? -1 : 1;
      if (hidden.depth === 0) hidden = null;
      continue;
    }
    if (!closes && UNSEEN.has(name)) {
      at = pastUnseen(html, at, name);
      continue;
    }
    if (!closes && /^(?:div|span|td|p|table)$/.test(name) && /display\s{0,2}:\s{0,2}none/i.test(attribute(tag, "style"))) {
      hidden = { name, depth: 1 };
      continue;
    }
    if (name === "br") page.breakRow();
    else if (name === "tr") {
      if (closes) page.closeRow();
      else page.openRow();
    } else if (name === "td" || name === "th") {
      if (closes) page.closeCell();
      else page.openCell(Number(attribute(tag, "colspan")));
    } else if (name === "table") {
      if (closes) page.closeTable();
      else {
        page.startRow(false);
        page.open({ kind: "table", tag: name, rows: [], row: null });
      }
    } else if (name === "blockquote" && (closes || quotesMail(tag))) {
      if (closes) page.closeQuote();
      else page.open({ kind: "quote", tag: name, out: "", across: 1 });
    } else if (name === "dt" && closes) page.closeTerm();
    else if (name === "dd" && !closes) page.openMeaning();
    else if (BLOCKS.has(name)) {
      // Outlook writes every row as a paragraph without space around it.
      const flat = name === "p" && (/mso/i.test(attribute(tag, "class")) || /margin\s{0,2}:\s{0,2}0/i.test(attribute(tag, "style")));
      page.startRow(SPACED.has(name) && !flat && !closes);
      if (name === "li" && !closes) page.text("- ", true);
      if (name === "pre") asIs = Math.max(0, asIs + (closes ? -1 : 1));
    }
  }
  return page.finish();
}

/** Whether a page has a table with goods in it, and not only one that holds the layout together. */
export const hasDataTable = (text: string): boolean => text.split("\n").filter((row) => row.split("\t").filter((cell) => cell.trim()).length > 1).length > 1;

/**
 * Whether the HTML version of a message, as text, says what the plain one leaves out: a table
 * that fell apart in it, or most of the words or of the figures. "Open this in your browser" says nothing.
 */
export function saysMore(rich: string, plain: string): boolean {
  if (hasDataTable(rich) && !hasDataTable(plain)) return true;
  const wordsIn = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const said = new Set(wordsIn(plain));
  const isMostlyNew = (words: string[]) => words.filter((word) => !said.has(word)).length > words.length / 2;
  const words = wordsIn(rich);
  return isMostlyNew(words) || isMostlyNew(words.filter((word) => /\d/.test(word)));
}
