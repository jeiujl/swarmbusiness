/**
 * The rows that say what came along with a message. The intake writes them and the
 * engine knows them: the name of a file is never goods, and a file nobody could read
 * may hold the order, so somebody has to be told.
 */

/** In brackets, which hardly anybody types around a file. A name brings none of its own. */
const named = (name: string): string => name.replace(/[[\]\s]+/g, " ").trim().slice(0, 200) || "a file";

/** Stands above what a file says. */
export const fileRow = (name: string): string => `[Attached: ${named(name)}]`;

/** Stands in for a file that could not be read. */
export const unreadRow = (name: string, why?: string | null): string => `[Attached: ${named(name)}, not read${why ? `: ${why}` : ""}]`;

/** Stands in for a page of a file that was read. */
export const unreadPageRow = (page: number): string => `[Page ${page}, not read: ${A_PICTURE}]`;

/** Stands in for a picture in the text of a message. Most of them are logos. */
export const pictureRow = (name: string): string => `[Picture in the message: ${named(name)}]`;

export const A_PICTURE = "a picture";
export const A_SCAN = "a scan without text";

export interface FileNote {
  kind: "file" | "unread" | "picture";
  /** "po.xls" or "Page 2". */
  name: string;
  /** Where the name starts in the row. */
  at: number;
  /** "the old Excel format", as far as anybody knows. */
  why: string | null;
}

const ROW = /^\[(?:(attached|picture in the message): )?(.{1,200}?)(, not read(?:: ([^\]]{1,80}))?)?\]$/i;

/** What a row says about a file, or null when it is a row like any other. */
export function fileNoteIn(row: string): FileNote | null {
  const [, lead, name, unread, why = null] = ROW.exec(row) ?? [];
  if (!name || !(lead || (unread && /^page \d{1,4}$/i.test(name)))) return null;
  const kind = unread ? "unread" : lead.toLowerCase() === "attached" ? "file" : "picture";
  return { kind, name, at: lead ? lead.length + 3 : 1, why };
}
