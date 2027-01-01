import { decodeText } from "@/lib/csv";

/** The codes mail is wrapped in so that it survives the trip: headers, base64, quoted-printable, charsets. */

/** Bytes as a string with one character for each, so that text and files can be cut from the same message. */
export function binaryOf(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
}

export function bytesOf(binary: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64(text: string): string {
  const clean = text.replace(/[^a-z\d+/]/gi, "");
  try {
    return atob(clean.slice(0, clean.length - (clean.length % 4 === 1 ? 1 : 0)));
  } catch {
    return "";
  }
}

const quotedPrintable = (text: string): string =>
  text.replace(/[ \t]{1,200}(?=\r?\n)/g, "").replace(/=\r?\n/g, "").replace(/=([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

/** A body with its transfer coding taken off. */
export function decoded(body: string, coding: string): string {
  switch (coding.trim().toLowerCase()) {
    case "base64":
      // Some programs claim it and send the text as it is.
      return /^[a-z\d+/]+={0,2}\s*$/i.test(body.trimStart().split(/\r?\n/, 1)[0]) ? base64(body) : body;
    case "quoted-printable":
      return quotedPrintable(body);
    default:
      return body;
  }
}

/** Bytes as text in the charset they claim, or in the one they turn out to be in. */
export function inCharset(binary: string, charset: string): string {
  const bytes = bytesOf(binary);
  const label = charset.trim().toLowerCase();
  if (label && !/^(?:us-ascii|ascii|utf-?8|unknown.*)$/.test(label)) {
    try {
      return new TextDecoder(label).decode(bytes);
    } catch {
      // A label nobody knows says nothing.
    }
  }
  return decodeText(bytes);
}

/** "=?UTF-8?Q?Presupuesto_n=C2=BA_5?=" as what it says. */
export function headerText(raw: string): string {
  const plain = inCharset(raw, "utf-8");
  // A long word is cut in pieces with only white space between them, sometimes in the middle of a letter.
  return plain.replace(/=\?[^?\s]{1,60}\?[bq]\?[^?]{0,2000}\?=(?:\s{1,20}=\?[^?\s]{1,60}\?[bq]\?[^?]{0,2000}\?=){0,200}/gi, (run) => {
    let out = "";
    let pending = "";
    let charset = "";
    for (const [, label, coding, text] of run.matchAll(/=\?([^?\s]{1,60})\?([bq])\?([^?]{0,2000})\?=/gi)) {
      const name = label.replace(/\*.*$/, "").toLowerCase();
      if (name !== charset) {
        out += pending ? inCharset(pending, charset) : "";
        [pending, charset] = ["", name];
      }
      pending += coding.toLowerCase() === "b" ? base64(text) : quotedPrintable(text.replaceAll("_", " "));
    }
    return out + inCharset(pending, charset);
  });
}

/** Header names in lower case, and the first value of each with its folds taken out. */
export type Headers = Map<string, string>;

export function headersIn(raw: string): Headers {
  const headers: Headers = new Map();
  for (const line of raw.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const colon = line.indexOf(":");
    const name = line.slice(0, Math.max(0, colon)).trim().toLowerCase();
    if (name && !headers.has(name)) headers.set(name, line.slice(colon + 1).trim());
  }
  return headers;
}

/** Headers and body of a message or one of its parts. A part may start with its body right away. */
export function partOf(raw: string): { headers: Headers; body: string } {
  const bare = /^\r?\n/.exec(raw);
  if (bare) return { headers: new Map(), body: raw.slice(bare[0].length) };
  const end = /\r?\n[ \t]{0,5}\r?\n/.exec(raw);
  if (!end) return { headers: headersIn(raw), body: "" };
  return { headers: headersIn(raw.slice(0, end.index)), body: raw.slice(end.index + end[0].length) };
}

/** `text/plain; charset="utf-8"; name*=UTF-8''precios%20nuevos.pdf`, taken apart. */
export function fieldOf(value: string | undefined): { value: string; parameter: (name: string) => string } {
  const [main, ...rest] = (value ?? "").match(/(?:"(?:[^"\\]|\\.){0,2000}"|[^;"]){1,4000}/g) ?? [""];
  const parameters = new Map<string, string>();
  for (const one of rest) {
    const equals = one.indexOf("=");
    if (equals < 0) continue;
    const name = one.slice(0, equals).trim().toLowerCase();
    const written = one.slice(equals + 1).trim().replace(/^"([\s\S]*)"$/, "$1").replace(/\\(.)/g, "$1");
    parameters.set(name, written);
  }
  const parameter = (name: string): string => {
    const plain = parameters.get(name);
    if (plain !== undefined) return headerText(plain);
    // A long or foreign name comes in numbered pieces, each one percent-coded or not.
    const whole = parameters.get(`${name}*`);
    let text = whole ?? "";
    for (let i = 0; whole === undefined && i < 50; i++) {
      const piece = parameters.get(`${name}*${i}*`) ?? parameters.get(`${name}*${i}`);
      if (piece === undefined) break;
      text += piece;
    }
    const [, charset, coded] = /^([\w-]{0,40})'[^']{0,20}'([\s\S]*)$/.exec(text) ?? [null, "utf-8", text];
    return inCharset(coded!.replace(/%([\da-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), charset ?? "utf-8");
  };
  return { value: main.trim().toLowerCase(), parameter };
}

/** The parts between the boundary lines of a multipart body. */
export function partsIn(body: string, boundary: string): string[] {
  if (!boundary) return [];
  const parts: string[] = [];
  const mark = `--${boundary}`;
  let from = -1;
  for (let at = body.indexOf(mark); at >= 0; at = body.indexOf(mark, at + mark.length)) {
    if (at > 0 && body[at - 1] !== "\n") continue;
    if (from >= 0) parts.push(body.slice(from, at).replace(/\r?\n$/, ""));
    const after = at + mark.length;
    if (body.startsWith("--", after)) return parts;
    const end = body.indexOf("\n", after);
    if (end < 0) return parts;
    from = end + 1;
  }
  // Cut off on the way: what is there is still worth reading.
  if (from >= 0) parts.push(body.slice(from));
  return parts;
}
