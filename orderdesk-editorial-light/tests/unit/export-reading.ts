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

type Pdf = Awaited<ReturnType<typeof getDocumentProxy>>;

/** Everything printed on a page: the text, where it starts and ends, and its baseline. */
export async function placedOn(pdf: Pdf, number: number) {
  const { items } = await (await pdf.getPage(number)).getTextContent();
  return items.flatMap((item) => {
    if (!("str" in item) || !item.str.trim()) return [];
    const [, , , , left, baseline] = item.transform as number[];
    return [{ text: item.str, left, right: left + item.width, baseline }];
  });
}

/** Texts that run into each other or over the margin. Empty when the pages are clean. */
export async function collisions(pdf: Pdf, side = 45, width = 612): Promise<string[]> {
  const found: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const placed = await placedOn(pdf, number);
    placed.forEach((one, i) => {
      if (one.left < side - 1 || one.right > width - side + 1) {
        found.push(`page ${number}: "${one.text}" is over the margin`);
      }
      for (const other of placed.slice(i + 1)) {
        const apart = Math.max(one.left, other.left) - Math.min(one.right, other.right);
        if (Math.abs(one.baseline - other.baseline) < 7 && apart < -0.5) {
          found.push(`page ${number}: "${one.text}" and "${other.text}" overlap`);
        }
      }
    });
  }
  return found;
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
