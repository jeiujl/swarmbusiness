import { boxesIn, type Box } from "@/lib/engine/boxes";
import { datesIn, isoOf, type DateWords } from "@/lib/engine/dates";
import { placesIn } from "@/lib/engine/places";
import { isPlate, type TextRow } from "@/lib/engine/rows";
import { trimSpan } from "@/lib/engine/text";
import type { Extracted, Span } from "@/lib/types";

/**
 * What a request says about the whole order: PO, job, when, where, how, and
 * whether it has to be exactly these parts. Whatever is read here is claimed, so
 * that a PO number or a street number is never taken for a quantity.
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

const PO = /(?<![a-z\d])(?:p\.?\s?\/?\s?o\.?|purchase order|orden de compra)(?![a-z])(?!\s?box)\s{0,2}(?:#|no\.?(?![a-z])|num(?:ber)?|nbr)?\s{0,2}(?:is|will be|[:=#-])?\s{0,3}(?:#\s?)?([a-z\d][a-z\d/_.-]{1,24})/g;
/** "PO 4471.pdf" is the name of a file, and the PO is 4471. */
const NOT_PO = /\.(?:pdf|docx?|xlsx?|csv|txt|eml|msg|jpe?g|png|tiff?)$|[._/-]{1,5}$/;
const NO_PO = /^(?:tbd|n\/?a|none|pending|to|will|is|needed|required|attached|follows?|coming|later|and|for|no|with|when|once|if|asap|soon|on|please)$/;

/** What a scanner makes of a printed label: "P.0. N0." and "SH1P TO". No longer and no shorter. */
const asPrinted = (row: TextRow): TextRow => ({ ...row, text: row.text.replace(/(?<=[a-z]\.?)0(?=[a-z.: ])|0(?=[a-z])/g, "o").replace(/(?<=[a-z])1(?=[a-z])/g, "i") });

