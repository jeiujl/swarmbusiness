import type { FormInks } from "@/lib/export/color";
import { SHEET } from "@/lib/export/report-columns";

/** Styles for reports, the same on screen, in the HTML file and on a printed page. */

const FALLBACK = `system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;

const CHART_HEIGHT = 152;

const onPaper = ({ accent, strong }: FormInks) => `
.report{--sides:${2 * SHEET.side}px;--line:#e2e8f0;--quiet:#475569;--label:#5c6b82;container-type:inline-size;max-width:${SHEET.width}px;margin:0 auto;background:#fff;color:#0f172a;font:400 14px/20px var(--sheet-font,"Public Sans",${FALLBACK});text-align:left;-webkit-text-size-adjust:100%}
.report *{box-sizing:border-box;margin:0;padding:0;font-size:inherit;line-height:inherit}
.sheet{padding:48px ${SHEET.side}px 56px}
.report a{color:inherit;text-decoration:underline;text-decoration-color:#94a3b8;text-decoration-thickness:1px;text-underline-offset:3px}
.report a:hover{text-decoration-color:currentColor}
.report :focus-visible{outline:2px solid #3450b5;outline-offset:2px;border-radius:2px}
.report .hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.strong{font-weight:600}
.head{display:flex;justify-content:space-between;gap:8px 32px;padding-bottom:16px;border-bottom:2px solid ${accent};color:var(--quiet)}
.head>div+div{flex:none;max-width:50%;text-align:right}
.head .title{color:#0f172a;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.01em;text-wrap:balance}
.head .kind{display:block;color:var(--quiet);font-size:14px;line-height:20px;font-weight:400;letter-spacing:0}
.head .strong{color:#0f172a}
.logo{display:block;height:50px;max-width:280px;margin-bottom:6px;object-fit:contain;object-position:0 0}
.lead{max-width:64ch;margin-top:24px;font-size:16px;line-height:25px;text-wrap:pretty}
.facts{display:flex;flex-wrap:wrap;gap:4px 24px;margin-top:16px}
.facts div{display:flex;gap:6px}
.facts dt,.figures dt,.report thead th,.tick,.name{color:var(--label);font-weight:400}
.figures{--columns:var(--n);--gap:40px;--largest:22px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);margin-top:24px}
.figures>div{display:grid;grid-row:span 3;grid-template-rows:subgrid;padding:0 20px;border-left:1px solid var(--line)}
.figures>div:first-child{padding-left:0;border-left:0}
.figures>div:last-child{padding-right:0}
.figures dd{font-size:20px;font-size:min(var(--largest),calc(((100cqi - var(--sides))/var(--columns) - var(--gap))/var(--em)));line-height:30px;font-weight:600;letter-spacing:-.01em}
.figures dd+dd{color:var(--quiet);font-size:13px;line-height:18px;font-weight:400;letter-spacing:0}
.report section{margin-top:36px}
.points ul{max-width:76ch;margin-top:6px;padding-left:18px;list-style:disc}
.points li{padding-left:2px;margin-top:4px;text-wrap:pretty}
.points li::marker{color:#94a3b8}
.report .heading{font-size:16px;line-height:22px;font-weight:600}
.about{max-width:68ch;margin-top:2px;color:var(--quiet);font-size:13px;line-height:19px;text-wrap:pretty}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 ${SHEET.between}px}
.report table{width:100%;margin-top:8px;border-collapse:collapse;font-size:13px;line-height:18px}
.report th,.report td{padding:8px 0 8px 12px;font-weight:400;text-align:left;vertical-align:top;border-bottom:1px solid var(--line);overflow-wrap:break-word}
.report tr>:first-child{padding-left:0}
.report thead th{padding-bottom:6px;vertical-align:bottom;border-bottom-color:#94a3b8}
.report .num{text-align:right;font-variant-numeric:tabular-nums}
.report tbody .num,.report tfoot .num{white-space:nowrap}
.report tfoot th,.report tfoot td{border-bottom:0;font-weight:600}
.line{display:block}
.line+.line{margin-top:4px}
.under{display:block;color:var(--quiet);font-size:12px;line-height:17px}
.none,.more{margin-top:8px;padding:8px 0;color:var(--quiet);font-size:13px;line-height:18px}
.none{margin:0}
.more{margin:0}
.report details{display:inline}
.report summary{display:inline;cursor:pointer;color:var(--quiet);text-decoration:underline dotted #94a3b8;text-underline-offset:3px;list-style:none}
.report summary::-webkit-details-marker{display:none}
.report details[open]{display:block;margin-top:2px}
.id,.whole{white-space:nowrap}
.chart{margin-top:14px}
.plot{position:relative;height:${CHART_HEIGHT}px}
.tick{position:absolute;left:0;right:0;height:0;border-top:1px solid var(--line);font-size:12px;line-height:16px;font-variant-numeric:tabular-nums}
.tick:first-child{border-top-color:#94a3b8}
.tick span{position:absolute;right:calc(100% + 8px);top:-8px;white-space:nowrap}
.bars{position:absolute;inset:0;display:flex}
.bar{flex:1 1 0;min-width:0;position:relative;display:flex;justify-content:center;align-items:flex-end}
.bar i{width:62%;min-width:2px;max-width:24px;border-radius:4px 4px 0 0;background:${strong}}
.bar b{position:absolute;margin-bottom:3px;padding:0 2px;background:#fff;font-size:12px;line-height:16px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums;visibility:hidden}
.bar.named b,.bar:hover b{visibility:visible}
.bars:hover .named:not(.each):not(:hover) b{visibility:hidden}
.name{position:absolute;top:calc(100% + 6px);font-size:12px;line-height:16px;white-space:nowrap}
.chart+table{margin-top:36px}
.blank{padding:56px 0 24px}
.blank .title{font-size:18px;line-height:26px;font-weight:600}
.blank p{max-width:56ch;margin-top:4px;color:var(--quiet)}
.notes{margin-top:40px;padding-top:14px;border-top:1px solid var(--line);color:var(--quiet);font-size:12px;line-height:18px}
.notes p{max-width:84ch}
.notes p+p{margin-top:6px}
`;

/**
 * With a little less room than a page has, the margins give way. With much
 * less, the figures stand two by two, and a row of a wide table becomes a small
 * block with every number under its heading. A printed page is never that small,
 * but it measures less than some screens, so this is for screens alone.
 */
const onPhone = `
@media screen{
@container (max-width:800px){
.sheet{--sides:72px;padding:40px 36px 48px}
}
@container (max-width:700px){
.sheet{--sides:40px;padding:24px 20px 32px}
.head{display:block}
.head>div+div{max-width:none;margin-top:12px;text-align:left}
.figures{--columns:2;--gap:16px;--largest:18px;grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}
.figures>div:nth-child(n+3){margin-top:20px}
.figures>div,.figures>div:last-child{padding:0 16px}
.figures>div:nth-child(odd){padding-left:0;border-left:0}
.figures>div:nth-child(even){padding-right:0}
.figures dd{line-height:26px}
.pair{display:block}
.wide,.wide tbody,.wide tfoot{display:block}
.wide colgroup,.wide thead{display:none}
.report .wide tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px;padding:12px 0;border-bottom:1px solid var(--line)}
.report .wide tfoot tr{border-bottom:0}
.report .wide th,.report .wide td{padding:0;border:0;text-align:left}
.report .wide tr>:first-child,.report .wide .long{grid-column:1/-1}
.report .wide tbody tr>:first-child{font-weight:600}
.wide [data-label]::before{content:attr(data-label);display:block;color:var(--label);font-size:12px;line-height:17px;font-weight:400}
.wide .void{display:none}
.whole{white-space:normal}
.name.minor{display:none}
}
}
@media (pointer:coarse){
.report td a,.report th a,.report summary{display:inline-block;padding:10px 0;margin:-10px 0}
}
`;

/** High contrast drops every background, and a column is nothing else. */
const inContrast = `
@media (forced-colors:active){
.bar i{forced-color-adjust:none;background:CanvasText}
}
`;

/** Type and spacing come out at the size they have in the PDF, so both break their pages alike. */
const onPrint = `
@media print{
.report{max-width:none;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.report a{text-decoration:none}
.sheet{--sides:0px;padding:0;zoom:.925}
.head{padding-bottom:12px}
.lead{margin-top:14px;font-size:14.5px;line-height:20px}
.facts{gap:0 20px;margin-top:8px;font-size:13px;line-height:17px}
.figures{margin-top:12px;font-size:13px;line-height:17px}
.figures dd{line-height:28px}
.figures dd+dd{line-height:17px}
.report section{margin-top:18px}
.points ul{margin-top:4px;font-size:13px;line-height:17px}
.points li{margin-top:2px}
.report table{margin-top:4px}
.report tfoot{display:table-row-group}
.report th,.report td{padding-top:5px;padding-bottom:5px;line-height:17px}
.report thead th{padding-bottom:5px}
.chart+table{margin-top:24px}
.none,.more{padding:4px 0}
.notes{margin-top:14px;padding-top:8px;line-height:17px}
.notes p+p{margin-top:2px}
.report tr,.figures,.chart,.pair,.notes{break-inside:avoid}
.report .heading,.about{break-after:avoid}
.report tbody tr:first-child,.report tfoot tr{break-before:avoid}
}
`;

/** For a report shown inside another page, which brings its own background. */
export const reportSheetCss = (inks: FormInks): string => onPaper(inks) + onPhone + inContrast + onPrint;

/** Any text as a string in a style sheet. Whatever could end it, or the style sheet, goes in by its number. */
const cssText = (text: string) =>
  `"${text.replace(/[^\p{L}\p{N} ,.]/gu, (sign) => `\\${sign.codePointAt(0)!.toString(16)} `)}"`;

/** At the foot of every printed page: whose it is, what it is, and which page. */
export interface Foot {
  left: string;
  title: string;
}

/** For the HTML file: a white sheet on a grey desk, and plain pages with numbers when it is printed. */
export const reportCss = (inks: FormInks, { left, title }: Foot): string => `
@page{size:letter;margin:.55in ${(SHEET.side / 96).toFixed(3)}in .6in;font:400 12px/16px "Public Sans",${FALLBACK};color:#5c6b82;@bottom-left{content:${cssText(left)}}@bottom-right{content:${cssText(`${title}, page `)} counter(page) " of " counter(pages);font-variant-numeric:tabular-nums}}
html{background:#eef2f6}
body{margin:0;padding:24px 0}
${onPaper(inks)}
.report{box-shadow:0 0 0 1px rgba(15,23,42,.06),0 2px 6px rgba(15,23,42,.08),0 12px 32px rgba(15,23,42,.08)}
${onPhone}${inContrast}
@media screen and (max-width:${SHEET.width}px){html{background:#fff}body{padding:0}.report{box-shadow:none}}
@media print{html{background:none}body{padding:0}}
${onPrint}`;
