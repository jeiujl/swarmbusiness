import { A_PICTURE, A_SCAN, tabRow, unreadTabRow } from "@/lib/attached";
import { decodeText, parseCsv } from "@/lib/csv";
import { isWordFile, wordFileText } from "@/lib/intake/docx";
import { htmlText } from "@/lib/intake/html";
import { hasHeaders, looksLikeMail, readMail, type Mail, type MailFile } from "@/lib/intake/mail";
import { MOST_PAGES, readPdf } from "@/lib/intake/pdf";
import { mailText, type CameAlong } from "@/lib/intake/pasted";
import { isWorkbook, rowsText, tableIn, tabsOf, type Tab } from "@/lib/intake/xlsx";
import { Zip, ZipError } from "@/lib/intake/zip";
import { isPriceList, MORE_ROWS } from "@/lib/too-long";

/** Finds out what a file is, going by what is in it before its name, and reads it. */

export type Bytes = Uint8Array<ArrayBuffer>;

/** Why a file gives no text, in words for the person who dropped it. */
export interface Refusal {
  title: string;
  help: string;
  /** What it is instead, for the row that stands in for it: "the old Excel format". */
  brief: string | null;
  scan: boolean;
}

export type FileRead = { text: string; mail: Mail | null; pages: boolean } | Refusal;

export const isRefusal = (read: FileRead): read is Refusal => "title" in read;

const refuse = (title: string, help: string, brief: string | null = null, scan = false): Refusal => ({ title, help, brief, scan });

export const MOST_BYTES = 15 * 1024 * 1024;
/** Past this it is a price book or a log, not a request. */
export const MOST_CHARACTERS = 500_000;

const PICTURES = /^(?:png|jpe?g|gif|webp|bmp|tiff?|heic|heif|avif)$/;
const SAVE_AS: Record<string, [called: string, help: string]> = {
  xls: ["the old Excel format", "Open it in Excel and save it as .xlsx or CSV."],
  xlsb: ["a binary Excel file", "Open it in Excel and save it as .xlsx or CSV."],
  doc: ["the old Word format", "Open it in Word and save it as .docx or PDF."],
  msg: ["an Outlook message file", "Open it in Outlook, then paste the text here or save it as .eml."],
  rtf: ["a rich text file", "Save it as .docx or PDF, or paste the text here."],
  pages: ["a Pages file", "Export it as PDF or Word."],
  numbers: ["a Numbers file", "Export it as Excel or CSV."],
  ods: ["an OpenDocument spreadsheet", "Save it as .xlsx or CSV."],
  odt: ["an OpenDocument text file", "Save it as .docx or PDF."],
  zip: ["a zip archive", "Unpack it and send the files one at a time."],
  ics: ["a calendar file", "Open it and paste what it says here."],
};
const READS = "Send a PDF, an email, a spreadsheet, a Word file or plain text, or paste the text here.";

const extensionOf = (name: string): string => /\.([a-z\d]{1,8})$/i.exec(name.trim())?.[1].toLowerCase() ?? "";

const startsWith = (bytes: Bytes, signs: string): boolean => [...signs].every((ch, i) => bytes[i] === ch.charCodeAt(0));

/** What the first bytes say the file is, whatever it is called. */
function kindOf(bytes: Bytes, extension: string): string {
  const head = String.fromCharCode(...bytes.subarray(0, 1024));
  // An archive may show the start of a PDF that is packed in it.
  if (startsWith(bytes, "PK\u0003\u0004") || startsWith(bytes, "PK\u0005\u0006")) return "zip";
  if (head.includes("%PDF-")) return "pdf";
  if (head.startsWith("BEGIN:VCALENDAR")) return "ics";
  if (startsWith(bytes, "\u00d0\u00cf\u0011\u00e0")) return /^(?:xls|doc|msg)$/.test(extension) ? extension : "ole";
  if (startsWith(bytes, "\u0089PNG") || startsWith(bytes, "\u00ff\u00d8\u00ff") || startsWith(bytes, "GIF8")) return "picture";
  if (/^(?:RIFF[^]{4}WEBP|BM[^]{4}\0\0\0\0|II\*\0|MM\0\*|[^]{4}ftyp(?:heic|heix|mif1|msf1|avif))/.test(head)) return "picture";
  if (startsWith(bytes, "{\\rtf")) return "rtf";
  if (PICTURES.test(extension)) return "picture";
  // Many programs call a web page or plain cells an Excel file.
  return extension === "xls" && !isBinary(bytes) && !head.includes("<?xml") ? "" : extension;
}

/** Text files have no zero bytes, unless every other one is. */
function isBinary(bytes: Bytes): boolean {
  const head = bytes.subarray(0, 4096);
  if ((head[0] === 0xff && head[1] === 0xfe) || (head[0] === 0xfe && head[1] === 0xff)) return false;
  let odd = 0;
  for (const byte of head) if (byte === 0 || (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13 && byte !== 12 && byte !== 27)) odd++;
  return odd > head.length * 0.02;
}

