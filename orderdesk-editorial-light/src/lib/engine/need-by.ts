import type { Box } from "@/lib/engine/boxes";
import { datesIn, isoOf, type DateWords } from "@/lib/engine/dates";
import type { TextRow } from "@/lib/engine/rows";
import type { Extracted, Span } from "@/lib/types";

interface Page {
  text: string;
  today: Date;
}

export interface NeedByRead {
  value: Extracted<string> | null;
  claims: Span[];
  /** Days nobody can mean: "need by 1/5" on the 12th, and "Thursday, January 15" when that is a Friday. */
  odd: Span[];
  /** Other days they need something by, further down than the first: "Panel A, need Monday" and "Panel B, need Friday". */
  others: Extracted<string>[];
}

/** The day the goods are needed, told from the day an answer is due, the day somebody is in and the size of a pipe. */

const WANTED = /(?:need(?:s|ed|ing)?|want(?:ed)?|requir(?:e|ed|es)|ha(?:ve|s) to (?:have|be)|must (?:have|be)|gotta have|deliver(?:y|ed)?|ship(?:ped|ping)?|arrive|in hand|on ?site|(?:be|it|them|these|this|stuff|everything|all) (?:over |out |down )?(?:here|there)|(?:get|have|like|want|use|send|bring|drop) (?:it|them|these|this|everything)|grab|(?:swing|stop|com)(?:e|p?ing)? (?:by|in|get)|will[ -]?call(?! (?:you|u|back|him|her|them|me|us)\b)|go(?:es|ing)? (?:out|live)|install(?:s|ing|ation)?|deadline|req'?d|pick(?:ing)? (?:it |them |this )?up|due|ready|start(?:s|ing)?|eta|para|antes|paso|pasar|recoj[oa]|recoger|necesito|necesitamos|ocupo|ocupamos|quiero)\b/;
const BEFORE_IT = /\b(?:by|before|no later than|not later than|until|for|on|due|para|antes del?)(?: (?:the|el|la|this))?[ :]{0,3}$/;
/** Another date on the page: when an answer is due, when something happened. */
const OTHER_DATE = /\b(?:effective|asked|e-?mailed|texted|quotes?|bids?|proposals?|pricing|prices|respon(?:d|se|ses)|repl(?:y|ies)|answer|submit(?:ted)?|submittals?|turn(?:ing)? (?:this|it|them|that) in|hand(?:ing)? (?:this|it) in|leav(?:e|ing)|out of (?:the )?office|vacation|let me know|hear (?:back|from)|get back to|call (?:me|you)|see you|p\.?o\.? (?:will|to|is|should)|met|inspect(?:ion|or)s?|close[sd]?|opening|valid|expires?|dated?|invoice[ds]?|ordered|received|shipped|sent|last|since|was|were|yesterday|picked up|called|talked|spoke|meeting|issued|revised|rev|good thru|good through)\b[^.;]{0,40}$/;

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

/** What happened that day: "blew 3 today", "we finished on the 5th". */
const HAPPENED = /\b(?:blew|broke|went|came|got|found|lost|started|began|did|had|made|took|left|said|told|wrote|saw|sold|gave|ran|used|burnt|quit|(?!(?:need|want|requir|deliver|shipp|finish(?=ed by)|install(?=ed by))ed\b)[a-z]{2,12}ed)\b/;

/** "Will call today": the day they come for it, whatever stands in front. */
const COMES = /(?<!(?:n'?t|not|cannot|you|your) )\b(?:will[ -]?call|pick(?:ing)?(?: (?:it|them|this|everything))?[ -]?up|p\/u)(?: on| by| at| around| sometime)? $/;
/** "I will call you today": the day we hear of them. */
const PHONES = /\b(?:(?:i|we|he|she|they)(?:'?ll| will| can| could|(?:'?m|'?re| am| are) (?:gonna|going to))|(?=will (?:call|text|e-?mail|phone|get back to) (?:you|u|back)\b)will) (?:call|text|e-?mail|phone|let you know|get back|follow up|send (?:you|over|the p\.?o|a p\.?o)|have (?:the|a|my) p\.?o)\b/;

function scoreOf(text: string, row: TextRow, date: DateWords): number {
  // "Need pricing by Friday and material by the 20th": the second day has a word of its own.
  const before = text.slice(Math.max(row.start, date.start - 70), date.start).split(ON_ITS_OWN).at(-1)!;
  const after = text.slice(date.end, Math.min(row.end, date.end + 40));
  // Only the sentence the day stands in says what it is for.
  const lead = before.split(/[.;!?] /).at(-1)!;
  const rest = after.split(/[.;!?](?= |$)/, 1)[0];
  const clause = lead.split(/,| - |\b(?:and|but|so)\b/).at(-1)!;
  if ((HAPPENED.test(clause) && !WANTED.test(clause)) || PHONES.test(clause)) return 0;
  if (COMES.test(before)) return 3;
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

export function readNeedBy({ text, today }: Page, rows: TextRow[], boxes: Box[]): NeedByRead {
  let best: { score: number; date: DateWords } | null = null;
  const claims: Span[] = [];
  const odd: Span[] = [];
  const wanted: { score: number; day: string; span: Span; row: TextRow }[] = [];
  const first = isoOf(today);
  for (const row of rows) {
    for (const date of datesIn(row.text, today)) {
      const placed = { ...date, start: row.start + date.start, end: row.start + date.end };
      const score = boxScore(boxes, placed) ?? scoreOf(text, row, placed);
      // "10 rolls 12/2 mc" is cable, whatever day the rest of the message names.
      if (score === 0 && date.exact && !date.sure) continue;
      const span = { start: placed.start, end: placed.end };
      claims.push(span);
      if (score === 0) continue;
      const isGone = isoOf(date.day) < first;
      if (isGone || date.odd) odd.push(span);
      if (isGone) continue;
      if (score > 1) wanted.push({ score, day: isoOf(date.day), span, row });
      // The first delivery is the one that has to be met.
      if (!best || score > best.score || (score === best.score && date.day < best.date.day)) best = { score, date: placed };
    }
  }
  const value = best && { value: isoOf(best.date.day), span: { start: best.date.start, end: best.date.end } };
  const own = wanted.find(({ span }) => span.start === value?.span.start);
  const others = own ? wanted.filter(({ day, row }) => day !== own.day && row !== own.row) : [];
  return { value, claims, odd, others: others.map(({ day, span }) => ({ value: day, span })) };
}
