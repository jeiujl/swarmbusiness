import { mailAddresses } from "@/lib/engine/skips";
import type { TextRow } from "@/lib/engine/rows";
import type { Span } from "@/lib/types";

/**
 * Splits a mail thread into its messages, newest first the way mail programs
 * stack them, and reads who wrote each one.
 */

export interface Sender {
  name: string | null;
  email: string | null;
}

export interface Message {
  /** How it came to stand here. */
  kind: "top" | "older" | "forwarded";
  /** The rows that introduce it: From, Sent, "On Tuesday Mike wrote:". */
  header: TextRow[];
  body: TextRow[];
  from: Sender | null;
  to: string | null;
  subject: string | null;
  /** When it was sent, as written. */
  sent: string | null;
}

const FIELD =
  /^\*?(from|sent|to|cc|bcc|subject|date|reply-to|importance|priority|attachments?|de|para|asunto|enviado(?: el)?|fecha)\*?\s{0,3}:\*?/;
const FIELD_NAMES: Record<string, string> = { de: "from", para: "to", asunto: "subject", enviado: "sent", "enviado el": "sent", fecha: "sent", date: "sent" };
const DIVIDER = /^[-_=*\s]{0,40}(?:original message|forwarded message|begin forwarded message|mensaje original|mensaje reenviado|forwarded by\b.{0,80})[:\s]{0,3}[-_=*\s]{0,40}$/;
const RULE = /^[_-]{10,}$/;

const fieldOf = (row: TextRow): string | null => {
  const name = FIELD.exec(row.text)?.[1];
  return name ? (FIELD_NAMES[name] ?? name) : null;
};

/** "On Tue, Jan 12, 2027 at 9:14 AM Mike Torres <mike@torres.example> wrote:", on one row or two. */
function attributionAt(rows: TextRow[], i: number): number {
  if (!/^(?:on|el) /.test(rows[i].text) || rows[i].text.length > 200) return 0;
  if (/(?:wrote|escribio)\s?:$/.test(rows[i].text)) return 1;
  const next = rows[i + 1];
  return next && !next.opens && next.text.length < 120 && /(?:wrote|escribio)\s?:$/.test(next.text) ? 2 : 0;
}

/** How many rows at a position introduce a message, or 0. */
function headerAt(rows: TextRow[], i: number): { rows: number; forwarded: boolean } | null {
  const forwarded = /forward|reenviado/.test(rows[i].text) && DIVIDER.test(rows[i].text);
  const attribution = attributionAt(rows, i);
  if (attribution) return { rows: attribution, forwarded: false };
  const divided = DIVIDER.test(rows[i].text) || (RULE.test(rows[i].text) && fieldOf(rows[i + 1] ?? rows[i]) === "from");
  let j = divided ? i + 1 : i;
  const fields = new Set<string>();
  // A long To or Cc list wraps onto rows of its own.
  while (j < rows.length && j < i + 24) {
    const field = fieldOf(rows[j]);
    if (field) fields.add(field);
    else if (fields.size === 0 || rows[j].opens || !/[@;<]/.test(rows[j].text)) break;
    j++;
  }
  if (divided) return { rows: j - i, forwarded };
  return fields.size > 1 && (fields.has("from") || (i === 0 && fields.has("to"))) ? { rows: j - i, forwarded } : null;
}

/** "Mike Torres <mike@torres.example>", "mike@torres.example", "Torres, Mike". */
export function senderOf(raw: string): Sender | null {
  const [address] = mailAddresses(raw.toLowerCase());
  const email = address ? raw.slice(address.start, address.end).toLowerCase() : null;
  const words = (address ? raw.slice(0, address.start) : raw)
    .replace(/\[?mailto:?|[<>"\[\]()*]/gi, " ")
    .replace(/\s{1,40}/g, " ")
    .trim();
  const [last, first, ...more] = words.split(",").map((part) => part.trim());
  const turned = first && more.length === 0 && /^[\p{L}'-]{2,30}$/u.test(last) && /^[\p{L}'. -]{2,30}$/u.test(first);
  const name = turned ? `${first} ${last}` : words;
  return email || name ? { name: name || null, email } : null;
}

function readHeader(raw: string, message: Message) {
  for (const row of message.header) {
    const field = fieldOf(row);
    const written = raw.slice(row.start, row.end);
    if (!field) {
      const wrote = /^(?:on|el) (.{4,200})$/i.exec(written.replace(/\s{0,3}(?:wrote|escribi\S)\s?:$/i, ""));
      if (!wrote) continue;
      // Everything up to the clock or the year is the date. The rest is the person.
      const cut = /^.{0,60}?(?:\d{1,2}:\d{2}(?:\s?[ap]\.?m\.?)?|20\d{2})(?=[\s,]{1,3}(?!at\b|\d))[\s,]{0,3}/i.exec(wrote[1]);
      message.sent = cut?.[0].trim() ?? null;
      message.from = senderOf(wrote[1].slice(cut?.[0].length ?? 0));
      continue;
    }
    const value = written.slice(written.indexOf(":") + 1).replace(/^\*?\s{0,40}/, "").trim();
    if (field === "from") message.from = senderOf(value);
    if (field === "to") message.to ??= senderOf(value)?.email ?? null;
    if (field === "subject") message.subject ??= value || null;
    if (field === "sent") message.sent ??= value || null;
  }
}

function opened(raw: string, kind: Message["kind"], header: TextRow[] = []): Message {
  const message: Message = { kind, header, body: [], from: null, to: null, subject: null, sent: null };
  readHeader(raw, message);
  return message;
}

/** The messages of a document, the newest first. There is always at least one, unless there are no rows. */
export function splitMessages(raw: string, rows: TextRow[]): Message[] {
  const messages: Message[] = [];
  let depth = 0;
  for (let i = 0; i < rows.length; ) {
    const top = messages[0];
    const header = headerAt(rows, i);
    if (header) {
      const introduced = rows.slice(i, i + header.rows);
      if (!top) messages.push(opened(raw, "top", introduced));
      // A forward with nothing written above it is all there is.
      else if (messages.length === 1 && top.body.length === 0) messages[0] = opened(raw, "top", [...top.header, ...introduced]);
      else {
        const forwarded = header.forwarded || /^(?:fwd?|rv):/i.test(top.subject ?? "");
        messages.push(opened(raw, forwarded ? "forwarded" : "older", introduced));
      }
      depth = rows[i + header.rows]?.quoted ?? 0;
      i += header.rows;
      continue;
    }
    if (!top) messages.push(opened(raw, "top"));
    // Quoted text with no word about who wrote it.
    else if (rows[i].quoted > depth && messages[messages.length - 1].body.length > 0) messages.push(opened(raw, "older"));
    // Whoever answers below or between quoted rows is the newest writer.
    const writer = rows[i].quoted === 0 && depth > 0 ? messages[0] : messages[messages.length - 1];
    if (rows[i].quoted > 0 || writer !== messages[0]) depth = rows[i].quoted;
    writer.body.push(rows[i]);
    i++;
  }
  return messages;
}

export const spanOfRows = (rows: TextRow[]): Span => ({ start: rows[0].start, end: rows[rows.length - 1].end });
