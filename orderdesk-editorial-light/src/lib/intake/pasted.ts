import { fileRow, pictureRow, unreadRow } from "@/lib/attached";
import { pastedDoc } from "@/lib/documents";
import { FILLER, isMarked, withoutMarks } from "@/lib/engine/markup";
import { htmlText } from "@/lib/intake/html";
import { dateIn, looksLikeMail, personIn, readMail } from "@/lib/intake/mail";
import type { SourceDoc } from "@/lib/types";

/** Pasted text as a document. Whoever pastes a whole message pastes its headers too. */

/** The first rows of a copied message: "From:", "Sent:", "To:", "Subject:", in any order and in two languages. */
const FIELD = /^[*\s]{0,3}(from|sent|date|to|cc|bcc|subject|reply-to|importance|de|enviado(?: el)?|fecha|para|asunto)[*\s]{0,3}:[*\s]{0,3}(.{0,900})$/i;
const NAMES: Record<string, string> = { sent: "date", de: "from", "enviado el": "date", enviado: "date", fecha: "date", para: "to", asunto: "subject" };
const MOST_FIELDS = 14;

function headersOnTop(text: string): Map<string, string> {
  const fields = new Map<string, string>();
  let read = 0;
  for (const line of text.slice(0, 12_000).split(/\r?\n/)) {
    if (!line.trim()) {
      if (fields.size > 0) break;
      continue;
    }
    const found = FIELD.exec(line);
    // A name may have run over onto the next row.
    if (!found && fields.size === 0) break;
    if (!found && ++read > 2) break;
    if (!found) continue;
    const name = found[1].toLowerCase();
    fields.set(NAMES[name] ?? name, found[2].trim());
    if (fields.size > MOST_FIELDS) break;
  }
  return fields;
}

/** A copy out of a web form or a ticket may bring its HTML along. Nobody wants to read that. */
function withoutHtml(text: string): string {
  if (/^\s{0,200}<(?:!doctype|html|head|body|table|div|dl)\b/i.test(text)) return htmlText(text);
  // Rows somebody typed, with a tag or a "&quot;" here and there, stay rows.
  return isMarked(text) ? withoutMarks(text).replaceAll(FILLER, "") : text;
}

export function readText(pasted: string, now: Date): SourceDoc {
  if (looksLikeMail(pasted)) {
    // The source of a message, as "Show original" gives it.
    const mail = readMail(new TextEncoder().encode(pasted));
    if (mail.text) {
      const doc = pastedDoc(pasted, now);
      // The files are in there as well, but opening them takes the saved message and not a paste.
      const files = mail.files.map(({ name, picture }): CameAlong => ({ filename: name, unread: { why: null, decoration: picture === "logo" } }));
      return { ...doc, channel: "email", title: mail.subject ?? doc.title, from: mail.from, receivedAt: (mail.sent ?? now).toISOString(), text: mailText(mail.text, files) };
    }
  }
  const text = withoutHtml(pasted);
  const doc = pastedDoc(text, now);
  const fields = headersOnTop(text);
  const from = fields.get("from");
  // "From: the warehouse" alone is not a header.
  if (!from || fields.size < 2) return doc;
  return {
    ...doc,
    channel: "email",
    title: fields.get("subject")?.trim() || doc.title,
    from: personIn(from.replace(/\[mailto:([^\]]{1,200})\]/i, "<$1>")),
    receivedAt: (dateIn(fields.get("date")) ?? now).toISOString(),
  };
}

/** A file that came with a message, with what is in it or the reason why nobody could read it. */
export type CameAlong =
  | { filename: string; text: string }
  /** Decoration is a picture in the message itself that looks like a logo. */
  | { filename: string; unread: { why: string | null; decoration?: boolean } };

function rowsOf(file: CameAlong): string {
  if ("text" in file) return `${fileRow(file.filename)}\n${file.text.trimEnd()}`;
  return file.unread.decoration ? pictureRow(file.filename) : unreadRow(file.filename, file.unread.why);
}

/** A mail body and what came with it as one text, each file under its own name. */
export const mailText = (body: string, files: CameAlong[]): string => [body.trimEnd(), ...files.map(rowsOf)].filter(Boolean).join("\n\n");
