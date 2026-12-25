import { brokenLines, html, mailLink, unbroken, type Markup } from "@/lib/export/html";
import { quoteCss, sheetCss } from "@/lib/export/quote-css";
import {
  layoutQuote,
  SIGN,
  TEXT,
  type LaidQuote,
  type LineRow,
  type QuotePage,
  type SkippedRow,
} from "@/lib/export/quote-layout";
import { pageLabel, quoteSheet, type QuoteSheet } from "@/lib/export/quote-sheet";
import type { Brand, Quote } from "@/lib/types";

/**
 * The quote as a web page. It draws the same pages as the PDF, and turns into
 * one long page with stacked lines on a phone.
 */

interface Drawn {
  sheet: QuoteSheet;
  laid: LaidQuote;
}

const lineBreaks = (lines: string[]): Markup =>
  html`${lines.map((line, i) => (i === 0 ? html`${line}` : html`<br>${line}`))}`;

const strip = (cells: { label: string; value: Markup; width: number }[], kind: string) => html`
<dl class="strip ${kind}">${cells.map(
    ({ label, value, width }) =>
      html`<div style="width:${width.toFixed(2)}pt"><dt>${label}</dt><dd>${value}</dd></div>`,
  )}</dl>`;

function letterhead({ seller, title, revision, issued, validUntil }: QuoteSheet) {
  const mail = mailLink(seller.email, title);
  return html`
<header class="head">
<div class="seller">${
    seller.logo
      ? html`<img class="logo" src="${seller.logo}" alt="${seller.name}"><p>${seller.name}, ${seller.address}</p>`
      : html`<p class="title">${seller.name}</p><p>${seller.tagline}</p><p>${seller.address}</p>`
  }<p class="reach"><span>${seller.phone}</span> <span>${mail}</span></p></div>
<div class="about"><h1 class="title">${title}</h1>${
    revision && html`<p class="strong">${revision}</p>`
  }<p>${issued}</p><p>Good through ${validUntil}</p></div>
</header>`;
}

function opening({ sheet, laid }: Drawn) {
  return html`${letterhead(sheet)}
<div class="parties">${sheet.parties.map(
    ({ label, lines: [first, ...rest] }) =>
      html`<div><p class="label">${label}</p><p class="strong">${first}</p>${rest.map(
        (line) => html`<p>${line === sheet.seller.email ? mailLink(line, sheet.title) : line}</p>`,
      )}</div>`,
  )}</div>${strip(
    laid.facts.map(({ label, value, width }) => ({ label, width, value: lineBreaks(value) })),
    "facts",
  )}`;
}

const running = ({ seller, title, parties }: QuoteSheet) => html`
<div class="running"><span>${seller.name}</span><span>${title} for ${parties[0].lines[0]}, continued</span></div>`;

function lineRow({ line, ...row }: LineRow) {
  const item = row.mpn.length + (row.brandBeside ? 0 : row.brand.length) + row.description.length;
  const drop = Math.max(0, row.availability.length - item) * TEXT.line;
  return html`
<tr style="height:${row.height}pt"><td class="at">${line.position}</td>
<td class="item"><span class="mpn">${brokenLines(line.mpn, row.mpn)}</span>${
    row.brandBeside ? html` ` : html`<br class="b"> `
  }<span class="brand">${brokenLines(line.brand, row.brand)}</span>
<div>${brokenLines(line.description, row.description)}</div>${
    line.note &&
    html`<div class="note" style="margin-top:${drop}pt">${brokenLines(line.note, row.note)}</div>`
  }</td>
<td class="when">${brokenLines(line.availability, row.availability)}</td>
<td class="qty">${line.qty}</td><td class="uom">${line.uom}</td>
<td class="price">${line.price}</td><td class="ext">${line.extended}</td></tr>`;
}

const table = (rows: LineRow[]) => html`
<table><colgroup><col class="c-at"><col class="c-item"><col class="c-when"><col class="c-qty"><col class="c-uom"><col class="c-price"><col class="c-ext"></colgroup>
<thead><tr><th scope="col"><span class="hidden">Line</span></th><th scope="col">Item</th><th scope="col">Availability</th><th scope="col" class="num">Qty</th><th scope="col" class="uom">Unit</th><th scope="col" class="num">Price</th><th scope="col" class="num">Extended</th></tr></thead>
<tbody>${rows.map(lineRow)}
</tbody></table>`;

const skipped = (rows: SkippedRow[]) => html`
<div class="skipped">${rows.map(
  ({ heading, text, reason, height }) => html`${
    heading && html`<h2${/continued/.test(heading) && html` class="again"`}>${heading}</h2>`
  }<div class="ask" style="height:${height}pt"><p><i>${brokenLines(text.join(" "), text)}</i></p><p>${brokenLines(reason.join(" "), reason)}</p></div>`,
)}</div>`;

function closing({ sheet, laid }: Drawn) {
  const boxes = SIGN.boxes.map(({ label, width }) => ({
    label,
    width,
    value: html`${label === "PO number" && sheet.po}`,
  }));
  return html`
<div class="closing"><div class="notes"><p class="strong">${unbroken(brokenLines(sheet.toOrder, laid.toOrder), sheet.phone)}</p>${sheet.notes.map(
    (note, i) => html`<p>${brokenLines(note, laid.notes[i])}</p>`,
  )}</div>
<dl class="totals">${sheet.totals.map(
    ({ label, value }) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`,
  )}<div class="total"><dt>Total</dt><dd>${sheet.total}</dd></div></dl></div>
<div class="spring"></div>${strip(boxes, "sign")}`;
}

function page(drawn: Drawn, laidPage: QuotePage) {
  const { sheet } = drawn;
  const lines = laidPage.rows.filter((row) => row.kind === "line");
  const asks = laidPage.rows.filter((row) => row.kind === "skipped");
  return html`
<section class="page${laidPage.closing && " last"}" aria-label="Page ${laidPage.number} of ${laidPage.of}">${
    laidPage.number === 1 ? opening(drawn) : running(sheet)
  }${lines.length > 0 && table(lines)}${asks.length > 0 && skipped(asks)}${
    laidPage.closing ? closing(drawn) : html`<div class="spring"></div>`
  }
<footer class="foot"><span>${sheet.seller.name}</span><span>${pageLabel(sheet, laidPage.number, laidPage.of)}</span></footer>
</section>`;
}

/** The pages with their own styles, for showing inside another page. */
export function quoteSheetHtml(quote: Quote, brand: Brand): string {
  const sheet = quoteSheet(quote, brand);
  const laid = layoutQuote(sheet);
  return `<style>${sheetCss(sheet.seller.inks)}</style><div class="quote">${laid.pages
    .map((laidPage) => page({ sheet, laid }, laidPage))
    .join("")}\n</div>`;
}

/**
 * A complete HTML file. Give it the fonts from html-fonts.ts and it looks the
 * same everywhere; without them it falls back to the reader's own sans serif.
 */
export function quoteHtml(quote: Quote, brand: Brand, fontCss = ""): string {
  const sheet = quoteSheet(quote, brand);
  const laid = layoutQuote(sheet);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${html`${sheet.title}, ${sheet.seller.name}`}</title>
<style>${fontCss}${quoteCss(sheet.seller.inks)}</style>
</head>
<body>
<main class="quote">${laid.pages.map((laidPage) => page({ sheet, laid }, laidPage)).join("")}
</main>
</body>
</html>
`;
}
