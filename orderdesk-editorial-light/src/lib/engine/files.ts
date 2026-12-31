import { A_PICTURE, A_SCAN, fileNoteIn, type FileNote } from "@/lib/attached";
import { layOut, type Ignored, type Section } from "@/lib/engine/layout";
import type { LineFinder } from "@/lib/engine/lines";
import { IN_FILE, IN_PICTURE } from "@/lib/engine/pointers";
import type { Request } from "@/lib/engine/request";
import type { RowTests } from "@/lib/engine/row-tests";
import type { TextRow } from "@/lib/engine/rows";
import type { Reader } from "@/lib/engine/tokens";
import { plural } from "@/lib/format";
import type { Remark, RemarkTopic } from "@/lib/types";

/** The files that came with a message: what was in them, and what nobody could read. */

export interface Unread {
  row: TextRow;
  note: FileNote;
}

/**
 * Lays out a message with its files. They stand below everything else, and what is in
 * them belongs to the newest message all the same, however many older ones it quotes.
 */
export function layOutWithFiles(raw: string, rows: TextRow[], tests: RowTests, sender: string | null): { sections: Section[]; unread: Unread[] } {
  const unread: Unread[] = [];
  const message: TextRow[] = [];
  const files: { title: TextRow; note: FileNote; rows: TextRow[] }[] = [];
  for (const row of rows) {
    const note = row.quoted === 0 && row.text.startsWith("[") ? fileNoteIn(raw.slice(row.start, row.end)) : null;
    if (note?.kind === "file") files.push({ title: row, note, rows: [] });
    else if (note) unread.push({ row, note });
    else (files.at(-1)?.rows ?? message).push(row);
  }

  const sections = layOut(raw, message, tests, sender);
  for (const file of files) {
    // Its name, and nothing in it.
    if (file.rows.length === 0) {
      unread.push({ row: file.title, note: file.note });
      continue;
    }
    const [first, ...older] = layOut(raw, file.rows, tests, null);
    // Its name may give the PO number. It is no goods: see skips.ts.
    const request = [file.title, ...(first?.request ?? [])];
    const [top] = sections;
    if (top) sections[0] = { ...top, request: [...top.request, ...request], aside: [...top.aside, ...(first?.aside ?? [])] };
    else sections.push(first ? { ...first, request } : layOut(raw, [file.title], tests, sender)[0]);
    sections.push(...older);
  }
  return { sections, unread };
}

/** The words of a file name. */
const inName = (...words: string[]) => new RegExp(`(?<![a-z])(?:${words.join("|")})(?![a-z])`);
const TAX = inName("tax", "exempt(?:ion)?", "resale");
/** Papers that go with many orders and never hold one. */
const PAPERS = inName("w ?9", "coi", "insurance", "cert(?:ificate)?s?", "credit app(?:lication)?", "licen[cs]e", "terms", "m?sds", "maps?", "directions", "logo", "signature", "banner");
/** They go with an order as well, unless nothing else says what is wanted. */
const DRAWINGS = inName("drawings?", "dwg", "dxf", "plans?", "submittals?", "(?:cut|data|spec) ?sheets?", "brochures?");

/** What a file that nobody could read is about when it holds no order, or null when it may. */
function besides({ kind, name }: FileNote, hasGoods: boolean): RemarkTopic | null {
  if (kind === "picture") return "goods";
  const words = name.toLowerCase().replace(/[^a-z\d]+/g, " ");
  if (TAX.test(words)) return "tax";
  return PAPERS.test(words) || (hasGoods && DRAWINGS.test(words)) ? "papers" : null;
}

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

/** Asks about every file nobody could read, unless it is one that never holds an order. Those only go with the message. */
export function askAbout(request: Request, unread: Unread[], finder: LineFinder, reader: Reader): Request & { beside: Remark[] } {
  const hasGoods = request.drafts.some(({ riddle }) => riddle === null);
  const drafts = [...request.drafts];
  const ignored: Ignored[] = [...request.ignored];
  const beside: Remark[] = [];
  const groups: Unread[][] = [];
  const setAside = ({ row: { start, end } }: Unread, reason: string) => ignored.push({ start, end, reason });
  for (const one of unread) {
    const topic = besides(one.note, hasGoods);
    const last = groups.at(-1);
    // Six logos under a message are one thing to look at, and six photos of a job are one question.
    if (topic === "goods" && beside.some((other) => other.topic === topic)) setAside(one, "Another picture in the message");
    else if (topic) beside.push({ start: one.row.start + 1, end: one.row.end - 1, topic });
    else if (last && isPhoto(last[0].note) && isPhoto(one.note)) last.push(one);
    else groups.push([one]);
  }

  for (const [first, ...more] of groups) {
    for (const one of more) setAside(one, "Another picture we could not read");
    const { row, note } = first;
    // "2 of the one in the photo", and that is the photo.
    const pointing = drafts.findIndex(({ riddle }) => answers(riddle, note));
    const riddle = couldNotRead(note, more.length, pointing >= 0);
    if (pointing >= 0) drafts[pointing] = { ...drafts[pointing], riddle };
    else {
      const name = { start: row.start + note.at, end: row.start + note.at + note.name.length };
      const within = (at: number) => reader.atoms[at].start >= name.start && reader.atoms[at].end <= name.end;
      const atoms = Array.from({ length: row.to - row.from }, (_, i) => row.from + i).filter(within);
      if (atoms.length > 0) drafts.push(finder.pointer([atoms[0], atoms[atoms.length - 1] + 1], riddle));
    }
  }
  return { ...request, drafts, ignored: ignored.sort((a, b) => a.start - b.start), beside };
}
