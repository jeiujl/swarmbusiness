import type { Draft } from "@/lib/engine/lines";
import type { TextRow } from "@/lib/engine/rows";
import type { Atom } from "@/lib/engine/text";
import type { Span } from "@/lib/types";

/**
 * What stands next to goods on their own row and says that they are not wanted:
 * "2 QO260 - NO", "(on hold)", an empty box among ticked ones, words struck through.
 */

export interface Mark extends Span {
  /** Where the goods stand that it is about. `last` when it is only the ones right before it. */
  reach: Span;
  last: boolean;
  /** The words between two strokes, which may hold the goods or only a count that no longer goes. */
  struck: Span | null;
}

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");

/** Says it whatever else stands on the row. */
const REFUSED = words(String.raw`
  skip(?:ped)?(?: (?:it|this|this one|these|them|those))?
  on hold
  cancell?ed
  cancel(?: (?:it|this|this one|these))?
  rejected
  declined
  denied
  disapproved
  not approved
  void(?:ed)?
  deleted?
  removed?
  omit(?:ted)?
  (?:not|no longer) (?:needed|required|wanted)(?! (?:till?|until|before|by)\b)
  (?:do not|don'?t) (?:need|order|ship|send|quote|price)(?: (?:it|this|these|them|any))?(?! (?:till?|until|before|by)\b)
  no need
  cancelad[oa]s?
  no (?:va|ocupo|necesito)
  (?:furnished |supplied |provided )?by (?:others|owner|customer|(?:the )?gc)
  (?:owner|customer|gc)[- ](?:furnished|supplied|provided)
  n\.?i\.?c
`);
/** Says it in brackets or behind a dash. In a sentence it may be anything. */
const TURNED_DOWN = words(String.raw`
  never ?mind
  nvm
  forget (?:it|that|this)(?: one)?
  scratch (?:it|that|this)(?: one)?
  hold(?: off)?
  strike
  struck
  pass
  nope
  no thanks?(?: you)?
  nix
  none
  ya no
`);
/** They have it, and say no more than that: "have it ready by noon" is another thing. */
const HAVE = String.raw`(?:we |i )?(?:already )?(?:have|got)(?: (?:it|them|these|those|this|plenty|enough))?(?: (?:already|here|left|on (?:hand|the truck|the van)|from (?:last time|before)))?|already (?:ordered|bought)|existing`;
/** "We have one, never mind": what they have is only the reason. */
const HAVE_SO = String.raw`(?:we |i )?(?:already )?(?:have|got|found)(?: [a-z\d]{1,10}){0,4},? ?(?:so )?(?:never ?mind|nvm|skip(?: (?:it|this))?|don'?t need(?: (?:it|them|this))?|not needed|no need)`;
/** "Skip for now", "cancelled by GC", "no need, got plenty". */
const REASON = String.raw`(?:,? ?(?:for now|yet|by|per|till?|until|we|i|got|have|found|already|not|thanks?|please|pls|too)\b[^()[\]\n]{0,40})?`;
const [OPEN, SHUT] = [String.raw`[([*]{1,2} ?`, String.raw`[ .!]{0,3}[)\]*]{1,2}`];
/** What sets a mark apart from the words of the item. */
const DASH = String.raw`(?: ?[-:=|>]{1,3} ?|\t ?| {2,}|, ?| ?(?<!\.)\.{2,} ?)`;
const END = String.raw`[ .!|]{0,4}$`;