const picture = refuse("This is a picture, with no text in it.", "Type or paste what it says instead.", A_PICTURE, true);
const damaged = refuse("This file could not be opened.", "It may be damaged. Open it yourself and paste the text here.");
const LOCKED = "locked with a password";
const locked = refuse(`This file is ${LOCKED}.`, "Save a copy without the password, or paste the text here.", LOCKED);
const textless = refuse("There is no text in this file.", "Paste or type the request instead.", "a file without text");
const saveAs = ([called, help]: (typeof SAVE_AS)[string]) => refuse(`This is ${called}.`, help, called);

const plain = (text: string): FileRead => ({ text, mail: null, pages: false });

/** One tab speaks for itself. Several stand under their names, each a list of its own. */
function workbookText(tabs: Tab[]): string {
  if (tabs.length < 2) return rowsText(tabs[0]?.rows ?? []);
  return tabs
    .map(({ name, rows }, i) => {
      const text = rowsText(rows);
      // The price list behind an order must not keep the order from being read.
      return i > 0 && isPriceList(text) ? unreadTabRow(name, MORE_ROWS) : `${tabRow(name)}\n${text}`;
    })
    .join("\n\n");
}

async function fromZip(bytes: Bytes): Promise<FileRead> {
  const zip = new Zip(bytes);
  if (isWorkbook(zip)) return plain(workbookText(await tabsOf(zip)));
  if (isWordFile(zip)) return plain(await wordFileText(zip));
  return saveAs(SAVE_AS.zip);
}

async function fromPdf(bytes: Bytes): Promise<FileRead> {
  const pdf = await readPdf(bytes);
  if (pdf.ok) return { text: pdf.text, mail: null, pages: true };
  switch (pdf.why) {
    case "locked":
      return refuse(`This PDF is ${LOCKED}.`, locked.help, LOCKED);
    case "picture":
      return refuse("This PDF is a picture of a page, with no text in it.", picture.help, A_SCAN, true);
    case "too-long":
      return refuse(`This PDF has ${pdf.pages} pages. The limit is ${MOST_PAGES}.`, "Send only the pages with the order on them.", `${pdf.pages} pages long`);
    default:
      return damaged;
  }
}

async function cameAlong({ name, bytes, picture: inside }: MailFile, depth: number): Promise<CameAlong> {
  const read = depth > 2 ? damaged : await readFile(bytes, name, depth + 1);
  // The price list that came along must not keep the order in the message from being read.
  if (!isRefusal(read) && isPriceList(read.text)) return { filename: name, unread: { why: MORE_ROWS, decoration: false } };
  if (!isRefusal(read) && read.text.trim()) return { filename: name, text: read.text };
  const { brief: why } = isRefusal(read) ? read : textless;
  return { filename: name, unread: { why, decoration: inside === "logo" && why === A_PICTURE } };
}

/** A message with the text of the files that came with it. */
async function fromMail(mail: Mail, depth: number): Promise<FileRead> {
  const files: CameAlong[] = [];
  for (const file of mail.files) files.push(await cameAlong(file, depth));
  if (!mail.text && files.length === 0) return refuse("This email has no text in it.", "Paste what they asked for instead.");
  return { text: mailText(mail.text, files), mail, pages: false };
}

export async function readFile(bytes: Bytes, name: string, depth = 0): Promise<FileRead> {
  const extension = extensionOf(name);
  const kind = kindOf(bytes, extension);
  try {
    if (bytes.length === 0) return refuse("This file is empty.", "Check that it was saved, and try again.", "an empty file");
    if (kind === "pdf") return await fromPdf(bytes);
    if (kind === "zip") return SAVE_AS[extension] && extension !== "zip" ? saveAs(SAVE_AS[extension]) : await fromZip(bytes);
    if (kind === "picture") return picture;
    // Excel and Word wrap a locked file in the old format.
    if (kind === "ole") return /^(?:xlsx|docx)$/.test(extension) ? locked : refuse("We cannot read this kind of file.", READS);
    if (SAVE_AS[kind]) return saveAs(SAVE_AS[kind]);
    if (kind === "xlsx" || kind === "docx") return damaged;
    if (isBinary(bytes)) return refuse(extension ? `We cannot read .${extension} files.` : "We cannot read this kind of file.", READS, extension && `a .${extension} file`);

    const text = decodeText(bytes);
    if (kind === "eml" ? hasHeaders(text) : looksLikeMail(text)) return await fromMail(readMail(bytes), depth);
    if (/^html?$/.test(kind) || /^\s{0,200}<(?:!doctype html|html|table|body)\b/i.test(text)) return plain(htmlText(text));
    if (kind === "csv" || kind === "tsv") return plain(rowsText(parseCsv(text)));
    return plain(text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"));
  } catch (error) {
    if (error instanceof ZipError && error.why === "locked") return locked;
    if (error instanceof ZipError && error.why === "too-big") return refuse("This file is too large to unpack.", "Send only the sheet or pages with the order on them.", "too large to unpack");
    return damaged;
  }
}

/** The cells of a workbook or of a delimited text file. Null when it is neither. */
export async function sheetRows(bytes: Bytes): Promise<string[][] | null> {
  const kind = kindOf(bytes, "");
  if (kind === "zip") {
    const zip = new Zip(bytes);
    return isWorkbook(zip) ? tableIn(await tabsOf(zip)) : null;
  }
  return kind === "" && bytes.length > 0 && !isBinary(bytes) ? parseCsv(decodeText(bytes)) : null;
}
