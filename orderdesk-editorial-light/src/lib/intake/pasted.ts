import { pastedDoc } from "@/lib/documents";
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

export function readText(text: string, now: Date): SourceDoc {
  const doc = pastedDoc(text, now);
  if (looksLikeMail(text)) {
    // The source of a message, as "Show original" gives it.
    const mail = readMail(new TextEncoder().encode(text));
    if (mail.text) {
      return { ...doc, channel: "email", title: mail.subject ?? doc.title, from: mail.from, receivedAt: (mail.sent ?? now).toISOString(), text: mail.text };
    }
  }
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

/** A mail body and what came with it as one text, each file under its own name. */
export const mailText = (body: string, attachments: { filename: string; text: string }[]): string =>
  [body.trimEnd(), ...attachments.map(({ filename, text }) => `${filename}\n${text.trimEnd()}`.trimEnd())].filter(Boolean).join("\n\n");
