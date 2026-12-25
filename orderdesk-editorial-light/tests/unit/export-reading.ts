import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { extractText, getDocumentProxy, getMeta } from "unpdf";
import { registerPdfFonts } from "@/lib/export/pdf-theme";

/** Reads what we send out back in, the way a program at the other end would. */

/** Draws a PDF and gives its text page by page, with spaces evened out. */
export async function readPdf(document: ReactElement) {
  registerPdfFonts(path.join(process.cwd(), "public/fonts"));
  const file = await renderToBuffer(document as Parameters<typeof renderToBuffer>[0]);
  const pdf = await getDocumentProxy(new Uint8Array(file));
  const { text } = await extractText(pdf, { mergePages: false });
  const { info } = await getMeta(pdf);
  return { pdf, pages: text.map((page) => page.replace(/\s+/g, " ")), info: JSON.stringify(info) };
}

/** What a person sees of an HTML file: its text, without tags and styles. */
export const visible = (html: string): string =>
  html
    .replace(/<style>[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

/** Text to compare when it does not matter where a line was broken. */
export const packed = (text: string): string => text.replace(/\s+/g, "");