/** "Cancel PO 88121 and use PO 88140": the first is not the one for these goods. */
const NOT_THIS_PO = /\b(?:cancel(?:s|l?ed|l?ing)?|void|replac(?:es|ed|ing)|supersed(?:es|ed|ing)|instead of|disregard|ignore|not|was|old|previous|wrong|(?:status|update|eta|word|news|tracking|questions?|invoices?|credit|charged?)(?: [a-z]{2,10})? (?:of|on|for|about|against))(?: (?:the|our|my|under|on|old|last|wrong|previous|from|for)){0,3} ?\(?$/;

/** What stands in the first box for something, if it could be that. */
function boxed({ raw }: Page, boxes: Box[], field: Box["field"], fits: RegExp): Extracted<string> | null {
  const box = boxes.find(({ start, end, ...one }) => one.field === field && fits.test(raw.slice(start, end)));
  return box ? { value: raw.slice(box.start, box.end), span: { start: box.start, end: box.end } } : null;
}

function readPo({ raw, text }: Page, rows: TextRow[]): { value: Extracted<string> | null; claims: Span[] } {
  const claims: Span[] = [];
  for (const row of rows.map(asPrinted)) {
    for (const found of inRow(row, PO)) {
      const written = found[1].replace(NOT_PO, "");
      if (NO_PO.test(written)) continue;
      const start = found.start + found[0].length - found[1].length;
      const span = { start, end: start + written.length };
      const value = raw.slice(span.start, span.end);
      const labelled = /[:#=]/.test(found[0]);
      // "PO: VERBAL" is a PO. "PO coming tomorrow" is not.
      if (!/\d/.test(written) && !(labelled && value === value.toUpperCase() && value.length > 3)) continue;
      claims.push({ start: found.start, end: span.end });
      if (NOT_THIS_PO.test(text.slice(Math.max(row.start, found.start - 40), found.start))) continue;
      return { value: { value, span }, claims };
    }
  }
  return { value: null, claims };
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

const WANTED = /(?:need(?:s|ed|ing)?|want(?:ed)?|requir(?:e|ed|es)|ha(?:ve|s) to (?:have|be)|must (?:have|be)|gotta have|deliver(?:y|ed)?|ship(?:ped|ping)?|arrive|in hand|on ?site|(?:be|it|them|these|this|stuff|everything|all) (?:over |out |down )?(?:here|there)|(?:get|have|like|want|use|send|bring|drop) (?:it|them|these|this|everything)|grab|(?:swing|stop|com)(?:e|p?ing)? (?:by|in|get)|go(?:es|ing)? (?:out|live)|install(?:s|ing|ation)?|deadline|req'?d|pick(?:ing)? (?:it |them |this )?up|due|ready|start(?:s|ing)?|eta|para|antes|paso|pasar|recoj[oa]|recoger|necesito|necesitamos|ocupo|ocupamos|quiero)\b/;
const BEFORE_IT = /\b(?:by|before|no later than|not later than|until|for|on|due|para|antes del?)(?: (?:the|el|la|this))?[ :]{0,3}$/;
/** Another date on the page: when an answer is due, when something happened. */
const OTHER_DATE = /\b(?:asked|e-?mailed|texted|quotes?|bids?|proposals?|pricing|prices|respon(?:d|se|ses)|repl(?:y|ies)|answer|submit(?:ted)?|submittals?|turn(?:ing)? (?:this|it|them|that) in|hand(?:ing)? (?:this|it) in|leav(?:e|ing)|out of (?:the )?office|vacation|let me know|hear (?:back|from)|get back to|call (?:me|you)|see you|p\.?o\.? (?:will|to|is|should)|met|inspect(?:ion|or)s?|close[sd]?|opening|valid|expires?|dated?|invoice[ds]?|ordered|received|shipped|sent|last|since|was|were|yesterday|picked up|called|talked|spoke|meeting|issued|revised|rev|good thru|good through)\b[^.;]{0,40}$/;

/** Figures that are a size far more often than a day: 3/8 pipe, 12/2 cable. */
const SIZE = /^(?:\d?[13579]\/(?:2|4|8|16)|(?:6|8|10|12)\/[2-4])$/;
/** Only a deadline with nothing behind it makes a day of one: "need it by 3/4.", and not "7/8 by 3/4 reducer". */
const DEADLINE = /\b(?:by|before|no later than|not later than|until|due|needed|required|para|antes del?)(?: (?:the|el))?[ :]{0,3}$/;
const ENDS_THERE = /^ ?(?:$|[.,;!?)]|(?:please|pls|if|at|or|latest|thanks|thx|first)\b)/;

const ON_ITS_OWN = /(?:,|\b(?:and|with|then|plus|but)) (?=(?:the |all )?(?:materials?|parts|stuff|goods|deliver(?:y|ed)?|everything|order|fixtures|product|gear|truck|need(?:ed)? (?:it|them|these|the))\b)/;

/** "Need pricing today": the day is for our answer and not for the goods. */
const FOR_AN_ANSWER =
  /\b(?:need|want|get|send|have|give|like)(?: (?:me|us|you))?(?: (?:a|an|the|your|some|my|this))?(?: (?:firm|ballpark|updated|new|best))? (?:quotes?|quotation|pricing|prices?|numbers?|bids?|proposals?|answers?|lead times?|etas?|submittals?|p\.?o\.?)\b[^.;,]{0,30}$/;
const WITH_GOODS = String.raw`(?![^.;]{0,60}\b(?:deliver|ship|arriv|on ?site|here|there|pick|eta|in stock|(?:have|get|need|send|drop|bring) (?:it|them|em|these|this|those|everything|the (?:stuff|order|material|goods))))`;
/** "Confirm price by", "let me know before": the same, unless it is the delivery they want to hear of. */
const FOR_A_WORD = new RegExp(String.raw`\b(?:confirm(?:ation|ed|ing|s)?|acknowledg(?:e|ed|ement|ment)|let (?:me|us) know|get back to (?:me|us)|hear (?:back|from)|(?:need|want|have|like) to know|(?:call|text|email|e-mail) (?:me|us)|reply|respond|answer|decision|sign(?:ed)? off)\b${WITH_GOODS}[^.;]{0,50}$`);
/** "Is Mike in on Saturday?", "how late are you open Friday?" */
const WHO_IS_IN = /^\W*(?:(?:and|also|hey|so|btw|oh)\W+)?(?:is|are|do|does|will|how late|what time|what hours)\b(?! (?:call|it|they|these|this|that|those|there)\b)[^.;?]{0,50}\b(?:in|open|close|closed|around|working|off|back|there|here)(?: (?:on|this|till|until|all day|late))? ?$/;

/** With nothing but these around it, a day is the answer to when: "Tomorrow is fine", "Thurs at the latest". */
const SAYS_WHEN = new Set(
  "is would will be fine ok okay good great perfect works work for me us if possible you can please pls thanks thx at the latest or sooner earlier before better preferred no rush hurry any time anytime sometime am pm morning afternoon noon first thing early late maybe say around about delivery pickup pick up call on of any chance do does doable could asap soon awesome ideal best nice u".split(" "),
);

function scoreOf(text: string, row: TextRow, date: DateWords): number {
  // "Need pricing by Friday and material by the 20th": the second day has a word of its own.
  const before = text.slice(Math.max(row.start, date.start - 70), date.start).split(ON_ITS_OWN).at(-1)!;
  const after = text.slice(date.end, Math.min(row.end, date.end + 40));
  // Only the sentence the day stands in says what it is for.
  const lead = before.split(/[.;!?] /).at(-1)!;
  const rest = after.split(/[.;!?](?= |$)/, 1)[0];
  const wanted = WANTED.test(lead) || WANTED.test(rest);
  if (FOR_AN_ANSWER.test(before) || FOR_A_WORD.test(before) || WHO_IS_IN.test(lead)) return 0;
  if (OTHER_DATE.test(before) && !/\b(?:need|deliver|requir|on ?site)[a-z]{0,3}\b(?:(?!\b(?:asked|ordered|called|talked|spoke)\b)[^.;]){0,30}$/.test(before)) return 0;
  // "Orders for shipment before March 15 will be honored at current pricing" announces, and asks for nothing.
  if (/^[^.;]{0,20}\b(?:will be honou?red|at (?:the )?(?:current|old|new|today's) pric)/.test(after)) return 0;
  if (/^(?:'s)? (?:order|invoice|quote|delivery was|shipment|call|meeting)\b/.test(after) || /\bfrom $/.test(before)) return 0;
  if (/^[^.;]{0,20}(?:needed|required|delivery|due|ship)[^.;]{0,14}[:\t]\s{0,20}$/.test(before)) return 4;
  if (SIZE.test(text.slice(date.start, date.end))) return DEADLINE.test(before) && ENDS_THERE.test(after) ? 3 : 0;
  if (BEFORE_IT.test(before)) return wanted ? 3 : 2;
  if (wanted) return 2;
  if (date.exact) return 0;
  // "12 qo120 and a roll of 12/2 thursday" ends in when. "Boss is back Monday" does not order anything.
  const onlyWhen = `${lead} ${rest}`.split(/[^a-z]+/).every((word) => word === "" || SAYS_WHEN.has(word));
  return onlyWhen || (/\d/.test(lead) && !/[a-z]/.test(rest)) ? 1 : 0;
}

/** "REQUIRED" over 01/14/27 says when, and "DATE" over it does not. */
const boxScore = (boxes: Box[], date: Span): number | null => {
  const box = boxes.find(({ start, end }) => start <= date.start && date.end <= end);
  return box ? (box.field === "need-by" ? 4 : 0) : null;
};

function readNeedBy({ raw, text, today }: Page, rows: TextRow[], boxes: Box[]): { value: Extracted<string>; claims: Span[] } | null {
  let best: { score: number; date: DateWords } | null = null;
  const claims: Span[] = [];
  for (const row of rows) {
    for (const date of datesIn(row.text, today)) {
      const placed = { ...date, start: row.start + date.start, end: row.start + date.end };
      const score = boxScore(boxes, placed) ?? scoreOf(text, row, placed);
      // "10 rolls 12/2 mc" is cable, whatever day the rest of the message names. A year settles it.
      if (score === 0 && date.exact && !/\d[/-]\d{1,2}[/-]\d/.test(raw.slice(placed.start, placed.end))) continue;
      claims.push({ start: placed.start, end: placed.end });
      if (score === 0) continue;
      // The first delivery is the one that has to be met.
      if (!best || score > best.score || (score === best.score && date.day < best.date.day)) best = { score, date: placed };
    }
  }
  if (!best) return null;
  return { value: { value: isoOf(best.date.day), span: { start: best.date.start, end: best.date.end } }, claims };
}

const RUSH = /\b(?:asap|a\.s\.a\.p|rush(?: order| job)?|urgent(?:ly|e)?|emergency(?= (?:order|call|service|job|repair)|[.!,]|$)|right away|immediately|(?:units?|lines?|systems?|machines?|plant|production|we|store|cooler|freezer|building|furnace|boiler|rtus?|compressor|conveyor|elevator|pump|oven|chiller)(?: (?:# ?)?[a-z]?-?\d{1,3}[a-z]?)?(?:'re|'s| is| are)? (?:all |completely |hard )?(?:down|dead)(?! (?:the|to|by|there|below|on|from|at))|down unit|(?:truck|driver|guy|guys|crew|someone) (?:is |are )?(?:waiting|standing (?:by|around))|(?:losing|lose) product|without (?:heat|power|cooling|air|a\/?c|hot water)|(?<=(?<!(?:n'?t|not|no|never) )\b(?:need|want|gotta have|have to have|must have)(?:s|ed)?\b[^.;!?]{0,40})right now|in a (?:bind|jam|pinch)|no (?:heat|cooling|a\/?c|hot water)(?= (?:call|situation|at|in|and|since|right)|[.!,]|$)|needed (?:it |them )?yesterday|dead in the water|soon as (?:possible|you can|humanly)|quick as you can|(?:super |really |this is |red )hot(?= (?:one|job|order|item)|[.!,]|$)|hot (?:job|order|item|shot)|expedited?|overnight(?: it| them)?|next day air|critical(?= (?:order|down|need)|[.!,]|$)|lo antes posible|lo mas pronto posible|para ayer|drop everything)/g;
const NOT_RUSH = /\b(?:no|not|isn't|not a|nothing|without a|don't)(?: (?:real|big|super|that|an?|need to))?\s?$/;

function readRush({ raw, text }: Page, rows: TextRow[]): Extracted<string> | null {
  for (const row of rows) {
    for (const found of inRow(row, RUSH)) {
      const end = found.start + found[0].length;
      if (NOT_RUSH.test(text.slice(Math.max(row.start, found.start - 20), found.start))) continue;
      if (/^ (?:st|street|ave|rd|university|hospital|medical|creek|lighting|lights?|exit)\b/.test(text.slice(end, end + 12))) continue;
      return { value: raw.slice(found.start, end), span: { start: found.start, end } };
    }
  }
  return null;
}

const PLACE = /\b(?:shop|jobsite|job site|site|office|warehouse|yard|store|plant|dock|address on file|usual address|building|bldg|school|hospital|church|trailer)\b/;
/** "Delivery: 4 QO120" says what, and "Deliver to: Panel shop" says where. */
const SAYS_WHAT = /^deliver(?:y|ies)?\s?[:=-]/;
const SHIP_LABEL = /^(?:ship(?:ping)?(?: to)?(?: address)?|deliver(?:y)?(?: to)?(?: address)?|job ?site address|site address|enviar a|entregar en)\s?[:=-]\s{0,4}(.{0,160})$/g;
const SHIP_IT = /\b(?:ship|deliver|send|drop|bring|run|entregar|enviar)(?:ed|ped)?(?: (?:it|them|this|these|everything|all|that|the order|this order|the stuff|order))?(?: (?:out|off|over))? (?:to|at|en|a)\b(?: the)? ?(.{3,90}?)(?=[.;!?](?: |$)|$| by | before | asap| po\b| - |, (?:need|po|attn|by|and|thanks))/g;

function readShipTo({ raw, orderIn }: Page, rows: TextRow[]): { value: Extracted<string>; claim: Span } | null {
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
      return { value: { value, span }, claim: { start: found.start, end: span.end } };
    }
  }
  for (const row of rows) {
    for (const found of inRow(row, SHIP_IT)) {
      if (!PLACE.test(found[1]) && placesIn({ ...row, start: 0, text: found[1] }).length === 0) continue;
      const span = trimSpan(raw, tailSpan(found, found[1]));
      return { value: { value: tidy(raw.slice(span.start, span.end)), span }, claim: { start: found.start, end: span.end } };
    }
  }
  return null;
}

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
const GOODS = "(?:it|them|'?em|this|these|those|everything|all of (?:it|them|this)|the (?:order|stuff|material|parts))";
/** Somebody of theirs comes to the counter for it. */
const WILL_CALL = new RegExp(
  String.raw`\b(?:${words(String.raw`
    will[ -]?call
    pick(?:ing|in'?)?(?: ${GOODS})?[ -]?up
    send(?:ing)? (?:a|my|our|the) (?:driver|runner|guy|truck)
    send(?:ing)? (?!(?:you|u|me|us|it|them|this|these)\b)[a-z]{2,12}(?: (?:over|down|by|out))? (?:for ${GOODS}|to (?:get|pick|grab|collect))
    (?:will|gonna|going to|can|to|i'?ll|we'?ll|he'?ll|she'?ll|they'?ll|i'?m|we'?re) (?:just |come |be |probably )?(?:grab(?:bing)?|swing(?:ing)? (?:by|in)|stop(?:ping)? (?:by|in)|com(?:e|ing) (?:by|in|get|down|over))
    be (?:in|by|over|down) (?:to|and|for|at|around|about|this|today|tomorrow|after|before|first|later)
    (?:i'?ll|we'?ll|i will|we will) be by
    (?:^|(?<=[.,;!?-] ?)|(?<=\b(?:i'?ll|we'?ll|he'?ll|i can|i will|we will|can|will) ))be there (?:in \d|at \d|around|about|shortly|soon|after|first thing|later|to (?:get|pick|grab))
    on (?:my|our|the) way (?:over|there|to (?:you|get|pick|grab)|now)
    hold (?:it |them |this |these )?at (?:the |your )?counter
    swing(?:ing)? by
    paso por
    pasar(?:e|emos)? por
    recoger(?:e|emos)?|recojo
  `)})(?![a-z])`,
  "g",
);
/** Our own driver, a parcel service, or a no in front of it. */
const NOT_THEM = /\b(?:you|your|yours|y'?all|ya|ups|fedex|courier|can'?t|cannot|won'?t|don'?t|do not|not|never|nobody|unable to|business is|things are|(?:need|have|get) (?:someone|somebody|you|a driver))\b[^,.;]{0,30}$/;
/** What they come for, or want fetched, and did not order here. */
const NOT_THIS =
  /^ (?:(?:the|my|our|a|an|some|any|that|those|these|your|this|his|her|one|two|\d{1,2}) ){0,2}(?:[a-z]{2,12} ){0,2}?(?:returns?|cores?|reels?|empt(?:y|ies)|defectives?|bad|old|junk|phones?|checks?|kids?|son|daughter|wife|rmas?|tanks?|cylinders?|pieces|slack|pace|speed|steam|scrap|warrant(?:y|ies)|wrong|extras?|left ?overs?|credits?|paperwork|trash|tools?|bill|tab)\b/;
/** A "no delivery" asks for none. */
const FOR_DELIVERY = /(?<!\b(?:no|not|don'?t|dont|without|instead of|rather than|skip)(?: need| want)?(?: a| any| the)? )\b(?:ship(?:ped)? (?:to|it|them)|deliver(?:ed|y)?(?: to)?|drop ?ship|put (?:it|them) on (?:the|your) truck|send (?:it|them) (?:out|to)|entregar|entrega)\b/;

/** "If you have it ready, I'll swing by": who comes stands right in front of it. */
const THEMSELVES = /^(?:i|we|he|she|they)(?:'|ll\b| will\b| can\b)/;
const WHO_COMES = /\b(?:i|we|he|she|they|(?:my|our) [a-z]{2,10}|(?!(?:you|driver|guys?|truck|ups|fedex|courier|it|that|this|not|business|work|things|nobody)\b)[a-z]{3,10}(?= (?:will|is|can) $))\b/;

const comesFor = ({ text }: TextRow): boolean =>
  [...text.matchAll(WILL_CALL)].some(({ index, 0: said }) => (THEMSELVES.test(said) || !NOT_THEM.test(text.slice(Math.max(0, index - 40), index).split(WHO_COMES).at(-1)!)) && !NOT_THIS.test(text.slice(index + said.length, index + said.length + 60)));

function readDelivery(rows: TextRow[]): "delivery" | "will-call" {
  const willCall = rows.some((row) => comesFor(row) || /^(?:ship )?(?:via|method|delivery)[:\s]{1,6}(?:pick ?up|will ?call|counter)/.test(row.text));
  // Both words in one message usually ask us which is quicker.
  return willCall && !rows.some((row) => FOR_DELIVERY.test(row.text.replace(/\bdelivery\s?:.{0,20}(?:pick ?up|will ?call)/, ""))) ? "will-call" : "delivery";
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
  ].join("|")})`,
  "g",
);

/** Where to look and which issue of it: "sheet 4 of 11", "Drawing E-201 Rev 2". */
const NEVER_A_LINE =
  /\b(?:p\.?\s?o\.?|post office) ?box\s{0,2}#?\s?\d{1,6}\b(?:,? [a-z][a-z .]{1,24},? [a-z]{2}\b(?: \d{5}(?:-\d{4})?)?)?|\b(?:suite|ste\.?|apt\.?) ?#? ?\d{1,4}[a-z]?\b|\bscale ?[:=]? ?(?:\d{1,2}(?:\/\d{1,2})?["']? ?= ?\d{1,3}['"](?:-\d{1,2}")?|1 ?[:\/=] ?\d{1,4}\b|n\.?t\.?s\b)|^\W{0,3}rev(?:ision)?\.?[ :]{1,3}[a-z\d]{1,2}$|\b(?:page|sheet|sht\.?) \d{1,3} of \d{1,3}\b|\bnet \d{2}\b|\b(?:drawings?|dwgs?\.?|sheets?) (?:no\.? |# ?)?[a-z]{1,2}-?\d{1,3}(?:\.\d{1,3})?(?: (?:thru|through|to|and|&|-) [a-z]{1,2}-?\d{1,3}(?:\.\d{1,3})?)?(?:,? rev(?:ision)?\.? ?[a-z\d]{1,2}\b)?/g;

/** What a nameplate says that no item of ours answers to, unless the model is one: "MOD K55HXNFB-9527", "SER A08", "INS B". */
const OFF_THE_PLATE = /\b(?:mod(?:el)?|ser(?:ial)?|ins|amb|sfa?|[flr][lr]a|a|hz)(?: ?no\.?)?[ :\t]{1,8}([a-z\d][a-z\d.\/-]{0,24})|\b(?:mfr|encl|rot)\b/g;

/** Reads the header out of the rows of the messages that count. */
export function readHeader(page: Page, rows: TextRow[]): HeaderRead {
  const boxes = boxesIn(rows);
  const po = readPo(page, rows);
  const job = readJob(page, rows);
  const needBy = readNeedBy(page, rows, boxes);
  const shipTo = readShipTo(page, rows);
  const claims: Span[] = [...po.claims, job?.claim, shipTo?.claim, ...(needBy?.claims ?? []), ...boxes.filter((box) => !page.isPart?.(box))].filter((span) => span != null);
  const passed: Span[] = [];
  for (const row of rows) {
    const printed = asPrinted(row);
    if (isFormHead(printed)) claims.push({ start: row.start, end: row.end });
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
  return {
    po: po.value ?? boxed(page, boxes, "po", /\d/),
    job: job?.value ?? boxed(page, boxes, "job", /[a-z]{3}/i),
    needBy: needBy?.value ?? null,
    rush: readRush(page, rows),
    shipTo: shipTo?.value ?? null,
    delivery: readDelivery(rows),
    claims: claims.sort((a, b) => a.start - b.start),
    passed,
  };
}

const NO_SUBS = /\b(?:no|sin|zero) (?:subs?|substitut(?:es?|ions?)|alternates?|alternatives?|equals?|equivalents?|sustitutos?|cambios)\b|\b(?:do not|don't|dont|please don't|cannot|can't) (?:sub|substitute|swap|switch out|accept (?:subs|alternates|equals))\b|\b(?:exact (?:match|part|parts|item|items|brand|model|number)s? only|must be exact(?:ly)?|exactly as (?:listed|specified|written)|as specified only|only the exact)\b/;
const SUBS_FINE = /\b(?:or (?:approved )?equal|equal(?:s)? (?:ok|okay|fine|accepted)|subs? (?:is |are )?(?:ok|okay|fine|welcome|accepted)|no subs unless|no substitutions unless)\b/;

/** Where a row says it has to be exactly this part, or null. */
export function noSubsIn(row: TextRow): Span | null {
  const found = NO_SUBS.exec(row.text);
  if (!found || SUBS_FINE.test(row.text)) return null;
  return { start: row.start + found.index, end: row.start + found.index + found[0].length };
}
