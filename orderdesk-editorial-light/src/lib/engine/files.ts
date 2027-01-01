import { A_PICTURE, A_SCAN, fileNoteIn, type FileNote } from "@/lib/attached";
import { layOut, type Ignored, type Section } from "@/lib/engine/layout";
import type { Draft, LineFinder } from "@/lib/engine/lines";
import { spanOfRows } from "@/lib/engine/messages";
import { paperIn, paperNamed, type Paper } from "@/lib/engine/papers";
import { IN_FILE, IN_PICTURE } from "@/lib/engine/pointers";
import type { Request } from "@/lib/engine/request";
import type { RowTests } from "@/lib/engine/row-tests";
import type { TextRow } from "@/lib/engine/rows";
import type { Reader } from "@/lib/engine/tokens";
import { plural } from "@/lib/format";
import type { Remark, RemarkTopic, Span } from "@/lib/types";

/** The files that came with a message: what was in them, and what nobody could read. */

export interface Unread {
  row: TextRow;
  note: FileNote;
  /** It was read, and is a paper that holds no order. */
  paper?: Paper["topic"];
  /** What stands on a tab, to see later on whether there were goods on it. */
  holds?: TextRow[];
}

/**
 * Lays out a message with its files. They stand below everything else, and what is in
 * them belongs to the newest message all the same, however many older ones it quotes.
 */
export function layOutWithFiles(raw: string, rows: TextRow[], tests: RowTests, sender: string | null): { sections: Section[]; unread: Unread[] } {
  const unread: Unread[] = [];
  const message: TextRow[] = [];
  const files: { titles: TextRow[]; note: FileNote; rows: TextRow[] }[] = [];
  for (const row of rows) {
    const note = row.quoted === 0 && row.text.startsWith("[") ? fileNoteIn(raw.slice(row.start, row.end)) : null;
    const last = files.at(-1);
    // The first tab stands right below the name of its workbook.
    if (note?.kind === "tab" && last?.note.kind === "file" && last.rows.length === 0) [last.titles, last.note] = [[...last.titles, row], note];
    else if (note?.kind === "file" || note?.kind === "tab") files.push({ titles: [row], note, rows: [] });
    else if (note) unread.push({ row, note });
    else (last?.rows ?? message).push(row);
  }

  const sections = layOut(raw, message, tests, sender);
  const hasGoods = message.some((row) => tests.isItem(row));
  const papers: Ignored[] = [];
  for (const { titles, note, rows: holds } of files) {
    const title = titles[titles.length - 1];
    // Its name, and nothing in it.
    if (holds.length === 0) {
      unread.push({ row: title, note, holds });
      continue;
    }
    const paper = paperIn(note.name, holds.map(({ text }) => text), { hasGoods, counts: () => holds.some((row) => tests.isItem(row, true)) });
    if (paper) {
      unread.push({ row: title, note, paper: paper.topic });
      papers.push({ ...spanOfRows(holds), reason: paper.reason });
      continue;
    }
    if (note.kind === "tab") unread.push({ row: title, note, holds });
    const [first, ...older] = layOut(raw, holds, tests, null);
    // Its name may give the PO number. It is no goods: see skips.ts.
    const request = [...titles, ...(first?.request ?? [])];
    const [top] = sections;
    if (top) sections[0] = { ...top, request: [...top.request, ...request], aside: [...top.aside, ...(first?.aside ?? [])] };
    else sections.push(first ? { ...first, request } : layOut(raw, titles, tests, sender)[0]);
    sections.push(...older);
  }
  if (papers.length > 0) {
    const [top = { ...layOut(raw, files[0].titles, tests, sender)[0], request: [] }, ...older] = sections;
    return { sections: [{ ...top, aside: [...top.aside, ...papers] }, ...older], unread };
  }
  return { sections, unread };
}

/** What a file that nobody could read is about when it holds no order, or null when it may. */
const besides = ({ kind, name }: FileNote, hasGoods: boolean): RemarkTopic | null => (kind === "picture" ? "goods" : paperNamed(name, hasGoods));

