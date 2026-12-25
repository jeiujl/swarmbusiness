import { pagesText, type Glyphs } from "@/lib/intake/pdf-layout";

/** Opens a PDF and hands its text on. The library that does it is large, so it is only fetched for the first PDF. */

export const MOST_PAGES = 80;

export type PdfRead =
  | { ok: true; text: string }
  | { ok: false; why: "locked" | "damaged" | "picture" }
  | { ok: false; why: "too-long"; pages: number };

/** Fewer letters than this on a page is a stamp or a page number, not a page of text. */
const FEW = 8;
const lettersIn = (glyphs: Glyphs[]) => glyphs.reduce((sum, { str }) => sum + (str.match(/[\p{L}\d]/gu)?.length ?? 0), 0);

/** What somebody typed into the boxes of a form, or over the page. */
interface Annotation {
  subtype?: string;
  fieldType?: string;
  fieldValue?: unknown;
  hidden?: boolean;
  rect?: number[];
  contentsObj?: { str?: string };
}

function typedIn(annotations: Annotation[]): Glyphs[] {
  return annotations.flatMap(({ subtype, fieldType, fieldValue, hidden, rect, contentsObj }) => {
    const isField = subtype === "Widget" && (fieldType === "Tx" || fieldType === "Ch");
    const value = isField ? (Array.isArray(fieldValue) ? fieldValue.join(", ") : fieldValue) : subtype === "FreeText" ? contentsObj?.str : null;
    if (typeof value !== "string" || !value.trim() || hidden || !rect) return [];
    const [left, bottom, , top] = rect;
    const rows = value.trim().split(/\r\n?|\n/);
    const size = Math.min(10, Math.max(6, (0.7 * (top - bottom)) / rows.length));
    return rows.map((str, i) => ({
      str, x: left + 2, width: str.length * size * 0.5, fontSize: size,
      y: rows.length === 1 ? (top + bottom) / 2 - 0.35 * size : top - (i + 1) * size * 1.2,
    }));
  });
}

export async function readPdf(bytes: Uint8Array): Promise<PdfRead> {
  const { getDocumentProxy, extractTextItems, inspectPages } = await import("unpdf");
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    // The library takes the bytes for itself, and whoever called may still want them.
    pdf = await getDocumentProxy(bytes.slice(), { verbosity: 0 });
  } catch (error) {
    return { ok: false, why: error instanceof Error && error.name === "PasswordException" ? "locked" : "damaged" };
  }
  try {
    if (pdf.numPages > MOST_PAGES) return { ok: false, why: "too-long", pages: pdf.numPages };
    const { items } = await extractTextItems(pdf);
    const pages: Glyphs[][] = [];
    for (let i = 0; i < items.length; i++) {
      const page = await pdf.getPage(i + 1);
      pages.push([...items[i], ...typedIn(await page.getAnnotations())]);
    }
    if (pages.every((page) => lettersIn(page) < FEW)) return { ok: false, why: "picture" };

    // A picture between pages of text would otherwise go missing without a word.
    const bare = pages.flatMap((page, i) => (lettersIn(page) < FEW ? [i + 1] : []));
    const pictures = bare.length > 0 ? (await inspectPages(pdf, { pages: bare })).pages.flatMap((page, i) => (page.imageCoverage > 0.3 ? [bare[i]] : [])) : [];
    const missing = pictures.map((n) => `(Page ${n} is a picture and was not read)`);
    return { ok: true, text: [pagesText(pages), ...missing].join("\n\n") };
  } catch {
    return { ok: false, why: "damaged" };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
