import { base64 } from "@/lib/export/html-fonts";

/**
 * Writes an .eml file: a finished mail that opens in the rep's own mail program
 * as a draft, attachment and all, and is sent from there. No From line, so it
 * goes out from whichever address they use.
 */

export interface Attachment {
  filename: string;
  type: string;
  data: Uint8Array;
}

export interface Draft {
  to: string[];
  subject: string;
  text: string;
  html: string;
  attachments: Attachment[];
}

const utf8 = (text: string) => new TextEncoder().encode(text);

/** Mail lines stay under 78 characters. */
const folded = (encoded: string): string => encoded.replace(/.{76}(?=.)/g, "$&\r\n");

/** Anything outside plain ASCII in a header has to be wrapped and encoded, in short pieces. */
function headerText(text: string): string {
  const oneLine = text.replace(/[\r\n]+/g, " ");
  if (/^[ -~]*$/.test(oneLine)) return oneLine;
  const pieces: string[] = [];
  let piece = "";
  for (const ch of oneLine) {
    if (utf8(piece + ch).length > 42) {
      pieces.push(piece);
      piece = "";
    }
    piece += ch;
  }
  return [...pieces, piece].map((part) => `=?UTF-8?B?${base64(utf8(part))}?=`).join("\r\n ");
}

const address = (value: string): string => value.replace(/[^\w.@+-]/g, "");

/** The attachment's name. One with accents goes in the encoded form that mail programs agreed on. */
function fileName(filename: string): string {
  if (/^[ -~]*$/.test(filename)) return `filename="${filename.replace(/["\\]/g, "")}"`;
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `filename*=UTF-8''${encoded}`;
}

const part = (headers: string[], data: Uint8Array): string =>
  [...headers, "Content-Transfer-Encoding: base64", "", folded(base64(data))].join("\r\n");

/** key makes the message id and the boundaries unique: the quote number and revision will do. */
export function eml({ to, subject, text, html, attachments }: Draft, key: string, at = new Date()): string {
  const id = `${key.replace(/[^\w-]/g, "")}.${at.getTime().toString(36)}`;
  // Base64 has no underscore, so these can never turn up inside a part.
  const mixed = `=_mixed_${id}`;
  const body = `=_body_${id}`;
  return [
    "X-Unsent: 1",
    `Message-ID: <${id}@orderdesk.invalid>`,
    `Date: ${at.toUTCString().replace("GMT", "+0000")}`,
    ...(to.length > 0 ? [`To: ${to.map(address).join(", ")}`] : []),
    `Subject: ${headerText(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${mixed}"`,
    "",
    `--${mixed}`,
    `Content-Type: multipart/alternative; boundary="${body}"`,
    "",
    `--${body}`,
    part(["Content-Type: text/plain; charset=utf-8"], utf8(text.replace(/\r?\n/g, "\r\n"))),
    `--${body}`,
    part(["Content-Type: text/html; charset=utf-8"], utf8(html)),
    `--${body}--`,
    ...attachments.flatMap(({ filename, type, data }) => [
      `--${mixed}`,
      part(
        [`Content-Type: ${type}`, `Content-Disposition: attachment; ${fileName(filename)}`],
        data,
      ),
    ]),
    `--${mixed}--`,
    "",
  ].join("\r\n");
}
