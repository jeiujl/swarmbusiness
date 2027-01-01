import type { Span } from "@/lib/types";

/**
 * The rows that say what came along with a message. The intake writes them and the
 * engine knows them: the name of a file is never goods, and a file nobody could read
 * may hold the order, so somebody has to be told.
 */

/** In brackets, which hardly anybody types around a file. A name brings none of its own. */
const named = (name: string): string => name.replace(/[[\]\s]+/g, " ").trim().slice(0, 200) || "a file";

/** Stands above what a file says. */
export const fileRow = (name: string): string => `[Attached: ${named(name)}]`;

/** Stands above what is on one tab of a workbook, when there are more of them. */
export const tabRow = (name: string): string => `[Tab: ${named(name)}]`;

/** Stands in for a file that could not be read. */
export const unreadRow = (name: string, why?: string | null): string => `[Attached: ${named(name)}, not read${why ? `: ${why}` : ""}]`;

/** Stands in for a tab that was left out. */
export const unreadTabRow = (name: string, why: string): string => `[Tab: ${named(name)}, not read: ${why}]`;

/** Stands in for a page of a file that was read. */
export const unreadPageRow = (page: number): string => `[Page ${page}, not read: ${A_PICTURE}]`;

/** Stands in for a picture in the text of a message. Most of them are logos. */
export const pictureRow = (name: string): string => `[Picture in the message: ${named(name)}]`;

export const A_PICTURE = "a picture";
export const A_SCAN = "a scan without text";

export interface FileNote {
  kind: "file" | "tab" | "unread" | "picture";
  /** "po.xls" or "Page 2". */
  name: string;
  /** Where the name starts in the row. */
  at: number;
  /** "the old Excel format", as far as anybody knows. */
  why: string | null;
  /** It is one tab of a workbook, read or not. */
  isTab: boolean;
}

const ROW = /^\[(?:(attached|tab|picture in the message): )?(.{1,200}?)(, not read(?:: ([^\]]{1,80}))?)?\]$/i;
const KINDS: Record<string, FileNote["kind"]> = { attached: "file", tab: "tab" };

/** The rows of a text that stand in for a file nobody could read. */
export const unreadRowsIn = (text: string): Span[] =>
  [...text.matchAll(/^\[.+\](?=\s*$)/gm)].flatMap(({ index, 0: row }) => (fileNoteIn(row)?.kind === "unread" ? [{ start: index, end: index + row.length }] : []));

const isPage = (name: string) => /^page \d{1,4}$/i.test(name);

/**
 * The text with room for what a file says, right below its name, and at the place
 * where it goes. A page belongs to the file it stands in, so its row makes way.
 */
export function roomFor(text: string, row: Span): { text: string; at: number; name: string } {
  const { name, isTab } = fileNoteIn(text.slice(row.start, row.end))!;
  const head = text.slice(0, row.start) + (isPage(name) ? "" : `${isTab ? tabRow(name) : fileRow(name)}\n`);
  return { text: head + text.slice(row.end), at: head.length, name };
}

/** What a row says about a file, or null when it is a row like any other. */
export function fileNoteIn(row: string): FileNote | null {
  const [, lead, name, unread, why = null] = ROW.exec(row) ?? [];
  if (!name || !(lead || (unread && isPage(name)))) return null;
  const called = (lead ?? "").toLowerCase();
  return { kind: unread ? "unread" : (KINDS[called] ?? "picture"), name, at: lead ? lead.length + 3 : 1, why, isTab: called === "tab" };
}
