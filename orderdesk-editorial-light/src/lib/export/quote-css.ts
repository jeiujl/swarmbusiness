import type { FormInks } from "@/lib/export/color";
import {
  CLOSING,
  COLUMN,
  CONTENT,
  FOOTER,
  GUTTER,
  LETTERHEAD,
  PAGE,
  PARTY,
  ROW,
  RUNNING_HEAD,
  SIGN,
  SKIPPED,
  STRIP,
  TABLE_HEAD,
  TEXT,
} from "@/lib/export/quote-layout";

/** Styles for the HTML quote. They use the measures the PDF uses, in points. */

const INK2 = "#475569";
const INK3 = "#64748b";
const FALLBACK = `system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif`;

const columns = Object.entries({
  at: COLUMN.position,
  item: COLUMN.item,
  when: COLUMN.availability,
  qty: COLUMN.qty,
  uom: COLUMN.uom,
  price: COLUMN.price,
  ext: COLUMN.extended,
})
  .map(([name, width]) => `.c-${name}{width:${width}pt}`)
  .join("");

const onPaper = (inks: FormInks) => `
.quote{font:400 ${TEXT.size}pt/${TEXT.line}pt var(--quote-font,"Public Sans",${FALLBACK});color:#0f172a;text-align:left;-webkit-text-size-adjust:100%;font-variant-numeric:normal}
.quote *{box-sizing:border-box;margin:0;padding:0;font-size:inherit;line-height:inherit}
.quote a{color:inherit;text-decoration:none}
.quote a:hover{text-decoration:underline}
.quote .hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.page{display:flex;flex-direction:column;width:${PAGE.width}pt;height:${PAGE.height}pt;padding:${PAGE.top}pt ${PAGE.side}pt ${PAGE.bottom}pt;background:#fff;overflow:hidden;position:relative}
.title{font-size:16pt;line-height:20pt;font-weight:600;letter-spacing:-.2pt}
.strong{font-weight:600}
.label,.strip dt,.quote th{color:${inks.label};font-weight:400}
.head{display:flex;justify-content:space-between;padding-bottom:${LETTERHEAD.gap - LETTERHEAD.rule}pt;margin-bottom:${LETTERHEAD.gap}pt;border-bottom:${LETTERHEAD.rule}pt solid ${inks.accent};color:${INK2}}
.head .title,.head .strong{color:#0f172a}
.logo{display:block;height:${LETTERHEAD.logo - 4}pt;max-width:210pt;margin-bottom:4pt;object-fit:contain;object-position:0 0}
.reach{display:flex;flex-wrap:wrap;column-gap:7pt}
.about{text-align:right}
.parties{display:flex;margin-bottom:${PARTY.gap}pt}
.parties>div{width:${CONTENT / 3}pt;padding-right:12pt}
.parties .label{line-height:${PARTY.label}pt}
.strip{display:flex;border:${ROW.rule}pt solid ${inks.hairline}}
.strip>div{padding:${STRIP.padY - ROW.rule}pt ${STRIP.padX}pt ${STRIP.padY}pt}
.strip>div+div{border-left:${ROW.rule}pt solid ${inks.hairline}}
.strip dd{font-size:${TEXT.strong}pt;font-weight:600}
.facts{margin-bottom:${STRIP.gap}pt}
.sign{height:${SIGN.height}pt;flex:none}
.running{display:flex;justify-content:space-between;height:${RUNNING_HEAD}pt;color:${INK2}}
.quote table{width:${CONTENT}pt;table-layout:fixed;border-collapse:separate;border-spacing:0}
${columns}
.quote th{height:${TABLE_HEAD}pt;padding-top:4pt;text-align:left;vertical-align:top;border-bottom:${ROW.rule}pt solid ${inks.accent}}
.quote .num{text-align:right}
.quote td{padding-top:${ROW.pad + 0.9}pt;vertical-align:top;border-bottom:${ROW.rule}pt solid ${inks.hairline}}
.quote td.item{padding-top:${ROW.pad}pt}
.mpn{font-size:${TEXT.strong}pt;font-weight:600}
.brand{color:${INK2};margin-left:4pt}
.note{width:${COLUMN.item + COLUMN.availability - GUTTER}pt;position:relative;color:${INK2}}
.at{color:${inks.label}}
.at,.qty,.price,.ext,.totals dd{font-variant-numeric:tabular-nums;letter-spacing:-.25pt}
.qty,.price,.ext{text-align:right;white-space:nowrap}
.quote .uom{padding-left:${COLUMN.uomGap}pt}
.skipped h2{height:${SKIPPED.heading}pt;padding-top:8pt;font-weight:600}
.ask{display:flex;padding:${ROW.pad}pt 0 0 ${COLUMN.position}pt;border-bottom:${ROW.rule}pt solid ${inks.hairline}}
.ask>p:first-child{width:${COLUMN.item}pt;padding-right:${GUTTER}pt}
.ask>p+p{color:${INK2}}
.closing{display:flex;justify-content:space-between;padding-top:${CLOSING.gap}pt}
.notes{width:${CLOSING.notes}pt;color:${INK2}}
.notes .strong{color:#0f172a}
.notes p+p{margin-top:${CLOSING.noteGap}pt}
.totals{width:${CLOSING.totals}pt}
.totals>div{display:flex;justify-content:space-between;height:${CLOSING.totalsLine}pt}
.totals dt{color:${INK2}}
.totals .total{height:${CLOSING.totalLine}pt;margin-top:${CLOSING.totalGap}pt;padding-top:5pt;border-top:${LETTERHEAD.rule}pt solid ${inks.accent};color:${inks.strong};font-size:12pt;line-height:15pt;font-weight:600}
.total dt{color:inherit}
.whole{white-space:nowrap}
.spring{flex:1 1 auto;min-height:${SIGN.gap}pt}
.foot{display:flex;justify-content:space-between;height:${FOOTER}pt;padding-top:${FOOTER - TEXT.line}pt;color:${INK3}}
`;

