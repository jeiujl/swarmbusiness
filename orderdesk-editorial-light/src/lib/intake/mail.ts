import { htmlText, saysMore } from "@/lib/intake/html";
import { binaryOf, bytesOf, decoded, fieldOf, headerText, inCharset, partOf, partsIn } from "@/lib/intake/mime";
import { pictureIn, shownIn, type Picture, type Shown } from "@/lib/intake/pictures";

/** Reads a mail message the way a mail program saves it: who, when, about what, the text and the files. */

export interface MailFile {
  name: string;
  type: string;
  bytes: Uint8Array<ArrayBuffer>;
  /** What a picture may be that stands in the message itself, as logos and pasted lists do. Null for every other file. */
  picture: Exclude<Picture, "ornament"> | null;
}

export interface Mail {
  from: { name: string; email?: string } | null;
  subject: string | null;
  sent: Date | null;
  text: string;
  files: MailFile[];
}

const DEEPEST = 12;

const ADDRESS = /[^\s<>"(),;:[\]]{1,80}@[^\s<>"(),;:[\]]{1,120}/;

/**
 * Where the first sender's address stands. Anybody can call himself by somebody else's address, as in
 * "mike@torres.example" <someone@elsewhere.example>, so the one in the brackets counts and never the one in the name.
 */
function addressIn(written: string): { at: number; email: string } | null {
  const blank = (name: string) => " ".repeat(name.length);
  const unquoted = written.replace(/"[^"]{0,300}"/g, blank).split(/(?<=>)\s{0,20}[,;]/, 1)[0];
  const open = unquoted.lastIndexOf("<");
  const found = [
    { from: open, text: open < 0 ? "" : unquoted.slice(open) },
    { from: 0, text: unquoted },
    { from: 0, text: written },
  ].map(({ from, text }) => ({ from, match: ADDRESS.exec(text) })).find(({ match }) => match);
  return found ? { at: found.from + found.match!.index, email: found.match![0].replace(/\.+$/, "").toLowerCase() } : null;
}

/** "Mike Torres <mike@torres.example>", "Torres, Mike <mike@...>", "mike@torres.example (Mike Torres)": the first one named. */
export function personIn(written: string): Mail["from"] {
  const address = addressIn(written);
  const email = address?.email;
  const before = (address ? written.slice(0, address.at) : written).replace(/["'<>]|\([^)]{0,100}\)/g, " ").replace(/\s+/g, " ").trim();
  const [last, first, ...more] = before.split(",").map((part) => part.trim());
  const name = first && more.length === 0 ? `${first} ${last}` : before;
  const note = /\(([^)]{1,100})\)/.exec(written)?.[1].trim();
  const called = name || note || email?.split("@")[0];
  return called ? { name: called, ...(email ? { email } : {}) } : null;
}

/** A date header, or null when it holds none. */
export function dateIn(written: string | null | undefined): Date | null {
  if (!written) return null;
  // "Tue, 12 Jan 2027 10:30:00 -0600 (CST)", "Tuesday, January 12, 2027 at 10:30 AM"
  const clean = written.replace(/\([^)]{0,40}\)/g, " ").replace(/\bat\b/gi, " ").replace(/(\d)\s?([ap])\.?m\b\.?/gi, "$1 $2m").replace(/\s+/g, " ").trim();
  const date = new Date(clean);
  const year = date.getFullYear();
  return Number.isNaN(year) || year < 1990 || year > 2100 ? null : date;
}

/** Rows a mail program broke at a fixed width, put back together (RFC 3676). */
function unflowed(text: string, glued: boolean): string {
  const out: string[] = [];
  let open = false;
  let depth = "";
  for (const line of text.split(/\r?\n/)) {
    const quotes = /^>*/.exec(line)![0];
    const written = line.slice(quotes.length).replace(/^ /, "");
    const signature = written === "-- ";
    const content = quotes ? `${quotes} ${written}` : written;
    if (open && quotes === depth && !signature) out[out.length - 1] += written;
    else out.push(content);
    depth = quotes;
    open = written.endsWith(" ") && !signature;
    if (open && glued) out[out.length - 1] = out[out.length - 1].slice(0, -1);
  }
  return out.join("\n");
}

const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf", "text/csv": "csv", "text/plain": "txt", "text/html": "html", "message/rfc822": "eml",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "image/jpeg": "jpg", "image/png": "png", "image/heic": "heic", "text/calendar": "ics",
};

interface Reading {
  texts: string[];
  files: MailFile[];
}

/** The plain version of a message, unless the other one says what it leaves out. */
function bestOf(versions: { type: string; read: Reading }[]): Reading {
  const withText = versions.filter(({ read }) => read.texts.some((text) => text.trim()));
  const plain = withText.find(({ type }) => type === "text/plain");
  const rich = withText.findLast(({ type }) => type !== "text/plain");
  const isLess = plain && rich && saysMore(rich.read.texts.join("\n"), plain.read.texts.join("\n"));
  const chosen = (isLess ? rich : (plain ?? rich)) ?? versions[0];
  return { texts: chosen?.read.texts ?? [], files: versions.flatMap(({ read }) => read.files) };
}