/** "Ignore the first file", "only quote the second sheet": which one that is, a person has to see. */
const WHICH_FILE =
  /\b(?:(?:ignore|disregard|skip|forget|scratch|(?:don'?t|do not) (?:use|quote|need|look at)|(?:only|just) (?:use|quote|need|want|price|read|go by)|use only|go by)\b[^.;!?]{0,30}\b(?:files?|attachments?|pdfs?|spreadsheets?|sheets?|pages?|pictures?|photos?|excel|csv)|(?:first|second|third|last|other|old(?:er)?|new(?:er)?) (?:file|attachment|pdf|spreadsheet|sheet|page|one attached) (?:is|was) (?:old|wrong|outdated|the (?:old|wrong|right|new)|superseded|void|no good|a mistake))\b/;

/** Those words, when some of the order stands in a file. */
export function whichFile(rows: TextRow[], lines: Span[]): Span | null {
  const file = rows.find(({ text }) => text.startsWith("[") && /^\[(?:attached|picture in the message):/.test(text));
  if (!file || !lines.some(({ start }) => start > file.start)) return null;
  for (const row of rows) {
    const found = row.start < file.start ? WHICH_FILE.exec(row.text) : null;
    if (found) return { start: row.start + found.index, end: row.start + found.index + found[0].length };
  }
  return null;
}

/** "Everything on the attached sheet", once the sheet has been read. */
export const isInFile = (words: string, { start }: Span, rows: TextRow[], lines: Span[]): boolean =>
  /\b(?:attach\w*|enclosed|sheet|spreadsheet|file|pdf|excel|csv)\b/.test(words) &&
  /\b(?:everything|all|rest|items?|stuff|what|whats|what's|per|see|list|it|that|those|these)\b/.test(words) &&
  rows.some((row) => row.start > start && /^\[attached:/.test(row.text) && lines.some((line) => line.start > row.start));

const isPage = ({ name }: FileNote) => /^page \d+$/i.test(name);
const isPhoto = (note: FileNote) => note.why === A_PICTURE && !isPage(note);
const answers = (riddle: string | null, { why }: FileNote) => riddle === IN_FILE || (riddle === IN_PICTURE && (why === A_PICTURE || why === A_SCAN));

function couldNotRead(first: FileNote, more: number, pointedAt: boolean): string {
  const name = isPage(first) ? first.name.toLowerCase() : first.name;
  const what = more > 0 ? `${name} and ${plural(more, "more picture")}` : `${name}${first.why ? `, ${first.why}` : ""}`;
  const where = `${isPage(first) ? "on" : "in"} ${more === 0 ? "it" : pointedAt ? "one of them" : "them"}`;
  const holds = pointedAt ? "What they want is" : isPage(first) ? "Part of the order may be" : "The order may be";
  return `We could not read ${what}. ${holds} ${where}.`;
}

/** Tabs that hold something else than the order, going by their names: how to fill it in, what was bought before, what things cost. */
const inName = (...words: string[]) => new RegExp(`(?<![a-z])(?:${words.join("|")})(?![a-z])`);
const HARDLY_ORDERS = inName("notes?", "examples?", "samples?", "instructions?", "help", "read ?me", "legend", "template", "old", "archived?", "history", "previous", "prior", "last (?:order|year|month|time)", "catalogu?e?", "prices", "price ?(?:list|book|sheet)", "do not (?:use|order)");

/** More goods than this on one tab, and a count for none of them, are a price list before they are an order. */
const FEW = 3;

const isCounted = ({ riddle, shared, piece }: Draft) => riddle === null && (shared ?? piece.reading).qty !== null;

/** What a tab has to do with the order. ask makes a line of its name. */
function lookOver({ row: { start, end }, note: { name }, holds = [] }: Unread, drafts: Draft[], ask: (riddle: string) => Draft[]): Pick<Request, "drafts" | "ignored"> {
  const here = drafts.filter(({ piece }) => piece.ranges.some(([from]) => from >= holds[0].from && from < holds[holds.length - 1].to));
  if (here.length === 0) return { drafts, ignored: [{ start, end, reason: "A tab without goods" }] };
  if (here.length > FEW && !here.some(isCounted) && drafts.some(isCounted)) {
    const asked = ask(`They do not say how many of the ${here.length} items on the tab “${name}” they want.`);
    const others = drafts.filter((draft) => !here.includes(draft));
    if (asked.length > 0) return { drafts: [...others, ...asked], ignored: [{ ...spanOfRows(holds), reason: "Goods without a quantity" }] };
  }
  if (HARDLY_ORDERS.test(name.toLowerCase().replace(/[^a-z\d]+/g, " "))) {
    for (const draft of here) draft.changed ??= `This is on the tab “${name}”. Do they want it?`;
  }
  return { drafts, ignored: [] };
}

/** A line of the name of a file or a tab, for a question about what is in it. */
function lineOfName({ row, note }: Unread, riddle: string, finder: LineFinder, reader: Reader): Draft[] {
  const name = { start: row.start + note.at, end: row.start + note.at + note.name.length };
  const within = (at: number) => reader.atoms[at].start >= name.start && reader.atoms[at].end <= name.end;
  const atoms = Array.from({ length: row.to - row.from }, (_, i) => row.from + i).filter(within);
  return atoms.length > 0 ? [finder.pointer([atoms[0], atoms[atoms.length - 1] + 1], riddle)] : [];
}

/** Asks about every file nobody could read, unless it is one that never holds an order. Those only go with the message. */
export function askAbout(request: Request, files: Unread[], finder: LineFinder, reader: Reader): Request & { beside: Remark[] } {
  const hasGoods = request.drafts.some(({ riddle }) => riddle === null);
  let drafts = [...request.drafts];
  const ignored: Ignored[] = [...request.ignored];
  const beside: Remark[] = [];
  const groups: Unread[][] = [];
  const setAside = ({ row: { start, end } }: Unread, reason: string) => ignored.push({ start, end, reason });
  const isReadTab = ({ note, holds = [] }: Unread) => note.kind === "tab" && holds.length > 0;
  for (const tab of files.filter(isReadTab)) {
    const settled = lookOver(tab, drafts, (riddle) => lineOfName(tab, riddle, finder, reader));
    drafts = settled.drafts;
    ignored.push(...settled.ignored);
  }
  for (const one of files.filter((file) => !isReadTab(file))) {
    const topic = one.paper ?? besides(one.note, hasGoods);
    const last = groups.at(-1);
    // Six logos under a message are one thing to look at, and six photos of a job are one question.
    if (topic === "goods" && beside.some((other) => other.topic === topic)) setAside(one, "Another picture in the message");
    else if (topic) beside.push({ start: one.row.start + 1, end: one.row.end - 1, topic });
    else if (last && isPhoto(last[0].note) && isPhoto(one.note)) last.push(one);
    else groups.push([one]);
  }

  for (const [first, ...more] of groups) {
    for (const one of more) setAside(one, "Another picture we could not read");
    // "2 of the one in the photo", and that is the photo.
    const pointing = drafts.findIndex(({ riddle }) => answers(riddle, first.note));
    const riddle = couldNotRead(first.note, more.length, pointing >= 0);
    if (pointing >= 0) drafts[pointing] = { ...drafts[pointing], riddle };
    else drafts.push(...lineOfName(first, riddle, finder, reader));
  }
  return { ...request, drafts, ignored: ignored.sort((a, b) => a.start - b.start), beside };
}
