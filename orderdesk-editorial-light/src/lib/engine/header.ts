import { boxesIn, type Box } from "@/lib/engine/boxes";
import { datesIn, isoOf } from "@/lib/engine/dates";
import { readDelivery, readRush } from "@/lib/engine/freight";
import type { Second } from "@/lib/engine/list-parts";
import { readNeedBy } from "@/lib/engine/need-by";
import { placesIn } from "@/lib/engine/places";
import { isPlate, type TextRow } from "@/lib/engine/rows";
import { sentencesOf } from "@/lib/engine/sentences";
import { trimSpan } from "@/lib/engine/text";
import type { Extracted, Span } from "@/lib/types";

/**
 * What a request says about the whole order: PO, job, when, where and how.
 * Whatever is read here is claimed, so that a PO number or a street number is
 * never taken for a quantity.
 */

export interface HeaderRead {
  po: Extracted<string> | null;
  job: Extracted<string> | null;
  needBy: Extracted<string> | null;
  rush: Extracted<string> | null;
  shipTo: Extracted<string> | null;
  delivery: "delivery" | "will-call";
  /** Words that belong to the header and to no line. */
  claims: Span[];
  /** What reads like an order in a row that belongs to the header: "Project: 3 contactors, 2 pole 30A". */
  passed: Span[];
  /** Days that cannot be right, for somebody to read: "need by 1/5" on the 12th, "Thursday, January 15" that is a Friday. */
  oddDays: Span[];
  /** A second PO, a second address and another day, for a part of the list further down. */
  seconds: Second[];
}

interface Page {
  raw: string;
  /** The same text in plain lower case. */
  text: string;
  today: Date;
  /** Whether a part number of ours stands there. */
  isPart?: (span: Span) => boolean;
  /** Where goods with a count start in a row, or null. `loose` when a plain description is enough. */
  orderIn?: (span: Span, loose: boolean) => number | null;
}

/** Runs a pattern over one row and hands back positions in the document. */
function* inRow(row: TextRow, pattern: RegExp): Generator<RegExpMatchArray & { start: number }> {
  for (const found of row.text.matchAll(pattern)) yield Object.assign(found, { start: row.start + found.index });
}

/** Where a captured group sits, given that it ends the match. */
const tailSpan = (found: RegExpMatchArray & { start: number }, group: string): Span => {
  const end = found.start + found[0].length;
  return { start: end - group.length, end };
};

