import { plural, shortDate } from "@/lib/format";
import { poWords } from "@/lib/export/acceptance";
import { escapeHtml, html, Markup } from "@/lib/export/html";
import { listed, quoteSheet, type QuoteSheet, type SheetLine } from "@/lib/export/quote-sheet";
import type { Brand, PriceBasis, Quote } from "@/lib/types";

/**
 * The quote as an email: a short message in the rep's words, then the quote
 * itself. Mail programs drop style sheets, so every style is on its element,
 * and tables hold the layout.
 */

export interface QuoteEmail {
  subject: string;
  /** The whole mail as plain text. */
  text: string;
  /** The whole mail as an HTML document. */
  html: string;
}

export function emailSubject(quote: Quote): string {
  if (quote.channel === "email" && quote.sourceTitle.trim()) {
    return `Re: ${quote.sourceTitle.replace(/^(?:(?:re|fwd?):\s*)+/i, "").trim()} (quote ${quote.id})`;
  }
  return quote.job ? `Quote ${quote.id}, ${quote.job}` : `Quote ${quote.id}`;
}

const lines = (rows: SheetLine[]) =>
  `${rows.length === 1 ? "Line" : "Lines"} ${listed(rows.map((row) => row.position))}`;

/** What someone has to know before saying yes, so it does not hide in the attachment. */
function headsUp(quote: Quote, sheet: QuoteSheet): string[] {
  const out: string[] = [];
  const above = (basis: PriceBasis) => sheet.lines.filter((_, i) => quote.lines[i].recoveredFrom === basis);
  const [named, before] = [above("requested"), above("last-paid")];
  if (named.length > 0) out.push(`I could not get to your price on ${lower(lines(named))}; the quote shows what I can do.`);
  if (before.length > 0) out.push(`${lines(before)} ${before.length === 1 ? "costs" : "cost"} more than last time.`);
  const swapped = sheet.lines.filter((_, i) => quote.lines[i].substitution?.kind === "stand-in");
  if (swapped.length > 0) {
    out.push(
      `${lines(swapped)} ${swapped.length === 1 ? "is a substitute" : "are substitutes"}. What it replaces and why is under ${swapped.length === 1 ? "the line" : "each line"}.`,
    );
  }
  const waiting = sheet.lines.filter((line) => !line.availability.startsWith("In stock"));
  if (waiting.length > 0 && waiting.length <= 4) {
    out.push(...waiting.map((line) => `Line ${line.position}, ${line.mpn}: ${lower(line.availability)}.`));
  } else if (waiting.length > 4) {
    out.push(`${lines(waiting)} are not all in stock. The dates are on each line.`);
  }
  const missing = sheet.notQuoted.filter(({ isTheirs, isFile }) => !isTheirs && !isFile).length;
  if (missing > 0) {
    out.push(
      `${plural(missing, "item")} you asked for ${missing === 1 ? "is" : "are"} not on this quote. The list is under the lines.`,
    );
  }
  const files = sheet.notQuoted.flatMap(({ text, isFile }) => (isFile ? [text] : []));
  if (files.length > 0) {
    out.push(`I could not read ${listed(files)}. Can you type what ${files.length === 1 ? "it says" : "they say"} into your reply?`);
  }
  return out;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** A message ready to send, for the rep to change. */
export function quoteMessage(quote: Quote, brand: Brand): string {
  const sheet = quoteSheet(quote, brand);
  const [firstName] = (quote.contact ?? "").split(" ");
  const { freight, tax } = quote.totals;
  const included = freight > 0 && tax > 0 ? " with freight and tax" : tax > 0 ? " with tax" : freight > 0 ? " with freight" : "";
  const notes = headsUp(quote, sheet);
  return [
    firstName ? `${firstName},` : "Hello,",
    `Your quote is attached: ${plural(quote.lines.length, "line")}, ${sheet.total}${included}, good through ${shortDate(quote.validUntil)}.`,
    ...(notes.length > 0 ? [notes.join("\n")] : []),
    sheet.isOrdered
      ? `We have your order${sheet.po ? `, ${poWords(sheet.po)}` : ""}. With a question, call ${quote.approval.by ? "me" : "us"} at ${sheet.phone}.`
      : `To order, reply with ${sheet.po ? "a go-ahead" : "your PO number"} or call ${quote.approval.by ? "me" : "us"} at ${sheet.phone}.`,
    [quote.approval.by, sheet.seller.name, sheet.phone].filter(Boolean).join("\n"),
  ].join("\n\n");
}

/**
 * The quote in plain words, for people who read mail as text. Count, number and
 * price share a row, the way people write an order, so that a "go ahead" above
 * it reads as one.
 */
export function quoteText(quote: Quote, brand: Brand): string {
  const sheet = quoteSheet(quote, brand);
  const block = (rows: string[]) => rows.join("\n");
  return [
    block([
      [sheet.title, sheet.revision].filter(Boolean).join(", "),
      `${sheet.seller.name}, ${sheet.issued}`,
      `Good through ${sheet.validUntil}`,
    ]),
    block([
      `Quote for: ${sheet.parties[0].lines.join(", ")}`,
      `${sheet.parties[1].label}: ${sheet.parties[1].lines.join(", ")}`,
      ...sheet.facts.map(({ label, value }) => `${label}: ${value}`),
    ]),
    ...sheet.lines.flatMap((line) => [
      ...(line.heading ? [line.heading] : []),
      block([
        `${line.position}. ${line.qty} ${line.uom} ${line.mpn}, ${line.brand}, at $${line.price}, $${line.extended}`,
        `   ${line.description}`,
        `   ${line.availability}.`,
        ...(line.note ? [`   ${line.note}`] : []),
      ]),
    ]),
    ...(sheet.notQuoted.length > 0
      ? [block(["Not on this quote", ...sheet.notQuoted.map(({ text, reason }) => `- ${text}: ${reason}`)])]
      : []),
    block([...sheet.totals, { label: "Total", value: sheet.total }].map(({ label, value }) => `${label}: ${value}`)),
    // There is no page to sign in a mail.
    block([sheet.toOrder.replace(/, (call [^,]+), or sign below and send this page back\.$/, ", or $1."), ...sheet.notes]),
  ].join("\n\n");
}

const FONT = "font-family:'Public Sans','Segoe UI',Helvetica,Arial,sans-serif";
const BASE = `${FONT};font-size:14px;line-height:20px;color:#0f172a`;
const QUIET = "color:#475569";
/** As wide as a digit: keeps the points of the prices under each other where a mail program drops the finer styles. */
const FIGURE_SPACE = "\u2007";

/** The quote as tables with inline styles, for a mail body or the clipboard. */
export function quoteTable(quote: Quote, brand: Brand): Markup {
  const sheet = quoteSheet(quote, brand);
  const { inks } = sheet.seller;
  const rule = `border-bottom:1px solid ${inks.hairline}`;
  const label = `color:${inks.label};font-weight:normal`;
  const th = (align: string, words: string) =>
    html`<th align="${align}" style="${FONT};font-size:13px;${label};text-align:${align};padding:6px 6px 6px 0;border-bottom:1px solid ${inks.accent}">${words}</th>`;
  const number = `text-align:right;white-space:nowrap;padding:8px 0 8px 12px;vertical-align:top;${rule}`;

  const facts = [
    { label: "Quote for", value: sheet.parties[0].lines.join(", ") },
    { label: sheet.parties[1].label, value: sheet.parties[1].lines.join(", ") },
    ...sheet.facts,
    { label: "Good through", value: sheet.validUntil },
  ];

  return html`<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:680px;border-collapse:collapse;${BASE}">
<tr><td style="padding:0 0 8px;border-bottom:2px solid ${inks.accent}"><span style="font-size:18px;line-height:26px;font-weight:600">${sheet.title}</span>${
    sheet.revision && html`<span style="${QUIET}">, ${lower(sheet.revision)}</span>`
  }<br><span style="${QUIET}">${sheet.seller.name}, ${sheet.issued}</span></td></tr>
<tr><td style="padding:10px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${BASE}">${facts.map(
    (fact) =>
      html`<tr><td style="${label};padding:1px 16px 1px 0;vertical-align:top;white-space:nowrap">${fact.label}</td><td style="padding:1px 0">${fact.value}</td></tr>`,
  )}</table></td></tr>
<tr><td><table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;${BASE}">
<thead><tr>${th("left", "Line")}${th("left", "Item")}${th("right", "Qty")}${th("right", "Price")}${th("right", "Extended")}</tr></thead>
<tbody>${sheet.lines.map(
    (line) => html`${
      line.heading && html`<tr><th colspan="5" align="left" style="${FONT};font-size:14px;font-weight:600;text-align:left;padding:14px 0 2px">${line.heading}</th></tr>`
    }<tr><td style="color:${inks.label};padding:8px 10px 8px 0;vertical-align:top;${rule}">${line.position}</td>
<td style="padding:8px 0;vertical-align:top;${rule}"><strong style="font-weight:600">${line.mpn}</strong> <span style="${QUIET}">${line.brand}</span><br>${line.description}<br><span style="${QUIET}">${line.availability}</span>${
      line.note && html`<br><span style="${QUIET}">${line.note}</span>`
    }</td>
<td align="right" style="${number}">${line.qty} ${line.uom}</td><td align="right" style="${number}">${line.price}${FIGURE_SPACE.repeat(line.priceTail)}</td><td align="right" style="${number}">${line.extended}</td></tr>`,
  )}</tbody>
<tfoot>${[...sheet.totals, { label: "Total", value: sheet.total }].map(({ label: name, value }, i, all) => {
    const last = i === all.length - 1;
    const weight = last ? `font-weight:600;font-size:16px;color:${inks.strong};padding-top:6px` : "";
    return html`<tr><td colspan="4" align="right" style="text-align:right;padding:${i === 0 ? 10 : 2}px 0 2px;${weight}">${name}</td><td align="right" style="text-align:right;white-space:nowrap;padding:${i === 0 ? 10 : 2}px 0 2px 12px;${weight}">${value}</td></tr>`;
  })}</tfoot></table></td></tr>${
    sheet.notQuoted.length > 0 &&
    html`
<tr><td style="padding:14px 0 0"><strong style="font-weight:600">Not on this quote</strong>${sheet.notQuoted.map(
      ({ text, reason }) => html`<br><em>${text}</em> <span style="${QUIET}">${reason}</span>`,
    )}</td></tr>`
  }
<tr><td style="padding:14px 0 0;${QUIET}">${sheet.notes.map((note, i) => html`${i > 0 && html`<br>`}${note}`)}</td></tr>
</table>`;
}

/** Paragraphs typed by a person, with their line breaks. */
const paragraphs = (message: string): Markup =>
  new Markup(
    message
      .trim()
      .split(/\n{2,}/)
      .map((part) => `<p style="margin:0 0 14px;${BASE}">${escapeHtml(part).replaceAll("\n", "<br>")}</p>`)
      .join(""),
  );

/** message is what the rep wrote; left out, the suggested one is used. */
export function quoteEmail(quote: Quote, brand: Brand, message = quoteMessage(quote, brand)): QuoteEmail {
  return {
    subject: emailSubject(quote),
    text: `${message.trim()}\n\n${"-".repeat(40)}\n\n${quoteText(quote, brand)}\n`,
    html: html`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${emailSubject(quote)}</title></head>
<body style="margin:0;padding:16px;background:#ffffff;${BASE}">${paragraphs(message)}
<div style="height:10px;line-height:10px">&nbsp;</div>
${quoteTable(quote, brand)}
</body></html>
`.text,
  };
}

