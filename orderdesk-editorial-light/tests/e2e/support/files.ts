import { extractText, getDocumentProxy } from "unpdf";
import { parseCsv } from "@/lib/csv";
import { expect } from "./app";

/** Reads a downloaded file back, the way whoever receives it would. */

export async function pdfText(bytes: Buffer): Promise<{ text: string; pages: number }> {
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  return { text: text.replace(/\s+/g, " "), pages: totalPages };
}

/** What each page says, one text for each. */
export async function pdfPages(bytes: Buffer): Promise<string[]> {
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: false });
  return text.map((page) => page.replace(/\s+/g, " ").trim());
}

/** Rows keyed by column name. Fails when a row has more or fewer cells than the header. */
export function csvRows(text: string): Record<string, string>[] {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  expect(new Set(header).size, `Columns named twice in ${header.join(", ")}`).toBe(header.length);
  return rows.map((cells) => {
    expect(cells, "A row does not line up with the header").toHaveLength(header.length);
    return Object.fromEntries(header.map((name, i) => [name, cells[i]]));
  });
}

/** The files in a zip, found the way an unzip program finds them: from the list at the end. */
export function unzip(bytes: Buffer): { name: string; bytes: Buffer }[] {
  const end = bytes.lastIndexOf("PK\x05\x06", undefined, "latin1");
  expect(end, "Not a zip file").toBeGreaterThan(0);
  const files = [];
  let at = bytes.readUInt32LE(end + 16);
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    const [size, nameLength, extra, comment] = [
      bytes.readUInt32LE(at + 20),
      bytes.readUInt16LE(at + 28),
      bytes.readUInt16LE(at + 30),
      bytes.readUInt16LE(at + 32),
    ];
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength);
    const file = bytes.readUInt32LE(at + 42);
    const start = file + 30 + bytes.readUInt16LE(file + 26) + bytes.readUInt16LE(file + 28);
    files.push({ name, bytes: bytes.subarray(start, start + size) });
    at += 46 + nameLength + extra + comment;
  }
  return files;
}

/** Words that belong inside the building. None of them may reach a customer. */
export const INTERNAL = /\bmargins?\b|\bcosts?\b|\bfloor\b|\bvendor\b|\bexception\b|\bapproved by\b|\brecovered\b|\bon hold\b|credit hold/i;

/** What an HTML file says, in its words and its markup, without how it looks: "margin" is also a word in CSS. */
export const withoutStyles = (html: string) => html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/ style="[^"]*"/gi, "");
