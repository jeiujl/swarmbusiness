import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { embeddedFonts } from "@/lib/export/html-fonts";
import { registerPdfFonts } from "@/lib/export/pdf-theme";
import { quoteHtml } from "@/lib/export/quote-html";
import { QuotePdf } from "@/lib/export/quote-pdf";
import type { Brand, Quote } from "@/lib/types";

/**
 * The quote as files. The browser makes the same ones from the same code.
 *
 * Import this where it is needed, with await import(...): the renderer is large,
 * and most calls never print anything.
 */

const FONTS = path.join(/* turbopackIgnore: true */ process.cwd(), "public", "fonts");

/** The same quote always gives the same bytes, so a message sent twice is recognized as one. */
export async function quotePdf(quote: Quote, brand: Brand): Promise<Uint8Array<ArrayBuffer>> {
  registerPdfFonts(FONTS);
  const document = createElement(QuotePdf, { quote, brand });
  return new Uint8Array(await renderToBuffer(document as Parameters<typeof renderToBuffer>[0]));
}

let fonts: Promise<string> | null = null;

export async function quotePage(quote: Quote, brand: Brand): Promise<string> {
  fonts ??= embeddedFonts((file) => readFile(path.join(FONTS, file)));
  return quoteHtml(quote, brand, await fonts);
}
