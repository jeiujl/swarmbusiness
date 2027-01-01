import type { TextRow } from "@/lib/engine/rows";
import { flattened, type Sentence } from "@/lib/engine/sentences";
import type { Extracted } from "@/lib/types";

/**
 * Who fetches the goods, and how fast they are wanted. "I'll come by for it" makes
 * it a pickup and "I will call you" does not. "Need these asap" is a rush, and
 * "quote asap" only hurries us.
 */

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
const GOODS = "(?:it|them|'?em|this|these|those|everything|all of (?:it|them|this)|the (?:order|stuff|materials?|parts|goods|rest|breakers|box(?:es)?))";
const DAYS = "today|tomorrow|tmrw|tonight|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|first thing|noon|now|asap|shortly|soon|later";
const WHEN = `(?:(?:at|around|about|by|before|after|on|this|in|for) |${DAYS})`;
const COUNTER = "(?:the |your )?(?:front |city |parts |order |will[ -]?call )?(?:counter|front desk|will[ -]?call)";
/** Somebody of theirs. An inspector who comes by fetches nothing. */
const SOMEBODY = "(?:i|we|he|she|they|one of (?:us|them|my guys|our guys|the guys)|(?:my|our) [a-z]{2,10}|(?!(?:you|that|this|it|inspectors?|engineer|owner|landlord|tenants?|architect|customers?|rep|utility|marshal|city|county|truck|ups|fedex|courier|driver|business|work|things|nobody|who|which|there)\\b)[a-z]{3,10})";