/** shown fills up on the way: the HTML of a message comes before its pictures. */
function read(raw: string, depth: number, shown: Shown): Reading & { type: string } {
  const { headers, body } = partOf(raw);
  const content = fieldOf(headers.get("content-type") ?? "text/plain");
  const disposition = fieldOf(headers.get("content-disposition"));
  const type = content.value || "text/plain";
  const nothing = { type, texts: [], files: [] };
  if (depth > DEEPEST) return nothing;

  if (type.startsWith("multipart/")) {
    const parts = partsIn(body, content.parameter("boundary")).map((part) => read(part, depth + 1, shown));
    // A boundary that never comes: the text is still there.
    if (parts.length === 0) return { type, texts: [inCharset(body, "")], files: [] };
    if (type === "multipart/alternative") return { type, ...bestOf(parts.map((part) => ({ type: part.type, read: part }))) };
    return { type, texts: parts.flatMap((part) => part.texts), files: parts.flatMap((part) => part.files) };
  }

  const plain = decoded(body, headers.get("content-transfer-encoding") ?? "");
  const name = disposition.parameter("filename") || content.parameter("name");
  const attached = disposition.value === "attachment" || (name !== "" && disposition.value !== "inline");
  if (type === "message/rfc822") {
    const inner = readMail(bytesOf(plain));
    return { type, texts: [forwarded(inner)], files: inner.files };
  }
  if (!attached && type === "text/plain") {
    const text = inCharset(plain, content.parameter("charset"));
    const flowed = content.parameter("format").toLowerCase() === "flowed";
    return { type, texts: [flowed ? unflowed(text, content.parameter("delsp").toLowerCase() === "yes") : text.replace(/\r\n?/g, "\n")], files: [] };
  }
  if (!attached && type === "text/html") {
    const html = inCharset(plain, content.parameter("charset"));
    shownIn(html).forEach((size, picture) => shown.set(picture, size));
    return { type, texts: [htmlText(html)], files: [] };
  }
  if (!attached && !name && !type.startsWith("application/") && !type.startsWith("image/")) return nothing;
  // Seals and business cards hold no order.
  if (/pkcs7|pgp-signature|vcard/.test(type) || /\.(?:p7[ms]|vcf)$/i.test(name)) return nothing;
  const extension = EXTENSIONS[type];
  const file = { name: name || `attachment${extension ? `.${extension}` : ""}`, type, bytes: bytesOf(plain) };
  const id = (headers.get("content-id") ?? "").replace(/[<>\s]/g, "");
  const isInside = type.startsWith("image/") && (disposition.value !== "attachment" || shown.has(id));
  const picture = isInside ? pictureIn(file.name, file.bytes, shown.get(id)) : null;
  return picture === "ornament" ? nothing : { type, texts: [], files: [{ ...file, picture }] };
}

/** A message that came attached to another, with the few header rows a person would want to see. */
const forwarded = (mail: Mail): string =>
  [
    "---------- Forwarded message ---------",
    ...(mail.from ? [`From: ${mail.from.name}${mail.from.email ? ` <${mail.from.email}>` : ""}`] : []),
    ...(mail.sent ? [`Date: ${mail.sent.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}`] : []),
    `Subject: ${mail.subject ?? ""}`,
    "",
    mail.text,
  ].join("\n");

export function readMail(bytes: Uint8Array): Mail {
  const binary = binaryOf(bytes);
  // Mailbox files start each message with a "From " row that is no header.
  const raw = (binary.includes("\n") ? binary : binary.replaceAll("\r", "\n")).replace(/^\s{1,200}/, "").replace(/^From [^\n]{0,300}\n/, "");
  const { headers } = partOf(raw);
  const { texts, files } = read(raw, 0, new Map());
  const subject = headerText(headers.get("subject") ?? "").replace(/\s+/g, " ").trim();
  return {
    from: personIn(headerText(headers.get("from") ?? "")),
    subject: subject || null,
    sent: dateIn(headers.get("date")),
    text: texts.map((text) => text.trim()).filter(Boolean).join("\n\n"),
    files,
  };
}

const headIn = (start: string) => start.slice(0, 20_000).replace(/^\s+/, "").split(/\r?\n\r?\n|\r\r/, 1)[0];

/** Whether some text is a whole message with its headers, as "Show original" gives it. */
export const looksLikeMail = (start: string): boolean => {
  const head = headIn(start);
  return /^from:/im.test(head) && /^(?:mime-version|message-id|received|content-type|return-path|x-[a-z-]{2,40}):/im.test(head) && /^[!-9;-~]{1,60}:/.test(head);
};

/** Whether a saved message starts with its headers. Some programs save the words only. */
export const hasHeaders = (start: string): boolean => {
  const head = headIn(start);
  return /^(?:from [^\r\n]{1,300}[\r\n]|[!-9;-~]{1,60}:)/i.test(head) && /^(?:from|to|subject|date|received|return-path|message-id|mime-version|content-type):/im.test(head);
};
