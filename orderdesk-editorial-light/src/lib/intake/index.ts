import type { SourceDoc } from "@/lib/types";

/**
 * Turns whatever someone brings into a document the engine can read: pasted
 * text, mail, PDFs, spreadsheets, Word files. It all happens where it is
 * called, in the browser or in the API, and nothing is sent anywhere.
 */

export { mailText, readText } from "@/lib/intake/pasted";

/** For the file picker. Also what we promise to read. */
export const ACCEPT = ".pdf,.eml,.txt,.csv,.tsv,.xlsx,.docx,.html,.htm,.png,.jpg,.jpeg";

export type Intake =
  | { ok: true; doc: SourceDoc }
  | {
      ok: false;
      /** What went wrong, in one sentence. */
      title: string;
      /** What to do instead, in one sentence. */
      help: string;
      /** What it is instead, for the row that stands in for it: "the old Excel format". */
      brief?: string | null;
      /** A picture of text: a connected server may be able to transcribe it. */
      scan: boolean;
    };

const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;

/** A dropped or chosen file as a document. Never throws: bad files come back as ok: false. */
export async function readDocument(file: File, now: Date): Promise<Intake> {
  try {
    const { isRefusal, MOST_BYTES, MOST_CHARACTERS, readFile } = await import("@/lib/intake/files");
    if (file.size > MOST_BYTES) {
      return {
        ok: false, scan: false, brief: `larger than ${megabytes(MOST_BYTES)}`,
        title: `This file is ${megabytes(file.size)}. The limit is ${megabytes(MOST_BYTES)}.`,
        help: "Send only the pages with the order on them, or paste the text here.",
      };
    }
    const read = await readFile(new Uint8Array(await file.arrayBuffer()), file.name);
    if (isRefusal(read)) return { ok: false, ...read };
    const { text, mail, pages } = read;
    if (!text.trim()) return { ok: false, scan: false, brief: "a file without text", title: "There is no text in this file.", help: "Paste or type the request instead." };
    if (text.length > MOST_CHARACTERS) {
      return {
        ok: false, scan: false, brief: "too long to read",
        title: `This file holds more than ${MOST_CHARACTERS.toLocaleString("en-US")} characters.`,
        help: "Send only the part with the order in it.",
      };
    }
    return {
      ok: true,
      doc: {
        id: `file-${now.getTime()}`,
        origin: "file",
        channel: mail ? "email" : pages ? "pdf" : "text",
        title: mail ? (mail.subject ?? "No subject") : file.name,
        from: mail?.from ?? null,
        receivedAt: (mail?.sent ?? now).toISOString(),
        text,
        ...(mail ? {} : { attachment: { filename: file.name, kind: "digital" as const } }),
      },
    };
  } catch {
    return { ok: false, scan: false, title: "This file could not be opened.", help: "It may be damaged. Open it yourself and paste the text here." };
  }
}

/** The rows of a spreadsheet, cells as they show on screen. Null when it cannot be opened. */
export async function readSheet(file: File): Promise<string[][] | null> {
  try {
    const { sheetRows } = await import("@/lib/intake/files");
    return await sheetRows(new Uint8Array(await file.arrayBuffer()));
  } catch {
    return null;
  }
}