/** Somebody of theirs comes to the counter for it. */
const PICKUP = new RegExp(
  String.raw`(?<![a-z\d])(?:${words(String.raw`
    will[ -]?call
    p\/u(?! ?truck)
    pu(?= ${WHEN})
    pick(?:s|ing|in'?)?(?: ${GOODS})?[ -]?up
    (?:be|been|gets?|getting) picked up(?= ${WHEN}| by (?:us|me|our|my))
    (?:get|gets|grab|leave|have|hold|keep|set|put|stage|ready|waiting|be|meet)\b[^.;!?]{0,30}? at ${COUNTER}
    send(?:ing)? (?:a|my|our|the|one of (?:my|our)) (?:driver|runner|guys?|truck|helper|apprentice|crew)
    send(?:ing)? (?!(?:you|u|me|us|it|them|this|these)\b)[a-z]{2,12}(?: (?:over|down|by|out))? (?:for ${GOODS}|to (?:get|pick|grab|collect))
    sending (?!(?:you|u|me|us|it|them|this|these|that|the|a|an|my|our|quotes?|prices?|pricing|numbers?|pos?|payment|checks?|invoices?|info|pics?|pictures?|photos?|plans|drawings|specs|stuff|material|parts)\b)[a-z]{2,12} (?:over|down|by)
    (?:will|gonna|going to|can|to|i'?ll|we'?ll|he'?ll|she'?ll|they'?ll|i'?m|we'?re) (?:just |come |be |probably )?(?:grab(?:bing)?|swing(?:ing)? (?:by|in)|stop(?:ping)? (?:by|in)|com(?:e|ing) (?:by|in|get|down|over)|(?:run|drive|head|shoot|running|driving|shooting) (?:by|in|over|down|up)(?! (?:the|my|a|budget|there to)\b)|(?:get|fetch|collect) ${GOODS} at ${COUNTER})
    ${SOMEBODY}(?:'s| is| are|'re|'m| am)? (?:coming|stopping|swinging|driving|running|heading|headed|shooting) (?:by|in|over|down|your way|to you|to (?:get|pick|grab|collect))(?= ?$|[.,;!?)]| (?:for ${GOODS}|to (?:get|pick|grab|collect)|${WHEN}))
    (?:^|(?<=[.,;!?-] ?))(?:coming|stopping|swinging|driving|running|heading|headed) (?:by|in|over|down|your way|to you|to (?:get|pick|grab|collect))(?= ?$|[.,;!?)]| (?:for ${GOODS}|to (?:get|pick|grab|collect)|${WHEN}|it\b|them\b))
    com(?:e|ing) (?:get|for) ${GOODS}
    be (?:in|by|over|down) (?:to|and|for|at|around|about|this|today|tomorrow|after|before|first|later)
    ${SOMEBODY}(?:'?ll| will) be by
    (?:^|(?<=[.,;!?-] ?)|(?<=\b(?:i'?ll|we'?ll|he'?ll|she'?ll|i can|i will|we will|can|will) ))be there (?:in \d|at \d|at noon|around|about|shortly|soon|after|first thing|later|to (?:get|pick|grab))
    (?:i'?m|we'?re|he'?s|she'?s|driver'?s|driver is|guy is|truck is) (?:about |like |maybe |only )?(?:\d{1,2}|ten|fifteen|twenty|thirty|an|half an) ?(?:min(?:ute)?s?|mins|hours?) (?:out|away)(?! (?:of|on|from (?:the )?(?:job|site)))
    on (?:my|our|the|his|her|their) way(?= ?$|[.,;!?)]| (?:over|there|down|in|now)\b| to (?:you|get|pick|grab|(?:the |your )?(?:counter|shop|store|branch))\b)
    swing(?:ing)? by
    paso por
    pasar(?:e|emos)? por
    recoger(?:e|emos)?|recojo
  `)})(?![a-z])`,
  "g",
);
const W_C = new RegExp(String.raw`^\W{0,3}w\/c(?= ?$|[.,;!]| (?:${DAYS}|please|pls|at|by|pickup|pick up)\b)`);
/** "Will call you with the PO" and "Jim will call when he knows": he picks up the phone. */
const PHONES = /^ (?:you|u|ya|y'?all|back|with|when|if|once|as soon as|before|ahead|him|her|them|me|us|about|to|and (?:let|tell|confirm|see|ask)|in (?:a |the |my |our )?(?:po|p\.o|order|number|numbers|rest)|the|my|our|your)\b/;
const HE_PHONES = /(?:^|[^a-z])(?:i|we|he|she|they|someone|somebody|who|you|guys?|office|boss|foreman|super)(?:'s)? $/;
/** Our own driver, a parcel service, or a no in front of it. */
const NOT_THEM = /\b(?:you|your|yours|y'?all|ya|ups|fedex|courier|can'?t|cannot|won'?t|don'?t|do not|not|never|nobody|unable to|business is|things are|(?:need|have|get) (?:someone|somebody|you|a driver))\b[^,.;]{0,30}$/;
/** What they come for, or want fetched, and did not order here. */
const NOT_THIS =
  /^ (?:(?:the|my|our|a|an|some|any|that|those|these|your|this|his|her|one|two|\d{1,2}) ){0,2}(?:[a-z]{2,12} ){0,2}?(?:returns?|cores?|reels?|empt(?:y|ies)|defectives?|bad|old|junk|phones?|checks?|kids?|son|daughter|wife|rmas?|tanks?|cylinders?|pieces|slack|pace|speed|steam|scrap|warrant(?:y|ies)|wrong|extras?|left ?overs?|credits?|paperwork|trash|tools?|bill|tab)\b/;
/** They wait where the truck goes: "I'll be there to sign for it". */
const WAITS_FOR_US = /^[^.;!?]{0,30}\b(?:receive|sign|unload|accept|take delivery|let (?:you|him|them|the driver) in|open (?:up|the)|meet (?:you|him|the (?:truck|driver)))\b/;
const DELIVERS = new RegExp(
  String.raw`\b(?:ship(?:ped)? (?:to|it|them)|deliver(?:ed|y)?(?: to)?|drop ?ship|drop ${GOODS}(?: off)? (?:at|by|in)|bring ${GOODS} (?:to|out|over|by)|put (?:it|them) on (?:the|your) truck|send (?:it|them) (?:out|to)|entregar|entrega)\b`,
  "g",
);
/** A "no delivery" asks for none. */
const NOT_DELIVERED = /\b(?:no|not|don'?t|dont|doesn'?t|without|instead of|rather than|skip|never mind)(?: need| want| bother| have)?(?: (?:to|for|with|a|any|the|it|them|you to))*(?: be)? $/;
/** "Delivery: pickup" is a box of a form. */
const BOX = /\bdelivery\s?:.{0,20}(?:pick ?up|will ?call)/;
const BY_COUNTER = /^(?:ship )?(?:via|method|delivery)[:\s]{1,6}(?:pick ?up|will ?call|counter)/;

/** "If you have it ready, I'll swing by": who comes stands right in front of it. */
const THEMSELVES = /^(?:i|we|he|she|they)(?:'|ll\b| will\b| can\b)/;
const WHO_COMES = /\b(?:i|we|he|she|they|(?:my|our) [a-z]{2,10}|(?!(?:you|driver|guys?|truck|ups|fedex|courier|it|that|this|not|business|work|things|nobody)\b)[a-z]{3,10}(?= (?:will|is|can) $))\b/;

function comesFor(said: string): boolean {
  if (W_C.test(said)) return true;
  const delivers = delivered(said);
  return [...said.matchAll(PICKUP)].some(({ index, 0: cue }) => {
    const [before, after] = [said.slice(Math.max(0, index - 40), index), said.slice(index + cue.length, index + cue.length + 60)];
    if (cue === "will call" && (HE_PHONES.test(before) || PHONES.test(after))) return false;
    // "Drop it at the shop, Jim will be there at 7."
    if (/be there/.test(cue) && (delivers || WAITS_FOR_US.test(after))) return false;
    return (THEMSELVES.test(cue) || !NOT_THEM.test(before.split(WHO_COMES).at(-1)!)) && !NOT_THIS.test(after);
  });
}

const delivered = (said: string): boolean => [...said.replace(BOX, "").matchAll(DELIVERS)].some(({ index }) => !NOT_DELIVERED.test(said.replace(BOX, "").slice(Math.max(0, index - 40), index)));

export function readDelivery(rows: TextRow[], sentences: Sentence[]): "delivery" | "will-call" {
  const willCall = rows.some(({ text }) => BY_COUNTER.test(text)) || sentences.some(({ text }) => comesFor(text));
  // Both words in one message usually ask us which is quicker.
  return willCall && !sentences.some(({ text }) => delivered(text)) ? "will-call" : "delivery";
}

const COUNTED = "an?|the|some|one|two|three|four|five|six|a few|\\d";
const RUSH = new RegExp(
  String.raw`\b(?:${words(String.raw`
    asap
    a\.s\.a\.p
    rush(?: order| job)?
    urgent(?:ly|e)?
    emergency(?= (?:order|call|service|job|repair)|[.!,]|$)
    right away
    immediately
    (?:units?|lines?|systems?|machines?|plant|production|we|store|cooler|freezer|building|furnace|boiler|rtus?|compressor|conveyor|elevator|pump|oven|chiller)(?: (?:# ?)?[a-z]?-?\d{1,3}[a-z]?)?(?:'re|'s| is| are)? (?:all |completely |hard )?(?:down|dead)(?! (?:to|by|there|below|on|from|at|${COUNTED}))
    down unit
    (?:truck|driver|guy|guys|crew|someone) (?:is |are )?(?:waiting|standing (?:by|around))
    (?:losing|lose) product
    without (?:heat|power|cooling|air|a\/?c|hot water)
    (?<=(?<!(?:n'?t|not|no|never) )\b(?:need|want|gotta have|have to have|must have)(?:s|ed)?\b[^.;!?]{0,40})right now
    in a (?:bind|jam|pinch)
    no (?:heat|cooling|a\/?c|hot water)(?= (?:call|situation|at|in|and|since|right)|[.!,]|$)
    (?:need(?:ed|s)?|want(?:ed)?) (?:it |them |these |this |those )?yesterday
    dead in the water
    soon as (?:possible|you can|humanly)
    quick as you can
    (?:today|tonight|this (?:morning|afternoon)) if (?:at all |humanly )?(?:possible|you can)
    same[ -]day(?! (?:as|quotes?|pricing|prices?|answers?|we|they|he|i)\b)
    (?:super |really |this is |red )hot(?= (?:one|job|order|item)|[.!,]|$)
    hot (?:job|order|item|shot)
    expedited?
    overnight(?: it| them)?
    next day air
    critical(?= (?:order|down|need)|[.!,]|$)
    lo antes posible
    lo mas pronto posible
    para ayer
    drop everything
  `)})`,
  "g",
);
const NOT_RUSH = /\b(?:no|not|isn't|not a|nothing|without a|don't|never)(?: (?:real|big|super|that|an?|need(?:ed)? to|in an?|really|terribly|even|please))*\s?$/;
/** "That's all we need right now", "we just need a price right now": for the moment, and not in a hurry. */
const FOR_NOW = /\b(?:only|just|all|what|nothing else|that'?s it|enough)\b[^.;!?]{0,50}$/;
/** What we are to hurry with, when it is no goods. */
const AN_ANSWER = /\b(?:quot(?:e|es|ed|ation|ing)|pric(?:e|es|ing)|bids?|proposals?|numbers?|totals?|answers?|eta|availability|repl(?:y|ies)|respon[ds]e?|confirm(?:ation)?|let (?:me|us) know|(?:call|text|e-?mail|phone) (?:me|us)|get back|submittals?|cut ?sheets?|invoices?|p\.?o\.?)\b/;
const GOODS_MOVE = /\b(?:ship|deliver(?:y|ed)?|send (?:it|them|these|everything|the)|on ?site|arrive|pick(?:ing)? ?up|will ?call|drop(?:ped)?|here|there|material|parts|stuff|order (?:is|it|ships?)|need (?:it|them|these|this|those))\b/;
const A_NAME = /^ (?:st|street|ave|rd|university|hospital|medical|creek|lighting|lights?|exit)\b/;

export interface RushRead {
  rush: Extracted<string>;
  /** They hurry us for a quote. The goods may have time. */
  forAnswer: boolean;
}

/** The first words that say the goods are wanted fast, or else those that hurry our answer. */
export function readRush(raw: string, text: string, sentences: Sentence[]): RushRead | null {
  let answer: RushRead | null = null;
  for (const sentence of sentences) {
    const { flat: said, at } = flattened(text, sentence);
    for (const { index, 0: cue } of said.matchAll(RUSH)) {
      const [before, after] = [said.slice(0, index), said.slice(index + cue.length)];
      if (NOT_RUSH.test(before.slice(-40)) || A_NAME.test(after.slice(0, 12))) continue;
      if (/^(?:right now|right away|immediately)$/.test(cue) && FOR_NOW.test(before)) continue;
      const span = { start: at[index], end: at[index + cue.length - 1] + 1 };
      const rush = { value: raw.slice(span.start, span.end).replace(/\s+/g, " "), span };
      const clause = `${before.split(/[,;:()]| - | but | and (?=need|we|i|the|ship|send)/).at(-1)!}${after.split(/[,;:()]| - | but | and (?=need|we|i|the|ship|send)/, 1)[0]}`;
      if (!AN_ANSWER.test(clause) || GOODS_MOVE.test(clause)) return { rush, forAnswer: false };
      answer ??= { rush, forAnswer: true };
    }
  }
  return answer;
}
