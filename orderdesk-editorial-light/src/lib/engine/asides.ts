/**
 * What people write behind the goods they order, and that asks for none: why
 * they need them, papers to go with them, a question about them. "10 A48, ours
 * are shot" is an order for ten belts, and the words behind it are no reason to
 * drop it.
 */

const oneOf = (...phrases: string[]) => phrases.join("|");

/** Nobody needs more characters than this to say why. */
export const LONGEST_ASIDE = 110;
/** As far as a clause goes: up to the next comma, bracket or period. */
const CLAUSE = /^(?:[^,;()\n.!?]|\.(?=\d))+/;
/** Where they go on to ask for something else in it: "the pump is down need 2 hom230". */
const ASKS_AGAIN = / (?:(?:and |but |so )?(?:please |pls |also |we |i |will |would )*(?:need|needs|want|send|get|give|add|ship|order|quote)|plus|and|also)(?= (?:me |us |also )*(?:\d|an? |another |some |more ))/;

/** It gave up, in all the ways people say so. */
const GAVE_UP = oneOf(
  "tripp(?:ed|ing)", "trips", "blew", "blown", "burn(?:t|ed|ing|s)", "fried", "fail(?:ed|ing|s)", "cooked", "died", "dying", "dead", "shot", "toast(?:ed)?", "junk", "leak(?:s|ing|ed|y)", "crack(?:s|ed|ing)", "broke", "broken", "busted",
  "stuck", "seized(?: up)?", "locked up", "worn(?: out)?", "wore out", "melted", "gave (?:out|up)", "quit", "rusted", "rotted", "corroded", "ruined", "smoked", "shorted out", "stolen?", "took out", "no good", "act(?:s|ing) up", "cutting out",
  "going bad", "go(?:es)? bad", "went bad", "(?:is|are|was|were|went|been|we're|i'm|he's|she's|it's) (?:\\w+ly |all |just )?(?:bad|down|out|gone|off)", "(?:won'?t|doesn'?t|don'?t|isn'?t|aren'?t|not|stopped|quit) (?:start|run|turn|hold|reset|close|open|light|work|cool|heat|working|running|cooling|heating|holding)(?:ing)?", "damaged",
);
/** Of what they have in place, and not of the goods in front of the comma: those "came broken" or "were bad". */
const IN_PLACE = oneOf(
  "(?:the |our |my |his |her |their |this |that |these |those |both |all |two |an? |one of )*(?:ours|mine|theirs|his|hers|old|older|existing|original|installed|current|present|last|first|other|previous|factory|spare)\\b[^,;]*",
  "(?:the |that |this |my |our |both |last |old )*ones?\\b[^,;]*",
  "(?:the |our |my |his |her |their |this |that |both |all |two |some |an? )*(?!(?:they|these|those|them|it|that|this|which|who|all|both|some|half|most|is|are|was|were|came|arrived|got|has|have|never|not|we|i|you|only|just|if|can|could|would|will|do|does|did)\\b)[a-z][a-z'/&#-]*(?:[ -]?#?\\d{1,3}[a-z]?)?(?: [a-z][a-z'/&-]*){0,4}?",
  "(?:we|i|he|she)(?:'re|'m|'s)?(?: had| have| just| keep| lost| are| am| is| were| was)*(?: (?:one|two|a few|some|another|\\d{1,2})(?: of (?:them|these|those|ours))?)?",
  "(?:they|these|those) (?:keep|always|all keep|usually)",
);
const LEAD = "(?:(?:and|but|so|because|cause|cuz|cos|bc|since|as|due to|looks like|seems|sorry|well|yeah|think|thinking) )*";
/** Behind it the clause is over, or says when and how. "A dead front" is a panel cover. */
const AND_SO = "(?= ?$| (?:up|out|again|on|last|yesterday|today|tonight|this|at|in|all|since|over|every|after|during|when|from|by|due|because|cause|and|so|twice|it|them|ours|mine|theirs|his|now|already|right|as|for|too|or|before|while|within|under|w|with|really|pretty)\\b)";
/** "Lightning took out the last ones", "tenant broke it". */
const DID_IT = "(?:took out|broke|blew(?: up)?|burn(?:t|ed)(?: up)?|stole|killed|cracked|ruined|melted|smoked|damaged|fried|cooked) (?:the|our|my|his|her|their|one|two|both|some|half|all|it|them|ours|mine|theirs|a few)\\b";
const WHY = new RegExp(String.raw`^${LEAD}(?:(?:${IN_PLACE}) (?:\w+ly |all |just |has |have |had |got |is |are |was |were |went |keeps? |both |finally |really )*(?:(?:(?<!\b(?:we|i|you|please|just|and|to|can|line \d{1,2}|item \d{1,2}) )${DID_IT})|(?:${GAVE_UP})${AND_SO})|(?:we|i|he|she|it|line|unit)(?:'re|'m|'s| are| is| am) (?:\w+ly |all |just )?(?:down|out|dead|short)${AND_SO}|(?:we |i |they )?(?:had|lost|got|have) (?:one|two|a few|some|another|\d{1,2})\b[^,;]*\b(?:go|went|going|blow|blew|burn|die|died|fail|last (?:night|week|month)|yesterday|today|this (?:morning|week))\b)`);

