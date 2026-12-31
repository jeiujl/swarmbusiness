import { brokenLines, html, htmlFile, mailLink, Markup, unbroken } from "@/lib/export/html";
import { columnVars, quoteCss, sheetCss } from "@/lib/export/quote-css";
import {
  layoutQuote,
  type Box,
  type LaidQuote,
  type LineRow,
  type QuotePage,
  type SkippedRow,
} from "@/lib/export/quote-layout";
import { TEXT } from "@/lib/export/quote-measures";
import { quoteSheet, type QuoteSheet } from "@/lib/export/quote-sheet";
import type { Brand, Quote } from "@/lib/types";

/**
 * The quote as a web page. It draws the same pages as the PDF, and turns into
 * one long page with stacked lines on a phone.
 */

interface Drawn {
  sheet: QuoteSheet;
  laid: LaidQuote;
}

/** The form's boxes. The full text of each stands at the same place in `texts`. */
const strip = (boxes: Box[], texts: string[], kind: string) => html`
<dl class="strip ${kind}">${boxes.map(
    ({ label, value, width }, i) =>
      html`<div style="width:${width.toFixed(2)}pt"><dt>${label}</dt><dd>${brokenLines(texts[i], value)}</dd></div>`,
  )}</dl>`;

function letterhead({ seller, title, revision, issued, validUntil }: QuoteSheet, laid: LaidQuote["seller"]) {
  const { name, under, phone, email, logo } = seller;
  const reach = [phone && html`${phone}`, email && mailLink(email, title)].filter(Boolean);
  return html`
<header class="head">
<div class="seller">${
    logo
      ? html`<img class="logo" src="${logo}" alt="${name}">`
      : html`<p class="title">${brokenLines(name, laid.name)}</p>`
  }${under.map((text, i) => html`<p>${brokenLines(text, laid.under[i])}</p>`)}${
    reach.length > 0 && html`<p class="reach">${reach.map((way) => html`<span>${way}</span> `)}</p>`
  }</div>
<div class="about"><h1 class="title">${title}</h1>${
    revision && html`<p class="strong">${revision}</p>`
  }<p>${issued}</p><p>Good through ${validUntil}</p></div>
</header>`;
}

function opening({ sheet, laid }: Drawn) {
  const party = (lines: string[], broken: string[][]) =>
    lines.map((line, i) => {
      const shown = brokenLines(line, broken[i]);
      const text = line === sheet.seller.email ? mailLink(line, sheet.title, shown) : shown;
      return html`<p${i === 0 && html` class="strong"`}>${text}</p>`;
    });
  return html`${letterhead(sheet, laid.seller)}
<div class="parties">${sheet.parties.map(
    ({ label, lines }, i) => html`<div><p class="label">${label}</p>${party(lines, laid.parties[i])}</div>`,
  )}</div>${strip(
    laid.facts,
    sheet.facts.map((fact) => fact.value),
    "facts",
  )}`;
}

const running = ({ left, right }: LaidQuote["running"]) => html`
<div class="running"><span>${left}</span><span>${right}</span></div>`;

/** A heading that goes on from the page before. A phone shows one long page, without it. */
const isAgain = (heading: string) => /, continued$/.test(heading);

function lineRow({ line, ...row }: LineRow) {
  const item = row.mpn.length + (row.brandBeside ? 0 : row.brand.length) + row.description.length;
  const drop = Math.max(0, row.availability.length - item) * TEXT.line;
  return html`${
    row.heading && html`
<tr class="under${row.heading !== line.heading && " again"}"><th colspan="7" scope="rowgroup">${row.heading}</th></tr>`
  }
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
<td class="price"${line.priceTail > 0 && html` style="--tail:${line.priceTail}"`}>${line.price}</td><td class="ext">${line.extended}</td></tr>`;
}

const table = (rows: LineRow[]) => html`
<table><colgroup><col class="c-at"><col class="c-item"><col class="c-when"><col class="c-qty"><col class="c-uom"><col class="c-price"><col class="c-ext"></colgroup>
<thead><tr><th scope="col"><span class="hidden">Line</span></th><th scope="col">Item</th><th scope="col">Availability</th><th scope="col" class="num">Qty</th><th scope="col" class="uom">Unit</th><th scope="col" class="num">Price</th><th scope="col" class="num">Extended</th></tr></thead>
<tbody>${rows.map(lineRow)}
</tbody></table>`;

const skipped = (rows: SkippedRow[]) => html`
<div class="skipped">${rows.map(
  ({ heading, text, reason, height }) => html`${
    heading && html`<h2${isAgain(heading) && html` class="again"`}>${heading}</h2>`
  }<div class="ask" style="height:${height}pt"><p><i>${brokenLines(text.join(" "), text)}</i></p><p>${brokenLines(reason.join(" "), reason)}</p></div>`,
)}</div>`;

function closing({ sheet, laid }: Drawn) {
  return html`
<div class="closing"><div class="notes"><p class="strong">${unbroken(brokenLines(sheet.toOrder, laid.toOrder), sheet.phone)}</p>${sheet.notes.map(
    (note, i) => html`<p>${brokenLines(note, laid.notes[i])}</p>`,
  )}</div>
<dl class="totals">${sheet.totals.map(
    ({ label, value }) =>
      html`<div><dt>${label}</dt><dd${value.startsWith("$") && html` class="amount"`}>${value}</dd></div>`,
  )}<div class="total"><dt>Total</dt><dd class="amount">${sheet.total}</dd></div></dl></div>
<div class="spring"></div>${strip(laid.sign, ["", sheet.po ?? "", ""], "sign")}`;
}

function page(drawn: Drawn, laidPage: QuotePage) {
  const { running: head } = drawn.laid;
  const lines = laidPage.rows.filter((row) => row.kind === "line");
  const asks = laidPage.rows.filter((row) => row.kind === "skipped");
  return html`
<section class="page${laidPage.closing && " last"}" aria-label="Page ${laidPage.number} of ${laidPage.of}">${
    laidPage.number === 1 ? opening(drawn) : running(head)
  }${lines.length > 0 && table(lines)}${asks.length > 0 && skipped(asks)}${
    laidPage.closing ? closing(drawn) : html`<div class="spring"></div>`
  }
<footer class="foot"><span>${laidPage.foot.left}</span><span>${laidPage.foot.right}</span></footer>
</section>`;
}

function pages(tag: "main" | "div", sheet: QuoteSheet): string {
  const laid = layoutQuote(sheet);
  const { text } = html`<${new Markup(tag)} class="quote" style="${columnVars(laid.columns)}">${laid.pages.map(
    (laidPage) => page({ sheet, laid }, laidPage),
  )}
</${new Markup(tag)}>`;
  return text;
}

/** The pages with their own styles, for showing inside another page. */
export function quoteSheetHtml(quote: Quote, brand: Brand): string {
  const sheet = quoteSheet(quote, brand);
  return `<style>${sheetCss(sheet.seller.inks)}</style>${pages("div", sheet)}`;
}

/**
 * A complete HTML file. Give it the fonts from html-fonts.ts and it looks the
 * same everywhere; without them it falls back to the reader's own sans serif.
 */
export function quoteHtml(quote: Quote, brand: Brand, fontCss = ""): string {
  const sheet = quoteSheet(quote, brand);
  return htmlFile({
    title: `${sheet.title}, ${sheet.seller.name}`,
    css: fontCss + quoteCss(sheet.seller.inks),
    body: pages("main", sheet),
  });
}
