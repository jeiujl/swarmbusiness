import { Markup, html } from "@/lib/export/html";
import type { BusinessCase, SwingRow } from "@/lib/roi-case";

/**
 * The business case as one web page with nothing to load: open it from a mail,
 * read it on a phone, or print it on two sheets.
 */

const FALLBACK = `system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;

const CSS = `
:root{--ink:#0f172a;--ink-2:#475569;--ink-3:#5c6b82;--line:#e2e8f0;--carbon:#3450b5}
*{box-sizing:border-box;margin:0}
body{background:#fff;color:var(--ink);font:400 15px/22px "Public Sans",${FALLBACK};-webkit-text-size-adjust:100%}
main{max-width:800px;margin:0 auto;padding:48px 32px 72px}
a{color:var(--carbon);text-underline-offset:3px}
h1,.from{font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.01em}
h2{font-size:18px;line-height:26px;font-weight:600;margin-top:40px}
h3,dt,th{font-weight:400}
header{display:flex;justify-content:space-between;gap:12px 32px;padding-bottom:16px;border-bottom:2px solid var(--carbon)}
header p:not(.from),.quiet,.steps dt{color:var(--ink-2)}
header>div+div{max-width:60%;text-align:right;text-wrap:balance}
.opening{max-width:66ch;margin-top:20px;font-size:17px;line-height:26px}
.figures{display:flex;flex-wrap:wrap;gap:20px 0;margin-top:24px}
.figures>div{flex:1 1 180px;padding:0 20px;border-left:1px solid var(--line)}
.figures>div:first-child{padding-left:0;border-left:0}
.figures dt,.label,thead th{color:var(--ink-3)}
.figures dd:nth-child(2){font-size:26px;line-height:34px;font-weight:600;letter-spacing:-.01em}
.figures dd,.label{font-size:14px;line-height:20px;color:var(--ink-2)}
.figures dd:nth-child(2){color:var(--ink)}
.statement{margin-top:12px;border-top:1px solid var(--ink)}
.row{display:flex;justify-content:space-between;gap:24px}
.row>:last-child,td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.part{padding:12px 0;border-bottom:1px solid var(--line);break-inside:avoid}
.part>.row{font-weight:600}
.part>.row h3{font-weight:600}
.steps{padding:6px 0 0 20px;font-size:14px;line-height:22px}
.foot{padding:9px 0}
.foot.last{border-top:1px solid var(--ink);border-bottom:3px double var(--ink);font-weight:600;font-size:18px}
.after{margin-top:12px;max-width:68ch}
table{width:100%;margin-top:12px;border-collapse:collapse;font-size:14px;line-height:20px}
th,td{padding:8px 12px 8px 0;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}
td:last-child,th:last-child{padding-right:0}
thead th{border-bottom-color:var(--ink-3)}
.used{font-weight:600}
.small{margin-top:10px;font-size:14px;line-height:20px;overflow-wrap:anywhere}
.swings{margin-top:12px;font-size:14px;line-height:20px}
.swing{display:grid;grid-template-columns:minmax(0,1fr) 230px 170px;gap:0 16px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line);break-inside:avoid}
.swing>:last-child{text-align:right;font-variant-numeric:tabular-nums}
.track{position:relative;height:20px}
.track i{position:absolute;top:5px;height:10px;background:var(--bar);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.track b{position:absolute;top:0;height:20px;width:1px;margin-left:-.5px;background:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.left-out{display:flex;flex-wrap:wrap;gap:16px 32px;margin-top:8px}
.left-out>div{flex:3 1 300px}
.left-out>div+div{flex:2 1 220px}
.left-out p+p{margin-top:4px}
@media (max-width:640px){
main{padding:28px 20px 48px}
header{flex-direction:column}
header>div+div{max-width:none;text-align:left}
.figures>div{flex-basis:100%;padding:0;border:0}
.steps{padding-left:0}
.steps .row{gap:16px}
thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
tbody tr{display:grid;grid-template-columns:1fr auto;gap:0 16px;padding:10px 0;border-bottom:1px solid var(--line)}
tbody th,tbody td{padding:0;border:0}
tbody td.at::before{content:"Breaks even at "}
.swing .quiet{display:block}
tbody td.breaks,tbody td.why{grid-column:1/-1;text-align:left;color:var(--ink-2)}
.swing{grid-template-columns:1fr auto}
.track{grid-column:1/-1;order:3}
}`;

/** On paper: smaller type, and the assumptions start the second sheet. */
const PRINT = `
body{font-size:9.5pt;line-height:13pt}
main{max-width:none;padding:0}
h1,.from{font-size:16pt;line-height:20pt}
h2{font-size:12pt;line-height:16pt;margin-top:16pt;break-after:avoid}
.opening{font-size:10.5pt;line-height:14.5pt;margin-top:10pt}
.figures{margin-top:10pt}
.figures dd:nth-child(2){font-size:16pt;line-height:21pt}
.figures dd,.label,.steps,table,.small,.swings{font-size:9pt;line-height:12pt}
.part{padding:6pt 0}
.steps{padding-top:2pt}
.steps,.steps .row{line-height:12.5pt}
.foot{padding:3pt 0}
.after{max-width:none;margin-top:5pt}
th,td{padding-top:3pt;padding-bottom:3pt}
tbody th{white-space:nowrap}
.swing{padding:1pt 0}
.small{margin-top:5pt}
.left-out{margin-top:3pt}
.left-out p+p{margin-top:1pt}
.assumes{break-before:page;margin-top:0}
.open{display:none}
a{color:inherit;text-decoration:none}`;

/** How far the total moves with each number, around where it stands now. */
function swingChart(swings: SwingRow[], total: number) {
  const ends = swings.flatMap(({ lower, higher }) => [lower, higher]);
  const low = Math.min(total, ...ends);
  const span = Math.max(total, ...ends) - low || 1;
  const at = (value: number) => ((value - low) / span) * 100;
  const bar = (value: number, color: string) => {
    const [from, to] = [at(value), at(total)].sort((a, b) => a - b);
    return html`<i style="--bar:${color};left:${from.toFixed(2)}%;width:${(to - from).toFixed(2)}%"></i>`;
  };
  return html`<div class="swings">${swings.map(
    ({ label, moved, lower, higher, range }) => html`
<div class="swing"><p>${label} <span class="quiet">${moved}</span></p>
<div class="track" aria-hidden="true">${bar(lower, "#94a3b8")}${bar(higher, "#3450b5")}<b style="left:${at(total).toFixed(2)}%"></b></div>
<p>${range}</p></div>`,
  )}</div>`;
}

function statement({ parts, foot }: BusinessCase) {
  return html`<div class="statement">${parts.map(
    ({ title, claim, value, steps }) => html`
<section class="part"><div class="row"><h3>${title}</h3><p>${value}</p></div>
<p class="quiet">${claim}</p>
<dl class="steps">${steps.map(
      ({ of, gives }) => html`<div class="row"><dt>${of}</dt><dd>${gives}</dd></div>`,
    )}</dl></section>`,
  )}${foot.map(
    ({ label, value }, i) =>
      html`<div class="row foot ${i === foot.length - 1 ? "last" : ""}"><p>${label}</p><p>${value}</p></div>`,
  )}</div>`;
}

function assumptions({ assumptions: rows, sample, sources }: BusinessCase) {
  const priced = rows.some(({ breaks }) => breaks);
  return html`
<p class="quiet">${
    priced
      ? "Breaks even at: how bad that number alone could be before the year stops paying."
      : "Change any of these in the calculator and the rest follows."
  }</p>
<table><thead><tr><th scope="col">Number</th><th scope="col" class="n">Used</th>${
    priced && html`<th scope="col" class="n">Breaks even at</th>`
  }<th scope="col">Where it comes from</th></tr></thead>
<tbody>${rows.map(
    ({ label, value, breaks, from, note }) => html`
<tr><th scope="row">${label}</th><td class="n used">${value}</td>${
      priced && html`<td class="n breaks ${/\d/.test(breaks ?? "") ? "at" : ""}">${breaks}</td>`
    }<td class="why">${from}. ${note}</td></tr>`,
  )}</tbody></table>
${sample && html`<p class="small quiet">${sample}</p>`}${sources.map(
    ({ label, url }) => html`<p class="small quiet">Source: ${label}. <a href="${url}">${url}</a></p>`,
  )}`;
}

const FILE = `${CSS}\n@page{size:letter;margin:.55in .6in}\n@media print{${PRINT}\n}`;
/** The first printed sheet, on a screen. */
const FIRST_SHEET = `${CSS}${PRINT}\nmain{padding:.55in .6in}\n.assumes,.assumes~*{display:none}`;

/** fonts is a block of font-face rules, or nothing to use the reader's own fonts. */
export const businessCaseHtml = (of: BusinessCase, fonts = "") => pageOf(of, fonts + FILE);

/** What the first sheet will look like, for a preview 8.5 by 11 inches. */
export const firstSheetHtml = (of: BusinessCase, fonts = "") => pageOf(of, fonts + FIRST_SHEET);

function pageOf(of: BusinessCase, css: string): string {
  const title = of.company ? `${of.title} for ${of.company}` : of.title;
  const page = html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style>${new Markup(css)}</style>
</head>
<body>
<main>
<header><div><p class="from">OrderDesk Pro</p><p>The quote desk for parts distributors</p></div>
<div><h1>${of.title}</h1><p>${of.date}</p>${of.company && html`<p>Prepared for ${of.company}</p>`}</div></header>
<p class="opening">${of.opening}</p>
<dl class="figures">${of.figures.map(
    ({ label, value, note }) => html`<div><dt>${label}</dt><dd>${value}</dd><dd>${note}</dd></div>`,
  )}</dl>
${of.stillSample ? html`<p class="after quiet">${of.stillSample}</p>` : ""}
<h2>How it is worked out</h2>
${statement(of)}
<p class="after quiet">${of.priceWords}</p>
<p class="after quiet">${of.check}</p>
${of.link ? html`<p class="after open"><a href="${of.link}">Open the calculator with these numbers</a></p>` : ""}
<h2 class="assumes">What it assumes</h2>${assumptions(of)}
<h2>Which number matters most</h2>
<p class="quiet">Each number a quarter lower, in grey, and a quarter higher, in blue. The line is the total now.</p>
${swingChart(of.swings, of.total)}
<h2>What was not counted</h2>
<div class="left-out"><div><h3 class="label">Would make it smaller</h3>${of.notCounted.smaller.map(
    (item) => html`<p>${item}</p>`,
  )}</div><div><h3 class="label">Would make it bigger</h3>${of.notCounted.bigger.map(
    (item) => html`<p>${item}</p>`,
  )}</div></div>
</main>
</body>
</html>
`;
  return page.text;
}
