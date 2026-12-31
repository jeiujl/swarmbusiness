import { Font, pdf } from "@react-pdf/renderer";
import type { ReactElement } from "react";

/**
 * What every PDF shares. Import this lazily in the browser, inside the click
 * handler: await import("@/lib/export/..."). The renderer is about 500 kB and
 * nobody needs it until they export something.
 *
 * The bundled fonts cover Latin text only. They have no fraction glyphs beyond
 * 1/2, 1/4 and 3/4, no inch or arrow marks, and no ohm sign: spell those out.
 */

export const PDF = {
  ink: "#0f172a",
  ink2: "#475569",
  ink3: "#64748b",
  line: "#e2e8f0",
  desk: "#f8fafc",
  carbon: "#3450b5",
  good: "#166534",
  check: "#9a3412",
  stop: "#a3211a",
  family: "Public Sans",
} as const;

let registered = false;

/**
 * Loads Public Sans. base is "/fonts" in the browser. On the server it is an
 * absolute folder: path.join(process.cwd(), "public/fonts").
 */
export function registerPdfFonts(base = "/fonts") {
  if (registered) return;
  registered = true;
  Font.register({
    family: PDF.family,
    fonts: [
      { src: `${base}/PublicSans-400.woff`, fontWeight: 400 },
      { src: `${base}/PublicSans-400-italic.woff`, fontWeight: 400, fontStyle: "italic" },
      { src: `${base}/PublicSans-500.woff`, fontWeight: 500 },
      { src: `${base}/PublicSans-600.woff`, fontWeight: 600 },
      { src: `${base}/PublicSans-700.woff`, fontWeight: 700 },
    ],
  });
  // Part numbers must never be broken with a hyphen that is not in them.
  Font.registerHyphenationCallback((word) => [word]);
}

/** Fetches the fonts now instead of with the first PDF. */
export async function loadPdfFonts() {
  registerPdfFonts();
  for (const { sources } of Object.values(Font.getRegisteredFonts())) {
    for (const { fontFamily, fontStyle, fontWeight } of sources) await Font.load({ fontFamily, fontStyle, fontWeight });
  }
}

/** Renders a <Document> to a file in the browser. */
export async function pdfBlob(document: ReactElement): Promise<Blob> {
  registerPdfFonts();
  return pdf(document as Parameters<typeof pdf>[0]).toBlob();
}
