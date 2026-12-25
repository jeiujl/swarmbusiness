/**
 * Tells mail that asks for nothing apart from a request: somebody who wants to
 * sell to us, or a customer who says in so many words that this is no order.
 */

/** What only people who sell to us write. One of these alone proves nothing. */
const SELLING = [
  /\bmoq\b|\bminimum (?:order|qty|quantity)\b|\b(?:full |by the )?container (?:pricing|price|load|quantit)/,
  /\bfree samples?\b|\bsample (?:kit|pack|box)\b|\bsend (?:you )?(?:some |a few )?samples\b/,
  /\bour (?:[a-z0-9-]{1,14} ){0,2}(?:pricing|prices?|price list|products?|catalog(?:ue)?|factory|portfolio|lineup|solutions?|platform|program|services?|clients|warehouse|inventory)\b/,
  /\bwe (?:are|'re) (?:a |an |the )?(?:[a-z0-9-]{1,14} ){0,3}(?:manufacturer|supplier|vendor|exporter|importer|wholesaler|factory|agency)\b|\bwe (?:offer|supply|manufacture|specialize|produce|represent)\b/,
  /\bunsubscribe\b|\bopt[ -]?out\b|\bnot interested\b|\b(?:won't|will not) reach out\b|\breply (?:with )?"?(?:stop|remove|no)\b|\bremove you from\b/,
  /\b(?:quick|brief|short|introductory) (?:call|chat|meeting|demo)\b|\b(?:15|20|30|fifteen|twenty|thirty) minutes\b|\b(?:book|schedule|set up) a (?:demo|time|call|meeting)\b|\bright person\b/,
  /\b(?:distributors?|companies|businesses|wholesalers|contractors) (?:like you|your size|such as yours|like yours)\b|\byour (?:customers|shelves|margins?|website|online store|buyers)\b|\bpoints (?:on|of) (?:the|margin)/,
  /\blimited[- ]time\b|\bspecial offer\b|\bpromotions?\b|\b\d{1,2} ?% (?:off|savings|discount)|\bact now\b|\bwhile supplies last\b|\bblowout\b|\bexclusive (?:deal|offer|pricing)\b/,
  /\bi(?:'d| would) love to (?:show|share|connect|chat|tell|learn)|\bhope this (?:e-?mail |message )?finds you\b|\breaching out\b|\bintroduc(?:e|ing) (?:myself|you|our)\b|\btouch(?:ing)? base\b/,
];
const ENOUGH = 3;

const NOT_ORDERING =
  /\b(?:do not|don't|dont|not) (?:want|need|looking|trying|here)(?: to)? (?:order|buy|purchase) (?:any ?thing|any\b)|\bnot (?:ordering|buying) (?:any ?thing|any\b)|\bnothing to order\b|\bno (?:queremos|quiero) (?:pedir|ordenar|comprar) nada\b/;

/** Why a message holds no order at all, or null when it may. `known` is a sender with an account. */
export function noRequestIn(text: string, known: boolean): string | null {
  if (NOT_ORDERING.test(text)) return "They say they are not ordering anything";
  return !known && SELLING.filter((sign) => sign.test(text)).length >= ENOUGH ? "A sales message to us, not a request" : null;
}
