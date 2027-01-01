import type { HeaderRead } from "@/lib/engine/header";
import type { TextRow } from "@/lib/engine/rows";
import { firstAfter } from "@/lib/engine/text";
import type { OrderHeader, OrderLine, Span } from "@/lib/types";

/**
 * What a customer keeps apart in one message: "Panel B", "Release 2, about 2
 * weeks out", "PO 4472" over a second list. The headings go on the order and on
 * the quote, and a second PO or a second address is a question for a person,
 * because one quote has room for one of each.
 */

/** Something the order has one field for, said once more with something else in it. */
export interface Second {
  field: "po" | "needBy" | "shipTo";
  value: string;
  span: Span;
}

/** What a part of a list is called by itself. One of them is enough to be a heading. */
const PART = String.raw`panel|panelboard|release|phase|room|floor|level|building|bldg|unit|apt|apartment|suite|house|lot|van|truck|area|zone|wing|shipment|drop|delivery|batch|rtu|ahu|circuit|system|kitchen|basement|garage|attic|bathroom|office|shop|warehouse|upstairs|downstairs|rooftop|mechanical room|boiler room|electrical room`;
/** What every order has one of. Two of the same kind are headings. */
const FIELD = String.raw`po|p\.o\.|purchase order|order|job|project|site|jobsite|address|ship to|deliver to|location|store|customer|ticket|wo|work order`;
const WHICH = String.raw`(?:\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|ground|main|upper|lower|top|new|old|north|south|east|west)`;
const OVER = new RegExp(String.raw`^(?:(?:and |then |now |also )?(?:for|in|at|on|to) )?(?:the |our |my )?(?:(?:${WHICH} ){0,2}(${PART})|(?:${WHICH} )?(${FIELD}))(?![a-z])(?:'s\b)?[ ,.:#-]{0,3}(.{0,70})$`);
/** "Kitchen:" and "Elm Street:", and not "Please quote the following:". */
const LABEL = /^(.{2,40}):$/;
const ASKS =
  /\b(?:need|needs|want|wants|please|pls|plz|quote|quotes|price|pricing|prices|following|below|above|list|lists|items?|order|orders|send|get|here|here's|are|is|also|parts?|materials?|supplies|stuff|thanks|hi|hello|hey|attached|see|note|notes|subject|from|to|cc|date|re|fw|fwd|qty|quantity|description|we|i|you|us|me|it|this|that|these|those|total|subtotal|terms|phone|fax|cell|email|contact|attn|attention|necesito|favor)\b/;
/** A sentence about a unit or a room is no heading: "Unit is down", "Room for two more". */
const SPEAKS =
  /\b(?:is|are|was|were|isn't|has|have|had|will|won't|went|goes|died|quit|broke|keeps|need(?! by| on| in| it| mon| tue| wed| thu| fri| sat| sun| today| tomorrow| asap| \d)|needs|want|wants|get|got|send|please|pls|for (?:two|three|\d)|can|could|should|don't|do|does|did|you|your|i|we)\b|[?!]/;
/** The next thing they ask for stands under no heading any more. */
const GOES_ON = /^(?:also|and also|plus|please also|we also|i also|in addition|separately|and we|and i)\b/;
const LONGEST = 80;

interface Heading {
  row: number;
  words: string;
  /** Set when only a second one of its kind makes a heading of it. */
  kind: string | null;
}

/** Without what is drawn around it: "--- Panel A ---", "**Kitchen**", "2) Panel B:". */
function bare(words: string): string {
  const said = words.replace(/^[\s>*_=#~|[-]+|[\s*_=#~|:,;.\]-]+$/g, "").replace(/\s+/g, " ");
  return said.startsWith("(") && said.endsWith(")") ? said.slice(1, -1) : said;
}

function headingIn(row: TextRow, raw: string): Omit<Heading, "row"> | null {
  if (row.text.length > LONGEST) return null;
  const file = /^\[(?:attached|attachment|file|sheet|tab)\W{1,2}(.{2,70})\]$/.exec(row.text);
  if (file) return { words: bare(raw.slice(row.start, row.end)).replace(/^[a-z]+\W{1,2}/i, ""), kind: "file" };
  const said = bare(row.text);
  const over = OVER.exec(said);
  if (over && !SPEAKS.test(said)) return { words: bare(raw.slice(row.start, row.end)), kind: over[1] ? null : over[2] };
  const label = LABEL.exec(row.text.replace(/^[\s>*_=#~-]+|[\s*_=#~-]+$/g, ""));
  if (label && !ASKS.test(label[1]) && /[a-z]{3}/.test(label[1])) return { words: bare(raw.slice(row.start, row.end)), kind: null };
  return null;
}

export interface Parts {
  /** For each line, by its place in the list, the heading it stands under. */
  under: (string | undefined)[];
  /** The rows of those headings. */
  rows: Span[];
}

/** Cuts a list into the parts the customer made of it. */
export function partsOf(rows: TextRow[], lines: Pick<OrderLine, "source">[], raw: string): Parts {
  const rowOf = lines.map(({ source }) => firstAfter(rows, source.start));
  const withLine = new Set(rowOf);
  const found: Heading[] = [];
  for (const [at, row] of rows.entries()) {
    if (withLine.has(at)) {
      // "Van 2: 1x 45/5": the heading stands in front of its goods.
      const first = Math.min(...lines.flatMap(({ source }, i) => (rowOf[i] === at ? [source.start] : [])));
      const lead = raw.slice(row.start, first);
      const colon = lead.lastIndexOf(":");
      if (colon < 2) continue;
      const over = headingIn({ ...row, end: row.start + colon + 1, text: row.text.slice(0, colon + 1) }, raw);
      if (over) found.push({ row: at, ...over });
      continue;
    }
    const over = headingIn(row, raw);
    if (over) found.push({ row: at, ...over });
  }
  // A PO or an address that stands below the goods it is for is over none of them.
  const isOver = (kind: string) => {
    const same = found.filter((one) => one.kind === kind);
    return new Set(same.map(({ words }) => words.toLowerCase())).size > 1 && same[0].row <= Math.min(...rowOf);
  };
  const headings = new Map(found.filter(({ kind }) => kind === null || isOver(kind)).map((one) => [one.row, one]));

  const over: (string | undefined)[] = [];
  let current: string | undefined;
  for (const [at, row] of rows.entries()) {
    const here = headings.get(at);
    if (here) current = here.words;
    else if (row.opens && GOES_ON.test(row.text)) current = undefined;
    over.push(current);
  }
  const under = rowOf.map((at) => over[at]);
  // One heading over everything keeps nothing apart: "UNIT TURNS, BUILDING D".
  if (new Set(under).size < 2) return { under: lines.map(() => undefined), rows: [] };
  return { under, rows: [...headings.keys()].map((at) => rows[at]) };
}

/**
 * What the headers say a second time, with the line it is about: the first one
 * below it, or the last one above it where the first such field stands below its
 * goods as well. Null when there is none, so that it is told as it stands.
 */
export function secondsIn(headers: HeaderRead[], lines: OrderLine[]): { second: Second; line: OrderLine | null }[] {
  const wanted = lines.filter(({ leftOff }) => !leftOff);
  return headers.flatMap((header) =>
    header.seconds.map((second, i) => {
      const until = header.seconds.slice(i + 1).find(({ field }) => field === second.field)?.span.start ?? Infinity;
      const below = wanted.find(({ source }) => source.start > second.span.start && source.start < until);
      const first = header[second.field]?.span?.start ?? 0;
      const above = wanted.findLast(({ source }) => source.start < second.span.start);
      const isBelow = wanted.length > 0 && wanted[0].source.start < first && above !== undefined && above.source.start > first;
      return { second, line: (isBelow ? above : below) ?? null };
    }),
  );
}

/** One quote has one PO and one address on it. */
export function questionOn({ field, value }: Second, { po, shipTo }: Pick<OrderHeader, "po" | "shipTo">): string {
  return field === "po"
    ? `This stands under PO ${value}, and the order goes out under PO ${po?.value}. Is one quote right for both?`
    : `This goes to ${value}, and the order to ${shipTo?.value}. Is one quote right for both?`;
}