/** On a phone the pages run together, and each line of the order becomes a small block. */
const onPhone = (inks: FormInks) => `
@media screen and (max-width:700px){
.quote{font-size:14px;line-height:20px}
.quote br.b{display:none}
.page{width:auto;height:auto;padding:0 16px;overflow:visible}
.page:first-child{padding-top:20px}
.page.last{padding-bottom:20px}
.running,.page:not(.last) .foot,.spring,.again,.quote thead,.quote colgroup{display:none}
.title{font-size:20px;line-height:26px}
.head{display:block;padding-bottom:14px;margin-bottom:14px}
.reach span{overflow-wrap:anywhere}
.about{text-align:left;margin-top:14px}
.parties{flex-wrap:wrap;margin-bottom:16px;row-gap:14px}
.parties>div{width:50%}
.parties>div:last-child{width:100%}
.parties .label{line-height:20px}
.strip{flex-wrap:wrap;border-width:1px 0 0 1px}
.strip>div,.strip>div+div{width:50%!important;flex:1 1 50%;padding:8px 10px;border:solid ${inks.hairline};border-width:0 1px 1px 0}
.strip dd{font-size:15px;min-height:20px}
.sign{height:auto;margin-top:20px}
.sign>div:first-child{width:100%!important;flex-basis:100%;min-height:64px}
.facts{margin-bottom:8px}
.quote table,.quote tbody{display:block;width:auto}
.quote tr{display:grid;grid-template-columns:26px auto auto auto 1fr;height:auto!important;padding:10px 0;border-bottom:1px solid ${inks.hairline}}
.quote td,.quote td.item{padding:0;border:0}
.item{grid-column:2/-1}
.mpn{font-size:15px}
.brand{margin-left:4px}
.note{width:auto;margin-top:0!important}
.when{grid-column:2/-1;color:${INK2}}
.quote .qty{grid-column:2}
.quote .uom{padding:0 0 0 5px}
.price::before{content:"at";padding:0 5px;color:${INK2};letter-spacing:0}
.quote .price{text-align:left}
.ext{font-weight:600}
.skipped h2{height:auto;padding:16px 0 4px}
.ask{display:block;height:auto!important;padding:10px 0}
.ask>p:first-child{width:auto;padding:0}
.closing{flex-direction:column-reverse;gap:16px;padding-top:12px}
.notes,.totals{width:auto}
.notes p+p{margin-top:6px}
.totals>div{height:auto;padding:2px 0}
.totals .total{height:auto;margin-top:6px;padding-top:10px;font-size:18px;line-height:24px}
.foot{height:auto;padding-top:16px}
}
`;

/** For the pages shown inside another page, which brings its own background. */
export const sheetCss = (inks: FormInks): string => onPaper(inks) + onPhone(inks);

/** For the HTML file: white sheets on a grey desk, and one sheet per page when printed. */
export const quoteCss = (inks: FormInks): string => `
@page{size:letter;margin:0}
html{background:#eef2f6}
body{margin:0}
${onPaper(inks)}
@media screen and (min-width:701px){
main.quote{padding:24px 0}
main .page{margin:0 auto 24px;box-shadow:0 0 0 1px rgba(15,23,42,.06),0 2px 6px rgba(15,23,42,.08),0 12px 32px rgba(15,23,42,.08)}
}
${onPhone(inks)}
@media screen and (max-width:700px){html{background:#fff}}
@media print{
html{background:none}
.quote{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{height:${PAGE.height - 1}pt;break-after:page;break-inside:avoid}
.page.last{break-after:auto}
}
`;
