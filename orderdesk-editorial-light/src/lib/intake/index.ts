import { pastedDoc } from "@/lib/documents";
import type { SourceDoc } from "@/lib/types";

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
      /** A picture of text: a connected server may be able to transcribe it. */
      scan: boolean;
    };

/**
 * STUB. The engine agent replaces this folder; the exports stay.
 *
 * Pasted text as a document. Reads the sender, subject and date from pasted
 * email headers when they are there.
 */
export const readText = (text: string, now: Date): SourceDoc => pastedDoc(text, now);

/** A dropped or chosen file as a document. Never throws: bad files come back as ok: false. */
export async function readDocument(file: File, now: Date): Promise<Intake> {
  return { ok: true, doc: { ...pastedDoc(await file.text(), now), origin: "file", title: file.name } };
}
