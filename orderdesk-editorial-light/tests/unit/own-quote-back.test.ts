import path from "node:path";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { CATALOG } from "@/data/catalog";
import { runEngine } from "@/lib/engine";
import { registerPdfFonts } from "@/lib/export/pdf-theme";
import { quoteEmail, quoteText } from "@/lib/export/quote-email";
import { quoteHtml } from "@/lib/export/quote-html";
import { QuotePdf } from "@/lib/export/quote-pdf";
import { readDocument, readText } from "@/lib/intake";
import type { EngineResult, QuoteLine, Sku, SourceDoc } from "@/lib/types";
import { BRAND, line, quoteOf } from "./export-fixtures";

/**
 * A quote of ours that comes back: as the file we sent, as the web page, or
 * under a "please go ahead". Every line on it is one of ours, in our words, with
 * a count we wrote. So every line comes out right, and none of them asks anything.
 */

const RECEIVED = new Date("2027-01-13T10:30:00");
/** What a line asks when the reader is not sure of it. */
const UNSURE = new Set(["no-match", "low-confidence", "qty-unclear", "unit-converted", "duplicate"]);

const skuOf = (mpn: string): Sku => CATALOG.find((sku) => sku.mpn === mpn)!;
const quoted = (sku: Sku, i: number, qty: number, more: Partial<QuoteLine> = {}): QuoteLine =>
  line(i + 1, {
    skuId: sku.id,
    mpn: sku.mpn,
    brand: sku.brand,
    description: sku.description,
    qty,
    uom: sku.uom,
    unitPrice: Math.round(sku.cost * 140) / 100,
    ...more,
  });

/** Short numbers, sizes in the description, packs, wire by the roll, a count with a comma, and enough of them for a second page. */
const NAMED: [mpn: string, qty: number][] = [["QO120", 12], ["QO230", 4], ["HOM120GFI", 2], ["PL8-16251", 3], ["HN-038", 2], ["600M", 1], ["EN91", 2], ["SS1", 5], ["2022", 1200]];
const SOLD = [...NAMED.map(([mpn, qty]) => ({ sku: skuOf(mpn), qty })), ...[40, 90, 160, 260, 333, 444, 555, 666].map((at, i) => ({ sku: CATALOG[at], qty: 2 + i }))];

const QUOTE = quoteOf(
  SOLD.map(({ sku, qty }, i) =>
    quoted(sku, i, qty, i === 0 ? { substitution: { kind: "cross-reference", note: "In place of Eaton BR120." } } : i === 1 ? { substitution: { kind: "stand-in", note: "In place of Square D QO230VH. Same trip curve." } } : {}),
  ),
);

const read = ({ text, from, title }: SourceDoc): EngineResult => runEngine({ text, from, subject: title, receivedAt: RECEIVED.toISOString() });

function docOf(result: Awaited<ReturnType<typeof readDocument>>): SourceDoc {
  if (!result.ok) throw new Error(result.title);
  return result.doc;
}

const file = (body: BlobPart, name: string, type: string) => new File([body], name, { type });
const above = (text: string) =>
  `Looks good, please go ahead with all of it. PO 5512.\n\nMike\n\nOn Tue, Jan 12, 2027 at 1:55 PM Renee Kowalczyk <renee@pecatonicasupply.example> wrote:\n${text
    .split("\n")
    .map((row) => `> ${row}`)
    .join("\n")}`;

const SHAPES: Record<string, () => Promise<SourceDoc> | SourceDoc> = {
  "the PDF": async () => {
    const pdf = await renderToBuffer(createElement(QuotePdf, { quote: QUOTE, brand: BRAND }) as unknown as ReactElement<DocumentProps>);
    return docOf(await readDocument(file(new Uint8Array(pdf), "Q-10432.pdf", "application/pdf"), RECEIVED));
  },
  "the web page": async () => docOf(await readDocument(file(quoteHtml(QUOTE, BRAND), "Q-10432.html", "text/html"), RECEIVED)),
  "the mail": async () => docOf(await readDocument(file(quoteEmail(QUOTE, BRAND).html, "mail.html", "text/html"), RECEIVED)),
  "the text": () => readText(quoteText(QUOTE, BRAND), RECEIVED),
  "a go-ahead above the text": () => readText(above(quoteText(QUOTE, BRAND)), RECEIVED),
};

beforeAll(() => registerPdfFonts(path.join(process.cwd(), "public/fonts")));

describe("Our own quote, sent back to us", () => {
  for (const [shape, docIn] of Object.entries(SHAPES)) {
    it(`has every line right, and nothing to ask about, as ${shape}`, async () => {
      const { lines, header } = read(await docIn());
      expect(lines.map(({ qty, match }) => `${qty} ${match?.skuId}`)).toEqual(SOLD.map(({ sku, qty }) => `${qty} ${sku.id}`));
      expect(lines.flatMap(({ issues }) => issues.filter(({ code }) => UNSURE.has(code)).map(({ message }) => message))).toEqual([]);
      expect(header.po?.value).toBe(shape.startsWith("a go-ahead") ? "5512" : "4471");
      expect(header.needBy?.value).toBe("2027-01-14");
      expect(header.job?.value).toBe("Harlem Road school");
    });
  }
});
