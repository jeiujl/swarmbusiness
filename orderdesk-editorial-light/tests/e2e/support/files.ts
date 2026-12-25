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

/** Rows keyed by column name. Fails when a row has more or fewer cells than the header. */
export function csvRows(text: string): Record<string, string>[] {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  expect(new Set(header).size, `Columns named twice in ${header.join(", ")}`).toBe(header.length);
  return rows.map((cells) => {
    expect(cells, "A row does not line up with the header").toHaveLength(header.length);
    return Object.fromEntries(header.map((name, i) => [name, cells[i]]));
  });
}

/** Words that belong inside the building. None of them may reach a customer. */
export const INTERNAL = /\bmargins?\b|\bcosts?\b|\bfloor\b|\bvendor\b|\bexception\b|\bapproved by\b|\brecovered\b|\bon hold\b|credit hold/i;
