import { formInks } from "@/lib/export/color";
import { breakable, html, htmlFile, mailLink, type Markup } from "@/lib/export/html";
import { drawChart } from "@/lib/export/report-chart";
import { columnWidths } from "@/lib/export/report-columns";
import { reportCss, reportSheetCss } from "@/lib/export/report-css";
import {
  NAMED,
  type Cell,
  type Chart,
  type Figure,
  type Report,
  type Section,
  type Table,
} from "@/lib/export/report-model";
import { textWidth } from "@/lib/export/text-fit";
import type { Brand } from "@/lib/types";

/**
 * A report as a web page. The sheet in the app and the HTML file are drawn
 * here, by the same code. Only the app's copy has links, because an address in
 * someone's own browser leads nowhere from a file.
 */

interface Drawing {
  brand: Brand;
  links: boolean;
  /** The heading above the report is the app's own when it is shown there. */
  top: 1 | 2;
}

const heading = (level: number, kind: string, text: string | Markup): Markup =>
  level === 1
    ? html`<h1 class="${kind}">${text}</h1>`
    : level === 2
      ? html`<h2 class="${kind}">${text}</h2>`
      : html`<h3 class="${kind}">${text}</h3>`;

/* ------------------------------------------------------------------ */
/* Head                                                                */
/* ------------------------------------------------------------------ */

const lines = (texts: (string | null | false)[]) => texts.filter(Boolean).map((text) => html`<p>${text}</p>`);

/** For the desk's own reading: what it is on the left, whose it is on the right. */
const deskHead = ({ title, subject, period, scope, made }: Report, { brand, top }: Drawing) => html`
<header class="head"><div>${
  subject ? heading(top, "title", html`${subject} <span class="kind">${title}</span>`) : heading(top, "title", title)
}${lines([period, scope])}</div>
<div><p class="strong">${brand.name}</p>${lines([made, "Internal, not for customers"])}</div></header>`;

/** For a customer: the company's letterhead, as on a quote. */
function letterhead({ title, subject, period }: Report, { brand, top }: Drawing) {
  const address = brand.address.filter(Boolean).join(", ");
  return html`
<header class="head"><div>${
    brand.logo
      ? html`<img class="logo" src="${brand.logo}" alt="${brand.name}">${lines([[brand.name, address].filter(Boolean).join(", ")])}`
      : html`<p class="title">${brand.name}</p>${lines([brand.tagline, address])}`
  }<p>${brand.phone} ${mailLink(brand.email, title)}</p></div>
<div>${heading(top, "title", title)}${lines([subject, period])}</div></header>`;
}

/** How many there are and how wide the widest is, in ems, decide how large they can be set. */
const widest = (items: Figure[]) => Math.max(...items.map(({ value }) => textWidth(value, 1, 600))).toFixed(2);

const figures = (items: Figure[]) =>
  items.length > 0 &&
  html`
<dl class="figures" style="--n:${items.length};--em:${widest(items)}">${items.map(
    ({ label, value, note }) => html`<div><dt>${label}</dt><dd>${value}</dd>${note && html`<dd>${note}</dd>`}</div>`,
  )}</dl>`;

const facts = (items: Figure[] = []) =>
  items.length > 0 &&
  html`
<dl class="facts">${items.map(({ label, value }) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`)}</dl>`;

const points = ({ points: list }: Report, { top }: Drawing) =>
  list &&
  html`
<section class="points">${heading(top + 1, "heading", list.title)}<ul>${list.items.map((item) => html`<li>${item}</li>`)}</ul></section>`;

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

const pct = (part: number) => `${(part * 100).toFixed(2)}%`;

const linked = (text: string, href: string | undefined, { links }: Drawing) =>
  links && href ? html`<a href="${href}">${breakable(text)}</a>` : breakable(text);

/** The first few quotes, and the rest behind a click. */
function quotes(ids: string[], drawing: Drawing) {
  const one = (id: string) => html`<span class="id">${linked(id, `/quotes/${id}`, drawing)}</span>`;
  const list = (some: string[]) => some.map((id, i) => html`${i > 0 && ", "}${one(id)}`);
  if (ids.length <= NAMED + 1) return html`${list(ids)}`;
  const rest = ids.slice(NAMED);
  return html`${list(ids.slice(0, NAMED))} <details><summary>and ${rest.length} more</summary> ${list(rest)}</details>`;
}

const eachLine = (text: string) =>
  html`${text.split("\n").map((line) => html`<span class="line">${breakable(line)}</span>`)}`;

function content(cell: Cell, drawing: Drawing) {
  const text = cell.quotes
    ? quotes(cell.quotes, drawing)
    : cell.text.includes("\n")
      ? eachLine(cell.text)
      : linked(cell.text, cell.href, drawing);
  return html`${cell.said ? html`<i>${text}</i>` : text}${cell.under && html`<span class="under">${breakable(cell.under)}</span>`}`;
}

function row(cells: Cell[], { head }: Table, drawing: Drawing) {
  return html`