const PO = /(?<![a-z\d])(?:p\.?\s?\/?\s?o\.?|purchase order|orden de compra)(?![a-z])(?!\s?box)(?:\s{3,40}(?:#|no\.?(?![a-z])|num(?:ber)?|nbr)|\s{0,2}(?:#|no\.?(?![a-z])|num(?:ber)?|nbr)?)\s{0,2}(?:is|will be|[:=#-])?\s{0,3}(?:#\s?)?([a-z\d][a-z\d/_.-]{1,24})/g;
/** The heading of a printed order, with its number on the row below. */
const PO_HEADING = /^\W{0,3}(?:purchase order|p\.?o\.?)\W{0,3}$/;
const PO_BELOW = /^\W{0,3}(?:(?:p\.?o\.? ?)?(?:#|no\.?(?![a-z])|num(?:ber)?|nbr)\s{0,3}[:=#-]?\s{0,3}(?:#\s?)?)([a-z\d][a-z\d/_.-]{1,24})(?=\s{2}|\W{0,3}$)/g;
/** "PO 4471.pdf" is the name of a file, and the PO is 4471. */
const NOT_PO = /\.(?:pdf|docx?|xlsx?|csv|txt|eml|msg|jpe?g|png|tiff?)$|[._/-]{1,5}$/;
const NO_PO = /^(?:tbd|n\/?a|none|pending|to|will|is|needed|required|attached|follows?|coming|later|and|for|no|with|when|once|if|asap|soon|on|please)$/;

/** What a scanner makes of a printed label: "P.0. N0." and "SH1P TO". No longer and no shorter. */
const asPrinted = (row: TextRow): TextRow => ({ ...row, text: row.text.replace(/(?<=[a-z]\.?)0(?=[a-z.: ])|0(?=[a-z])/g, "o").replace(/(?<=[a-z])1(?=[a-z])/g, "i") });

/** "Cancel PO 88121 and use PO 88140": the first is not the one for these goods. */
const NOT_THIS_PO = /\b(?:(?:same|just|exactly) (?:as|like)(?: on)?|like(?: on)?|as on|cancel(?:s|l?ed|l?ing)?|void|replac(?:es|ed|ing)|supersed(?:es|ed|ing)|instead of|disregard|ignore|not|was|old|previous|wrong|(?:status|update|eta|word|news|tracking|questions?|invoices?|credit|charged?)(?: [a-z]{2,10})? (?:of|on|for|about|against))(?: (?:the|our|my|under|on|old|last|wrong|previous|from|for)){0,3} ?\(?$/;

/** "PO 4471 was wrong, use PO 4472", "PO 4471 is cancelled". */
const WAS_WRONG = /^(?: (?:is|was|has been|got))(?: (?:the|a|my|our))? (?:wrong|cancel|void|old|closed|used|a mistake|a typo|last|for the (?:last|other|old))/;

/** What stands in the first box for something, if it could be that. */
function boxed({ raw }: Page, boxes: Box[], field: Box["field"], fits: RegExp): Extracted<string> | null {
  const box = boxes.find(({ start, end, ...one }) => one.field === field && fits.test(raw.slice(start, end)));
  return box ? { value: raw.slice(box.start, box.end), span: { start: box.start, end: box.end } } : null;
}

function readPo({ raw, text, orderIn }: Page, rows: TextRow[]): { value: Extracted<string> | null; others: Extracted<string>[]; claims: Span[] } {
  const claims: Span[] = [];
  const found: Extracted<string>[] = [];
  const printed = rows.map(asPrinted);
  for (const [i, row] of printed.entries()) {
    const isBelow = i > 0 && PO_HEADING.test(printed[i - 1].text);
    for (const said of [...inRow(row, PO), ...(isBelow ? inRow(row, PO_BELOW) : [])]) {
      const written = said[1].replace(NOT_PO, "");
      if (NO_PO.test(written)) continue;
      const start = said.start + said[0].length - said[1].length;
      const span = { start, end: start + written.length };
      const value = raw.slice(span.start, span.end);
      const labelled = /[:#=]/.test(said[0]);
      // "PO: VERBAL" is a PO. "PO coming tomorrow" is not.
      if (!/\d/.test(written) && !(labelled && value === value.toUpperCase() && value.length > 3)) continue;
      // "PO: 250 ft of 12-2 mc" is the order itself.
      if (/^\d{1,3}$/.test(written) && orderIn?.({ start, end: rows[i].end }, false) === start) continue;
      claims.push({ start: said.start, end: span.end });
      if (NOT_THIS_PO.test(text.slice(Math.max(row.start, said.start - 40), said.start)) || WAS_WRONG.test(text.slice(span.end, span.end + 40))) continue;
      // In the middle of a sentence another one is only spoken of: "same as PO 4460".
      if (found.length > 0 && said.start - row.start > 12) continue;
      if (!found.some((one) => one.value.toLowerCase() === value.toLowerCase())) found.push({ value, span });
    }
  }
  return { value: found[0] ?? null, others: found.slice(1), claims };
}

const JOB_LABEL = /^(?:job|project|jobsite|job site|site|proj)(?: (?:name|#|no\.?|number|ref))?\s?(?:[:=\t]|#|-(?= )| is\b)\s{0,4}(.{2,80})$/g;
const JOB_INLINE = /\b(?:job|project)(?: name)?(?: is|:) (?:called )?(?:the )?([a-z\d][a-z\d .'&-]{2,48}?)(?=[,.;!?(]|$| - | and | need| po\b)/g;
/** Never past another "for": in "looking for 2 QO230 for the Miller job" the job is Miller. */
const FOR_THE_JOB = /\b(?:for|on|at) (?:the |our |my )?((?:(?!(?:for|on|at|from|to|need|with)\b)[a-z\d][a-z\d'.&-]{0,20} ){1,5})(?:job|project|jobsite|site|remodel|build)\b/g;
const NOT_A_JOB = /^(?:plan room|web|ftp|bid|this|that|a|an|same|next|new|big|small|current|other|another|one|each|every|whole|rest|the|small|quick|any|different|upcoming|job|my|our|your)(?: (?:this|that|big|small|new|same|next|other|little|upcoming))?\s?$/;

const tidy = (value: string) => value.replace(/\s{1,40}/g, " ").replace(/[\s,.;:-]{1,10}$/, "").trim();

const NEEDS_IT = /[\s,.:;-]{0,4}\b(?:needs?|wants?|gets?|takes?|requires?)\s{0,4}$/i;

function readJob({ raw, orderIn }: Page, rows: TextRow[]): { value: Extracted<string>; claim: Span } | null {
  for (const [pattern, whole] of [[JOB_LABEL, true], [JOB_INLINE, false], [FOR_THE_JOB, false]] as const) {
    for (const row of rows) {
      for (const found of inRow(row, pattern)) {
        const at = found.start + found[0].indexOf(found[1]);
        // "Job #2231 needs 4 of these": the name ends where the order starts.
        const order = whole ? (orderIn?.({ start: at, end: row.end }, false) ?? null) : null;
        if (!whole && orderIn?.({ start: at, end: at + found[1].length }, false) != null) continue;
        const end = order === null ? at + found[1].length : at + raw.slice(at, order).replace(NEEDS_IT, "").length;
        const span = trimSpan(raw, { start: at, end });
        const value = tidy(raw.slice(span.start, span.end));
        if (value.length < 3 || NOT_A_JOB.test(value.toLowerCase()) || !/[a-z]{3}/i.test(value)) continue;
        const kept = { start: span.start, end: span.start + raw.slice(span.start, span.end).trimEnd().length };
        return { value: { value, span: kept }, claim: whole ? { start: row.start, end: order ?? row.end } : { start: found.start, end: found.start + found[0].length } };
      }
    }
  }
  return null;
}

const PLACE = /\b(?:shop|jobsite|job site|site|office|warehouse|yard|store|plant|dock|address on file|usual address|building|bldg|school|hospital|church|trailer)\b/;
/** "Delivery: 4 QO120" says what, and "Deliver to: Panel shop" says where. */
const SAYS_WHAT = /^deliver(?:y|ies)?\s?[:=-]/;
const SHIP_LABEL = /^(?:ship(?:ping)?(?: to)?(?: address)?|deliver(?:y)?(?: to)?(?: address)?|job ?site address|site address|enviar a|entregar en)\s?[:=-]\s{0,4}(.{0,160})$/g;
const SHIP_IT = /\b(?:ship|deliver|send|drop|bring|run|entregar|enviar)(?:ed|ped)?(?: (?:it|them|this|these|everything|all|that|the order|this order|the stuff|order))?(?: (?:out|off|over))? (?:to|at|en|a)\b(?: the)? ?(.{3,90}?)(?=[.;!?](?: |$)|$| by | before | asap| po\b| - |, (?:need|po|attn|by|and|thanks))/g;

interface ShipTo {
  value: Extracted<string>;
  claim: Span;
}

/** "1410 Harrison Ave" and "1410 Harrison Ave., Rockford" are one place. */
const isSamePlace = (one: string, other: string) => {
  const [a, b] = [one, other].map((place) => place.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  return a.startsWith(b) || b.startsWith(a);
};

/** "4 QO120 to", "send the following to our shop at": in front of a street. */
const GOES_THERE = /(?:\d.{0,60}|\b(?:send|ship|deliver|bring|drop|truck)\b[^.;!?]{0,60}) (?:to|at) $/;
/** "Drop the 120s to 1420 Harlem Rd" takes nothing off the list. */
const DROPS_THERE = /\bdrop (?:the|these|those|this|them|it|everything|all|my|our)\b[^.;,!?]{0,40}$/;

/** Every place they want goods at, the first one first. */
function readShipTo({ raw, orderIn }: Page, rows: TextRow[]): ShipTo[] {
  const places: ShipTo[] = [];
  const add = (place: ShipTo) => {
    if (!places.some(({ value }) => isSamePlace(value.value, place.value.value))) places.push(place);
  };
  const isPlace = (row: TextRow | undefined) => row !== undefined && !row.opens && placesIn(row).length > 0;
  for (let i = 0; i < rows.length; i++) {
    for (const found of inRow(rows[i], SHIP_LABEL)) {
      const first = tailSpan(found, found[1]);
      if (orderIn?.(first, SAYS_WHAT.test(found[0]) && placesIn(rows[i]).length === 0) != null) continue;
      const written: TextRow[] = [];
      let j = i + 1;
      // The address goes on below: a name, a street, a town.
      while (j <= i + 4 && rows[j] && !rows[j].opens && (isPlace(rows[j]) || isPlace(rows[j + 1]) || (j === i + 1 && !found[1]))) {
        written.push(rows[j++]);
      }
      const pieces = [...(found[1] ? [first] : []), ...written];
      const value = pieces.map((piece) => tidy(raw.slice(piece.start, piece.end))).filter(Boolean).join(", ");
      if (value.length < 3 || /^(?:asap|tbd|today|tomorrow|will call|pick ?up)\b/i.test(value) || datesIn(value.toLowerCase(), new Date(2000, 0, 1)).length > 0) continue;
      const span = { start: pieces[0].start, end: pieces[pieces.length - 1].end };
      add({ value: { value, span }, claim: { start: found.start, end: span.end } });
    }
  }
  if (places.length > 0) return places;
  for (const row of rows) {
    for (const found of inRow(row, SHIP_IT)) {
      if (!PLACE.test(found[1]) && placesIn({ ...row, start: 0, text: found[1] }).length === 0) continue;
      const span = trimSpan(raw, tailSpan(found, found[1]));
      add({ value: { value: tidy(raw.slice(span.start, span.end)), span }, claim: { start: found.start, end: span.end } });
    }
  }
  if (places.length > 0) return places;
  // "4 QO120 to 1420 Harlem Rd"
  for (const row of rows) {
    for (const place of placesIn(row)) {
      const before = row.text.slice(0, place.start - row.start);
      if (!GOES_THERE.test(before) || /\b(?:quotes?|invoices?|bills?|mail|closer?|next|from|is|are|was|we're|i'm)\b[^,.;]{0,30}$/.test(before)) continue;
      add({ value: { value: tidy(raw.slice(place.start, place.end)), span: { start: place.start, end: place.end } }, claim: { start: place.start - (DROPS_THERE.exec(before) ?? /(?:over )?(?:to|at) $/.exec(before)!)[0].length, end: place.end } });
    }
  }
  return places;
}

/** Rows with a label and a value that say nothing about parts. */
const LABELLED =
  /^\W{0,3}(?:attn|attention|contact|phone|tel|fax|cell|e-?mail|terms|account|acct|customer|cust|company|vendor|supplier|buyer|requested by|requestor|requester|ordered by|quote(?: (?:due|by|no|number|to))?|rfq|rfp|bid|proposal|page|date|address|bill to|sold to|tax|freight|fob|f\.o\.b|payment|deliver(?:y|ies)?|required|needed|need by|location|building|salesperson|sales rep|rep|ship via|shipping|reference|ref|po|p\.o\.|purchase order|job|project|site|subject|re|due|closing|cc|from|to(?! (?:be |go |send )?(?:return(?:ed)?|back|order(?:ed)?|buy|get|quote|price|ship|pick ?up)\b)|prepared by|approved by|department|dept|cost code|valid|subtotal|total|notes?)\b[^:\t\d]{0,24}(?::|#|\t)/;

/** Labels that may have the order itself behind them, and those of them that announce it. */
const BEFORE_AN_ORDER = /^\W{0,3}(?:attn|attention|contact|to|from|p\.?o\.?|purchase order|ref|reference|job|project|site|location|building|(needed|required|need by|quote|rfq|bid|proposal|deliver(?:y|ies)?|notes?))\b/;

/** Where an order starts behind a label: "Needed: 4 QO120". The label alone is no part of it. */
function orderBehind(row: TextRow, text: string, { orderIn }: Page): number | null {
  const label = BEFORE_AN_ORDER.exec(text);
  return (label && orderIn?.(row, label[1] !== undefined)) ?? null;
}

/** The head of a printed form, where the labels stand side by side: "P.O. NO.  44712    DATE  01/12/27". */
const FORM_LABEL =
  /(?<![a-z])(?:p\.?o\.? ?(?:no|num|number|#)|purchase order|(?:order|req|requisition|quote|rfq|cust|customer|vendor|job|acct|account) ?(?:no|num|number|#)|date|dept|department|buyer|requested by|ordered by|approved(?: by)?|(?:needed|required|due) by|ship (?:to|via)|terms|attn|f\.?o\.?b|phone|fax|page)(?![a-z])/g;
const isFormHead = ({ text }: TextRow) => {
  const labels = [...text.matchAll(FORM_LABEL)];
  return labels.length > 1 && /^\W{0,3}$/.test(text.slice(0, labels[0].index)) && / {2}|\t|:/.test(text.trim());
};

/** What a paper calls itself. */
const TITLE = String.raw`(?:request|invitation|call) (?:for|to) (?:quot(?:e|ation)s?|pric(?:es?|ing)|proposals?|bids?|tenders?)|(?:quot(?:e|ation)|pric(?:e|ing)|bid|parts?|materials?|purchase|stock|supply) (?:request|requisition|inquiry|enquiry|order|form|list)|r\.?f\.?[qp]\.?|quotation|requisition|inquiry|enquiry|order form`;
/** 26-0418, 2026-118, Q5520: three digits or more. */
const REFERENCE = String.raw`(?=(?:[a-z./-]{0,6}\d){3})[a-z\d][a-z\d./-]{1,20}`;
/**
 * The title with the number it goes by: "Request for quotation    RFQ no. 26-0418".
 * Behind a "no." or a "#" alone it has to end there: "Parts list  #12/2 romex" is an order.
 */
const NUMBER = String.raw`(?: ?(?:no|num|number|nbr|#)\.?)`;
const TITLED = new RegExp(
  String.raw`(?<![a-z\d])(?:${TITLE})\W{1,12}(?:${[
    String.raw`(?:r\.?f\.?[qp]|ref(?:erence)?|req(?:uisition)?|control|doc(?:ument)?|inquiry|enquiry|p\.?r)\.?${NUMBER}?[ :#-]{0,4}${REFERENCE}(?![a-z\d])`,
    String.raw`control${NUMBER}[ :#]{0,3}[a-z\d-]{1,12}(?![a-z\d])`,
    String.raw`(?:job|proj(?:ect)?)\.?${NUMBER}?[ :#-]{0,4}(?:\d{4,8}|\d{2,4}-\d{2,6})(?![a-z\d])`,
    String.raw`(?:quot(?:e|ation)|order|bid|tender)?${NUMBER}[ :#]{0,3}${REFERENCE}(?=\s{2}|\W{0,3}$)`,
    String.raw`\d{2,4}-\d{3,6}(?=\s{2}|\W{0,3}$)`,
    String.raw`(?<=[-–#] ?)\d{4,8}(?=\W{0,3}$)`,
  ].join("|")})`,
  "g",
);

/** Which issue of it: "26-0418 Rev 1". */
const REVISION = String.raw`(?:,? ?rev(?:ision)?\.? ?[a-z\d]{1,2})?\W{0,3}$`;
/** The same number on a row of its own: "Ref. no. 26-1180", "Job 26-0418". Behind a title it needs no label. */
const REFERS = new RegExp(
  String.raw`^\W{0,3}(?:(?:our|your|my) )?(?:(?:r\.?f\.?[qp]|ref(?:erence)?|req(?:uisition)?|control|doc(?:ument)?|inquiry|enquiry|p\.?r|job|proj(?:ect)?|ticket|case|contract|w\.?o)\.?${NUMBER}?|(?:quot(?:e|ation)|order|bid|tender|acct|account|cust(?:omer)?|work order)\.?${NUMBER})[ :#-]{0,4}${REFERENCE}${REVISION}`,
);
const ENDS_IN_TITLE = new RegExp(String.raw`(?<![a-z\d])(?:${TITLE})\W{0,6}$`);
/** Without a label it is one of figures: "26-0418". QOB2150VH below "Parts request" is what they ask for. */
const NUMBER_ALONE = new RegExp(String.raw`^\W{0,3}(?:${NUMBER}[ :#-]{0,4}${REFERENCE}|(?:\d{2,4}-\d{2,6}|\d{4,8}))${REVISION}`);

/** Where to look and which issue of it: "sheet 4 of 11", "Drawing E-201 Rev 2". */
const NEVER_A_LINE =
  /\b(?:p\.?\s?o\.?|post office) ?box\s{0,2}#?\s?\d{1,6}\b(?:,? [a-z][a-z .]{1,24},? [a-z]{2}\b(?: \d{5}(?:-\d{4})?)?)?|\b(?:suite|ste\.?|apt\.?) ?#? ?\d{1,4}[a-z]?\b|\bscale ?[:=]? ?(?:\d{1,2}(?:\/\d{1,2})?["']? ?= ?\d{1,3}['"](?:-\d{1,2}")?|1 ?[:\/=] ?\d{1,4}\b|n\.?t\.?s\b)|^\W{0,3}rev(?:ision)?\.?[ :]{1,3}[a-z\d]{1,2}$|\b(?:page|sheet|sht\.?) \d{1,3} of \d{1,3}\b|\bnet \d{2}\b|\b(?:drawings?|dwgs?\.?|sheets?) (?:no\.? |# ?)?[a-z]{1,2}-?\d{1,3}(?:\.\d{1,3})?(?: (?:thru|through|to|and|&|-) [a-z]{1,2}-?\d{1,3}(?:\.\d{1,3})?)?(?:,? rev(?:ision)?\.? ?[a-z\d]{1,2}\b)?/g;

/** What a nameplate says that no item of ours answers to, unless the model is one: "MOD K55HXNFB-9527", "SER A08", "INS B". */
const OFF_THE_PLATE = /\b(?:mod(?:el)?|ser(?:ial)?|ins|amb|sfa?|[flr][lr]a|a|hz)(?: ?no\.?)?[ :\t]{1,8}([a-z\d][a-z\d.\/-]{0,24})|\b(?:mfr|encl|rot)\b/g;

/** Reads the header out of the rows of the messages that count. */
export function readHeader(page: Page, rows: TextRow[]): HeaderRead {
  const boxes = boxesIn(rows);
  const sentences = sentencesOf(page.text, rows);
  const po = readPo(page, rows);
  const job = readJob(page, rows);
  const needBy = readNeedBy(page, rows, boxes);
  const shipTo = readShipTo(page, rows);
  const claims: Span[] = [...po.claims, job?.claim, ...shipTo.map(({ claim }) => claim), ...needBy.claims, ...boxes.filter((box) => !page.isPart?.(box))].filter((span) => span != null);
  const passed: Span[] = [];
  for (const [i, row] of rows.entries()) {
    const printed = asPrinted(row);
    const refers = REFERS.test(row.text) || (i > 0 && i < rows.length - 1 && NUMBER_ALONE.test(row.text) && ENDS_IN_TITLE.test(rows[i - 1].text) && !page.isPart?.(row));
    if (refers || isFormHead(printed)) claims.push({ start: row.start, end: row.end });
    else if (LABELLED.test(printed.text)) {
      const order = orderBehind(row, printed.text, page);
      claims.push({ start: row.start, end: order ?? row.end });
      const spoken = order === null ? (page.orderIn?.(row, true) ?? null) : null;
      if (spoken !== null) passed.push({ start: spoken, end: row.end });
    }
    claims.push(...placesIn(row, page.isPart));
    if (isPlate(row)) {
      for (const found of inRow(row, OFF_THE_PLATE)) {
        const end = found.start + found[0].length;
        if (!found[1] || !page.isPart?.(tailSpan(found, found[1]))) claims.push({ start: found.start, end });
      }
    }
    for (const pattern of [NEVER_A_LINE, TITLED]) {
      for (const found of inRow(row, pattern)) claims.push({ start: found.start, end: found.start + found[0].length });
    }
  }
  const day = needBy.value?.value ?? null;
  const rush = readRush(page.raw, page.text, sentences);
  return {
    po: po.value ?? boxed(page, boxes, "po", /\d/),
    job: job?.value ?? boxed(page, boxes, "job", /[a-z]{3}/i),
    needBy: needBy.value,
    // "Quote asap" hurries us. The goods are in a hurry too when they are wanted today.
    rush: rush && (!rush.forAnswer || day === isoOf(page.today)) ? rush.rush : null,
    shipTo: shipTo[0]?.value ?? null,
    delivery: readDelivery(rows, sentences),
    claims: claims.sort((a, b) => a.start - b.start),
    passed,
    oddDays: needBy.odd,
    seconds: [
      ...po.others.map((other) => ({ field: "po" as const, ...other })),
      ...needBy.others.map((other) => ({ field: "needBy" as const, ...other })),
      ...shipTo.slice(1).map(({ value }) => ({ field: "shipTo" as const, ...value })),
    ].flatMap(({ field, value, span }) => (span ? [{ field, value, span }] : [])).sort((a, b) => a.span.start - b.span.start),
  };
}