const NONE_OF = /(?:^|[-,.;:(] ?)(?:no|not|without|minus|skip|don'?t (?:need|send)|hold)(?: the| any)? [a-z][^-,.;:()]{1,40}$/;
const IN_BRACKETS = new RegExp(`${OPEN}(?:(?:${REFUSED}|${TURNED_DOWN})${REASON}|${HAVE_SO}|${HAVE})${SHUT}`, "g");
const AT_THE_END = new RegExp(`${DASH}((?:${REFUSED}|${TURNED_DOWN})${REASON}|${HAVE})${END}|[ ]((?:${REFUSED})${REASON})${END}`);
/** A cell of its own in the middle of a table. */
const IN_A_CELL = new RegExp(String.raw`(?<=[|\t] ?)(?:${REFUSED}|${TURNED_DOWN})(?= ?[|\t])`);
const IN_FRONT = new RegExp(String.raw`^\W{0,3}(?:${REFUSED}|${TURNED_DOWN})(?: ?[-:=|>]{1,3}|\t| {2,})(?= *\S)`);
/** "DELETE 2 QO230" in a change order, where the next row says "ADD 4 QO120". */
const [DELETES, ADDS] = [/^\W{0,3}(?:delete|del|deduct|remove|omit|cancel|void|less)(?= (?:\(?\d|an? |the |qty))/, /^\W{0,3}(?:add|adds|plus|new|additional)\b/];
const HEADS = new RegExp(String.raw`^\W{0,3}(?:(?:the following (?:are |is )?|items? |lines? )?(?:${REFUSED}|hold(?: off)?)(?: items?| lines?| for now)?) ?:?$`);

/** "NO" may be the kind of contact, "normally open". */
const CONTACT = /\b(?:contacts?|aux(?:iliary)?|blocks?|switch(?:es)?|relays?|valves?|(?:push ?)?buttons?|sensors?|solenoids?|sequencers?|timers?|limits?|pressure|floats?|spst|spdt|dpdt|nc|n\.c|normally|prox(?:imity)?|thermostats?|contactors?|snap discs?)\b/;
/** "C wire not needed" says that the thermostat does without one, and "no lift gate needed" that the driver does. */
const OF_ITS_OWN = /(?:^|[^a-z\d])(?:c-? ?wires?|common(?: wire)?|neutral|wi-?fi|batter(?:y|ies)|sub-?base|wall ?plates?|cover ?plates?|hub|adapters?|power|plug|install(?:ation)?|deliver(?:y|ies)|assembly|signatures?|lift-? ?gate|certs?|certificates?|msds|sds|submittals?|paperwork|boxe?s?|packaging|labels?|call|rush|hurry)$/;
/** The end of "ICN-2P32-N" is part of its number. */
const IN_A_NUMBER = String.raw`(?!(?<=[a-z\d])-n(?!o))`;
const SAYS_NO = new RegExp(String.raw`(?:${IN_A_NUMBER}${DASH}|[(\[] ?)(no|n)(?=[)\]]? ?[.!|]{0,3}$|[)\]]? ?[,.!] |[)\]]? (?:thanks?|we|i|got|have|already)\b)[^\n]{0,40}$`);
const SAYS_YES = /(?:[-:=|>(\[\t] ?| {2,}|(?<!\.)\.{2,} ?| |^\W{0,3})(?:yes|yep|yeah|y|ok(?:ay)?|approved|si)(?=[)\]]? ?[.!|]{0,3}$|[)\]]? ?[,.!] )/;
const [PLAIN_NO, FRONT_NO, FRONT_YES] = [/ (no|n)[ .!]{0,3}$/, /^\W{0,3}(no|n)(?= ?[-:|]? ?\d)/, /^\W{0,3}(?:yes|yep|y|ok)(?= ?[-:|]? ?\d)/];

const LEAD = String.raw`^(?:[-*\u2022] ?|\d{1,3}[.)] ?)?`;
const EMPTY = String.raw`(?:\[ {0,3}\]|\( {1,3}\)|\(\)|[\u2610\u25a1\u25a2\u274f\u2751\u2b1c\u25fb\u25fd\u25cb\u25ef\u26aa]\ufe0f?)`;
const TICKED = String.raw`(?:\[ ?[xX\u2713\u2714*] ?\]|\( ?[xX\u2713\u2714] ?\)|[\u2611\u2612\u2713\u2714\u2705\u25a0\u25a3\u2b1b\u25fc\u25cf\u25c9\u26ab]\ufe0f?)`;
const [EMPTY_BOX, TICKED_BOX] = [EMPTY, TICKED].map((box) => new RegExp(`${LEAD}${box}|${box} ?$`));
const CROSS = new RegExp(`${LEAD}[\\u2717\\u2718\\u274c]\\ufe0f?|[\\u2717\\u2718\\u274c]\\ufe0f? ?$`);
const STRUCK = /~~(?=\S)([^~\n]{1,240}?)~~|(?<![\w~])~(?=\S)([^~\n]{1,240}?)(?<=\S)~(?![\w~])/g;

/** Marks on the rows of one message. */
export function marksIn(raw: string, rows: TextRow[]): Mark[] {
  const marks: Mark[] = [];
  const written = rows.map((row) => raw.slice(row.start, row.end));
  const someTicked = written.some((text) => TICKED_BOX.test(text));
  const someYes = rows.some(({ text }) => SAYS_YES.test(text));
  const yesFirst = rows.some(({ text }) => FRONT_YES.test(text));
  const someAdd = rows.some(({ text }) => ADDS.test(text)) && rows.filter(({ text }) => ADDS.test(text) || DELETES.test(text) || IN_FRONT.test(text)).length > 1;
  let isUnder: Span | null = null;
  rows.forEach((row, i) => {
    const { start, end, text } = row;
    const add = (from: number, to: number, last: boolean) => marks.push({ start: start + from, end: start + to, reach: { start, end }, last, struck: null });
    const whole = (found: RegExpExecArray | null) => {
      if (found) add(found.index + (/^\s*/.exec(found[0])![0].length), found.index + found[0].trimEnd().length, false);
      return found !== null;
    };
    if (row.opens || /:$/.test(text)) isUnder = null;
    // "Not approved:" above some rows.
    if (rows[i + 1] && HEADS.test(text) && (/:$/.test(text) || (row.opens && !rows[i + 1].opens))) {
      isUnder = { start, end };
      marks.push({ start, end, reach: { start, end }, last: false, struck: null });
      return;
    }
    if (isUnder) marks.push({ ...isUnder, reach: { start, end }, last: false, struck: null });

    for (const found of written[i].matchAll(STRUCK)) {
      const span = { start: start + found.index, end: start + found.index + found[0].length };
      const stroke = found[1] === undefined ? 1 : 2;
      marks.push({ ...span, reach: span, last: false, struck: { start: span.start + stroke, end: span.end - stroke } });
    }
    if (someTicked && whole(EMPTY_BOX.exec(written[i]))) return;
    if (whole(CROSS.exec(written[i])) || whole(IN_FRONT.exec(text)) || (someAdd && whole(DELETES.exec(text))) || whole(IN_A_CELL.exec(text))) return;
    let isMarked = false;
    for (const found of text.matchAll(IN_BRACKETS)) {
      isMarked = true;
      // In front of the goods it can only be about what comes behind it.
      add(found.index, found.index + found[0].length, /[a-z\d]/.test(text.slice(0, found.index)));
    }
    if (isMarked) return;
    const no = !CONTACT.test(text) || someYes ? (SAYS_NO.exec(text) ?? (someYes ? PLAIN_NO.exec(text) : null)) : null;
    // "4 QO130, subs: no" answers for the substitutes.
    const isAnswer = no !== null && no[0].trimStart().startsWith(":") && !/\d/.test(text.slice(0, no.index).split(/[,;]| - /).at(-1)!);
    const last = AT_THE_END.exec(text);
    // "4 QO120 - No straps, we have plenty": of the straps, and not of the breakers.
    const isOfOther = last?.[1] !== undefined && /^(?:we |i )?(?:already )?(?:have|got)/.test(last[1]) && NONE_OF.test(text.slice(0, last.index));
    const behind = isOfOther ? null : (last ?? (isAnswer ? null : no));
    if (behind) {
      const said = behind[1] ?? behind[2];
      const from = behind.index + behind[0].indexOf(said);
      if (behind[2] !== undefined && OF_ITS_OWN.test(text.slice(0, behind.index).trimEnd())) return;
      add(from, text.length - (/[ .!|)\]]*$/.exec(text)![0].length), true);
    } else if (yesFirst) whole(FRONT_NO.exec(text));
  });
  return marks;
}

/** Takes the goods off that a mark is about. */
export function markOff(drafts: Draft[], marks: Mark[], atoms: Atom[], raw: string) {
  const at = ({ piece }: Draft) => atoms[piece.ranges[0]?.[0] ?? 0].start;
  const placed = drafts.flatMap((draft) => draft.piece.ranges.map(([from]) => ({ draft, start: atoms[from].start }))).sort((a, b) => a.start - b.start);
  for (const { start, end, reach, last } of marks) {
    let [low, high] = [0, placed.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (placed[middle].start < reach.start) low = middle + 1;
      else high = middle;
    }
    const inside = new Set<Draft>();
    while (low < placed.length && placed[low].start < reach.end) inside.add(placed[low++].draft);
    const here = [...inside].sort((a, b) => at(a) - at(b));
    const before = here.filter((draft) => at(draft) < start);
    for (const draft of last ? before.slice(-1) : here) draft.leftOff ??= { start, end, text: raw.slice(start, end), how: "marked" };
  }
}