<tr>${cells.map((cell, at) => {
    const { header, right, share } = head[at];
    const kind = [right && "num", !right && share >= 2 && "long", !cell.text && "void"].filter(Boolean).join(" ");
    return at === 0
      ? html`<th scope="row" class="${kind}">${content(cell, drawing)}</th>`
      : html`<td class="${kind}" data-label="${header}">${content(cell, drawing)}</td>`;
  })}</tr>`;
}

function tableOf(table: Table, half: boolean | undefined, drawing: Drawing) {
  const { head, rows, total, empty, more, name } = table;
  if (rows.length === 0) return html`<p class="none">${empty}</p>`;
  return html`
<table class="${!half && head.length > 3 && "wide"}"><caption class="hidden">${name}</caption>
<colgroup>${columnWidths(table, half).map((width) => html`<col style="width:${pct(width)}">`)}</colgroup>
<thead><tr>${head.map(({ header, right }) => html`<th scope="col" class="${right && "num"}">${header}</th>`)}</tr></thead>
<tbody>${rows.map((cells) => row(cells, table, drawing))}
</tbody>${total && html`<tfoot>${row(total, table, drawing)}</tfoot>`}</table>${
    more > 0 && html`<p class="more">And ${more} more.</p>`
  }`;
}

/* ------------------------------------------------------------------ */
/* Chart                                                               */
/* ------------------------------------------------------------------ */

function chartOf(chart: Chart) {
  const { ticks, columns, summary } = drawChart(chart);
  // Digits of equal width are seven tenths of the size. Eight pixels keep them off the plot.
  const gutter = Math.max(...ticks.map(({ label }) => (label ? Math.ceil(label.length * 12 * 0.7) + 8 : 0)));
  const named = columns.filter(({ short }) => short !== null);
  return html`
<div class="chart" role="img" aria-label="${summary}" style="padding:20px 0 24px ${gutter}px"><div class="plot">${ticks.map(
    ({ at, label }) => html`<p class="tick" style="bottom:${pct(at)}"><span>${label}</span></p>`,
  )}
<div class="bars">${columns.map(
    ({ height, text, short, long, labelled }) => html`
<div class="bar${labelled && " named"}${chart.labelled && " each"}" title="${long}: ${text}"><b style="bottom:${pct(height)}">${text}</b>${
      height > 0 && html`<i style="height:${pct(height)}"></i>`
    }${short && html`<span class="name${named.length > 6 && named.findIndex((one) => one.long === long) % 2 === 1 && " minor"}">${short}</span>`}</div>`,
  )}</div></div></div>`;
}

/* ------------------------------------------------------------------ */

const sectionOf = ({ title, note, chart, table, half }: Section, drawing: Drawing) => html`
<section>${heading(drawing.top + 1, "heading", title)}${note && html`<p class="about">${note}</p>`}${chart && chartOf(chart)}${
  !chart?.labelled && tableOf(table, half, drawing)
}</section>`;

/** Sections that take half the width stand side by side. */
function body(sections: Section[], drawing: Drawing) {
  const drawn: Markup[] = [];
  for (let at = 0; at < sections.length; at++) {
    const [left, right] = [sections[at], sections[at + 1]];
    if (left.half && right?.half) {
      drawn.push(html`<div class="pair">${sectionOf(left, drawing)}${sectionOf(right, drawing)}</div>`);
      at++;
    } else drawn.push(sectionOf(left, drawing));
  }
  return drawn;
}

function sheet(report: Report, drawing: Drawing): Markup {
  const { lead, empty, notes } = report;
  const head = report.forCustomer ? letterhead(report, drawing) : deskHead(report, drawing);
  if (empty) {
    return html`${head}
<div class="blank"><p class="title">${empty.title}</p><p>${empty.body}</p></div>`;
  }
  return html`${head}
<p class="lead">${lead}</p>${facts(report.facts)}${figures(report.figures)}${points(report, drawing)}${body(report.sections, drawing)}
<footer class="notes">${notes.map((note) => html`<p>${note}</p>`)}</footer>`;
}

/** The sheet with its own styles, for showing inside the app. */
export const reportSheetHtml = (report: Report, brand: Brand): string =>
  `<style>${reportSheetCss(formInks(brand.accent))}</style><article class="report"><div class="sheet">${
    sheet(report, { brand, links: true, top: 2 }).text
  }</div></article>`;

/** A complete HTML file. Give it the fonts from html-fonts.ts and it looks the same everywhere. */
export function reportHtml(report: Report, brand: Brand, fontCss = ""): string {
  const name = [report.subject, report.title].filter(Boolean).join(", ");
  const foot = { left: report.forCustomer ? brand.name : `${brand.name}, internal`, title: name };
  return htmlFile({
    title: [name, report.period].filter(Boolean).join(", "),
    css: fontCss + reportCss(formInks(brand.accent), foot),
    body: `<main class="report"><div class="sheet">${sheet(report, { brand, links: false, top: 1 }).text}</div></main>`,
  });
}
