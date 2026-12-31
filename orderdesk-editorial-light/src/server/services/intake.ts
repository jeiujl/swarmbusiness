import { readDocument } from "@/lib/intake";
import { sayTooLong } from "@/lib/too-long";
import type { SourceDoc } from "@/lib/types";
import { oneLine, storable } from "@/server/api/schemas";
import { missingFor } from "@/server/env";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { pictureType, transcribe } from "@/server/outbound/transcribe";

/** Turning what comes in into a document. src/lib/intake does the reading, the same as in the browser. */

/** Longer than any request a person would write, and short enough to answer quickly. */
export const MOST_CHARACTERS = 500_000;

/** Ready to store: with an id of ours, and without the characters a database refuses. */
export function filed(doc: SourceDoc, change: Partial<SourceDoc> = {}): SourceDoc {
  const { from, attachment, title, text, ...rest } = { ...doc, ...change };
  const clean = storable(text);
  if (!clean.trim()) throw new ApiProblem("document-unreadable", "There is no text in it.");
  if (clean.length > MOST_CHARACTERS) {
    const most = MOST_CHARACTERS.toLocaleString("en-US");
    throw new ApiProblem("too-large", `The text is longer than ${most} characters.`);
  }
  return {
    ...rest,
    id: newId("doc"),
    title: oneLine(storable(title)).slice(0, 400) || "Untitled",
    text: clean,
    from: from && {
      name: storable(from.name),
      ...(from.email ? { email: storable(from.email) } : {}),
    },
    ...(attachment
      ? {
          attachment: {
            filename: storable(attachment.filename),
            kind: attachment.kind,
            ...(attachment.cover ? { cover: storable(attachment.cover) } : {}),
          },
        }
      : {}),
  };
}

/** Turns away what nobody could go through as one order. Mail is taken in all the same, see fileDocument. */
export function checkLength(lines: number) {
  const refused = sayTooLong(lines);
  if (refused) throw new ApiProblem("too-large", refused);
}

export type ReadFile =
  | { ok: true; doc: SourceDoc; scan: boolean }
  /** brief is what the file is, in a few words, as far as that is the reason. problem is what the service for scans made of it. */
  | { ok: false; reason: string; brief: string | null; scan: boolean; problem?: ApiProblem };

/** Reads a file. A picture of text goes to the transcription service, when one is connected. */
export async function readFile(file: File, receivedAt: Date, signal?: AbortSignal): Promise<ReadFile> {
  const intake = await readDocument(file, receivedAt);
  if (intake.ok) return { ok: true, doc: intake.doc, scan: false };
  const { title, help, brief = null, scan } = intake;
  const refused = { ok: false as const, reason: `${title} ${help}`, brief, scan };
  if (!scan || missingFor("transcription").length > 0) return refused;

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = pictureType(bytes);
  if (!type) return refused;
  try {
    const text = await transcribe(bytes, type, signal);
    return {
      ok: true,
      scan: true,
      doc: {
        id: "",
        origin: "file",
        channel: "pdf",
        title: file.name,
        from: null,
        receivedAt: receivedAt.toISOString(),
        text,
        attachment: { filename: file.name, kind: "scan" },
      },
    };
  } catch (error) {
    if (error instanceof ApiProblem) return { ...refused, reason: error.detail, problem: error };
    throw error;
  }
}