/** "For the unit that is down", "to replace the burnt ones": what for. A number in it may be the part they mean. */
const FOR_WHAT = new RegExp(String.raw`^(?:for|on|at) (?:[a-z\d#'&/-]+ ){1,6}?(?:that|which|who)(?:'s)? (?:\w+ ){0,2}(?:${GAVE_UP})${AND_SO}|^to (?:replace|fix|repair|swap(?: out)?|change out) [a-z' ]+$`);
/** "The driver can leave it outside", "we have 3 jobs waiting on this": the people around it. */
const PEOPLE = /^(?:(?:and|but|so|also) )*(?:(?:the |our |my |your )?(?:driver|drivers|guys?|foreman|super|boss|crew|helper|office|shop|gate|dock|warehouse) (?:can|could|will|would|is|are|has|have|knows?|needs?|should|may|must|might|opens?|closes?)\b|(?:we|i)(?:'ve)? (?:have|had|got)(?: got)? (?:\d{1,3}|an?|two|three|four|another|some|other|a few|a couple|a couple of) (?:more |other |big |new )?(?:jobs?|guys?|trucks?|men|crews?|units?|tenants?|people|meetings?|inspections?|inspectors?|deadlines?|customers?|calls?|stores?|panels?|rooftops?|buildings?|shutdowns?|floors?)\b)/;
/** Papers, and what is on file: they come with the goods or go to somebody, and nobody picks them off a shelf. */
const PAPERS = new RegExp(String.raw`\b(?:(?:spec|cut|data|safety|tech|info)(?:ification)? ?sheets?|submittals?|manuals?(?! (?:start|reset|transfer|motor|control|switch|override|valve|shut|operat|disconnect|t-?stat|thermostat|damper))|literature|brochures?|warrant(?:y|ies)|tracking|cop(?:y|ies) of (?:the|my|our|your|an?|that|this)|invoices?|statements?|receipts?|(?:card|price|pricing|account|acct|number|address|po|terms) on file)\b`);
/** "Is that one UL listed", "does it fit a Homeline panel": about the goods they just named. */
const OF_IT = /^(?:(?:and|but|also|btw) )*(?:(?:do|does|will|would|is|are|was|were|has|have) (?:it|this|these|those|they|that|them)\b(?! (?:be here|come|ship|arrive))|can (?:it|this|these|those|they|that) (?:fit|work|go|hold|handle|take|run|mount|be used)\b|(?:is|are) (?:this|that|these|those) (?:ones?|kind|type)|how (?:long|much|many|do|does|is|are) (?:it|this|these|those|they|the|does|do|is|are|warranty)\b)/;

/**
 * Length of the clause at the start of `text` when it only goes with the goods in
 * front of it, and 0 when it may ask for something.
 */
export function asideIn(text: string): number {
  const clause = CLAUSE.exec(text)?.[0] ?? "";
  const end = ASKS_AGAIN.exec(clause)?.index ?? clause.length;
  const said = clause.slice(0, end).trimEnd();
  return [WHY, FOR_WHAT, PEOPLE, PAPERS, OF_IT].some((one) => one.test(said)) ? said.length : 0;
}

/** Words that lead on to such a clause without a comma: "10 A48 because ours blew", "2 QO120 w/ cut sheets". */
export const LEADS_ASIDE = /^(?:because|cause|cuz|cos|bc|since|as|with|w|con|for|on|at|to)$/;
/** And what one of them follows: a comma, a dash, a bracket, an "and". */
export const OPENS_ASIDE = /^(?:[,;:(.\u2013\u2014-]{1,3}|and|plus|also|but|so|&|\+|n)$/;

const STARTS = /(?:(?<=[,;:(.\u2013\u2014-] ?)|\b(?=(?:because|cause|cuz|cos|bc|since|as|with|w|for|on|at|to) ))[a-z]/g;
/** A longer row is no row of a list, whatever is taken out of it. */
const LONGEST_ROW = 300;

/** A row of a list with nothing in it that only goes with its goods: "a 30 amp disconnect, the old one is dead". Positions stay. */
export function withoutAsides(row: string): string {
  if (row.length > LONGEST_ROW) return row;
  let left = row;
  let from = 1;
  for (const { index } of row.matchAll(STARTS)) {
    const length = index < from ? 0 : asideIn(row.slice(index, index + LONGEST_ASIDE));
    if (length === 0) continue;
    from = index + length;
    left = left.slice(0, index) + " ".repeat(length) + left.slice(from);
  }
  return left;
}
