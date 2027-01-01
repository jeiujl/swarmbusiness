import type { Span } from "@/lib/types";

/**
 * Reads what a sentence takes back: "scratch the HOM250", "never mind that one",
 * "please cancel this order". The verb alone says little. "Do not need delivery",
 * "don't forget the QO230" and "cancel it if it's late" have one too, and take
 * nothing off. What it is about, a not, an if and a day decide.
 */

/** Which lines they mean when they do not name the goods. */
export type Which =
  /** "That", "it", "the last two". `both` and `implied` may as well mean others: nobody said which. */
  | { last: number; both?: true; implied?: true }
  /** "The first two". */
  | { first: number }
  /** "Line 3", "the second one", "items 2, 4 and 5". Places on the list, from 1. `bare` without a word that says so: "drop 3". */
  | { nth: number[]; bare?: true }
  /** "All of it", and "everything but the QO120" when `but` names what stays. */
  | { all: true; but: boolean };

export interface TakenBack extends Span {
  /** Where the words begin that say what is taken back. */
  object: number;
  /** Null when they name the goods. */
  which: Which | null;
  /** Nothing says which one but "that" or "it", or not even that: "nvm". */
  bare: boolean;
  /** The goods stand in front of the verb: "the QO230 we no longer need". */
  fronted: boolean;
  /** An if, a question or another order: only a person can tell what comes of it. */
  open: boolean;
  /** "Cancel the rest", which is clear when they said what to keep. */
  rest: boolean;
  /** "We already have the panel": worth a word only when the panel is on the list. */
  has: boolean;
}

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");

/** What nobody sells. "Don't need the paperwork" takes no goods back. */
export const NO_GOODS =
  /^(?:deliver(?:y|ies)|ship(?:ping|ment|ments)|freight|driver|truck|quotes?|quotation|pric(?:e|es|ing)|invoices?|receipts?|statements?|bills?|billing|paper ?work|papers?|cop(?:y|ies)|submittals?|specs?|cut ?sheets?|sheets?|tracking|po|p\.?o\.?|number|numbers|calls?|call ?backs?|reply|replies|response|answer|emails?|e-mails?|texts?|messages?|voicemails?|subs?|substitut\w{1,6}|alternat\w{1,5}|equivalents?|mess|typos?|typing|spelling|grammar|handwriting|noise|question|questions|small|talk|joke|help|hurry|rush|discount|deal|credit|account|appointment|meeting|visit|signature|date|time|times|today|entrega|envio|factura|cotizacion|recibo|prisa|\d{1,2}(?:am|pm)|[ap]m)$/;

/** Only "the", "that" and the like make a verb of "drop" or "skip": there are drop-in anchors, too. */
const ONE = "(?:the|that|this|those|these|them|it|my|our|any|all|both|el|la|los|las|es[oa]s?|est[oa]s?)";
/** Or a part number, or a line: "skip QO230", "skip line 2". */
const PICKED = String.raw`(?:${ONE}\b|[a-z]{1,8}-?\d|(?:line|item|row|number|no\.?|#) ?#?\d)`;
const FEW = String.raw`(?:(?:\d{1,4}|one|two|three|four|five|six|half|a couple) of (?:the|those|these|them)|${ONE})`;
const ITS = "[a-z0-9/#.'\"-]{1,16}";

/** A number that ends there, or goes on politely. With another word behind it, it is a street: "to 1420 Harlem Rd". */
const COUNT = String.raw` \d{1,4}\b(?!['"])(?! (?!(?:please|pls|instead|now|and|if|each|ea|pcs?|total|only|thanks|thx|for|because|since|so|then|but|today)\b)[a-z])`;
/** "Drop the 120s to 2", "cut it back to 4": fewer of them, and not none. */
const TO_A_COUNT = String.raw` (?:${ONE}\b|[a-z]{1,8}-?\d)[a-z0-9/-]{0,14}(?: [a-z0-9/-]{1,14}){0,3}? to${COUNT}`;
/** Goods by name. A verb or a reason behind them starts something new: "drop the 230s got some in the truck". */
const GOODS = String.raw`(?: (?!(?:and|but|then|send|ship|just|from|we|i|you|he|they|got|gets?|have|has|had|found|need|is|are|was|were|some|already|until|till?|for|off|at|by|on|in|to|next|because|cause|since|if|there|here)\b)[a-z0-9'/-]{1,14}(?= )){1,4}`;
const LOAD = String.raw` (?:it|them|these|those|this|(?:the|this|that|my|our) (?:order|shipment|delivery|load|materials?|stuff|parts|package|boxes))`;
const TO = String.raw`to\b(?!${COUNT})(?! (?:make|save|keep|get|stay|help|cut|hit|meet|fit|bring|lower|reduce|come)\b)`;
const PLACE = `at|behind|inside|near|next to|outside|on|in|over (?:at|to|by|there|here)|${TO}`;
/** "Drop it at gate 4", "drop the 230s off at the shop": where they want it. "On this one" is no place. */
const SOMEWHERE = String.raw`(?:${LOAD}(?: off)? (?:${PLACE}|by|with|under|around|there|here)|${GOODS}(?: off)? (?:${PLACE}|by\b(?!${COUNT})))\b(?!')(?! (?:(?:this|that|the|my|our|your|last) )?(?:one|order|list|quote|quotation|request|po|ticket|price|cost|case|budget|second thought)s?\b)`;
export const DROPS_OFF = new RegExp(String.raw`\bdrop(?:ped)?(?=${SOMEWHERE})`);
export const LOWERS = String.raw`(?:drop|lower|reduce|cut|raise|increase|bump)(?=${TO_A_COUNT})`;
const STRIKE = words(String.raw`
  scratch(?=[ ,.;:!?)]|$)(?! (?:awls?|pads?|guards?|coats?)\b)
  (?:cancel|void|delete|remove|nvm|never ?mind|forget(?: about)?|disregard|ignore|omit|olvid[ae](?:te)?(?: de)?|borr[ae]|elimin[ae]|cancel[ae])(?=[ ,.;:!?)]|$)
  (?:take|strike|leave|cross|pull) (?:off|out)(?= (?:following|below)\b)
  (?:skip|lose|nix|strike|kill|ditch|scrap|leave (?:off|out)|take (?:off|out)|hold off on|pass on|quit[ae])(?= ${PICKED})
  drop(?= ${PICKED})(?!${SOMEWHERE})(?!${TO_A_COUNT})
  skip(?= \d{1,4} )
  hold(?= (?:off (?:on )?)?(?:that|this|the last) one\b ?(?:[.,;)]|$))
  hold(?= ${ONE} (?:${ITS} ){1,4}(?:for now|off)\b)
  (?:take|leave|strike|pull|cross|cut)(?= ${FEW} (?:${ITS} ){0,5}(?:off|out)\b(?! (?:at|by|to|front|back|there|on the|(?:of )?(?:the|your|my|our|that|his|her|their|a) (?!(?:\w+ ){0,2}(?:list|order|quote|quotation|rfq|po|request|job|ticket|sheet|estimate|bid|one)\b))))
  (?<=(?:^|[,.;(\n] ?))no(?= [a-z]{1,8}-?\d[a-z0-9-]{0,14}(?:[,.;)\n]|$| (?:this|needed|please|on|for)\b))
  (?<=(?:^|[,.;(\n] ?|\bbut ))not(?= (?:the |any )?[a-z]{1,8}-?\d)
  (?<=\b(?:wait|actually|oh|sorry)[,. ]{1,3})no(?= (?!make|wait|it\b|that|i\b|we\b|the\b|not\b|sorry|worries|problem|\d)[a-z])
`);
/** They found what they asked for. */
const HAS = String.raw`already (?:have|got|had|bought|ordered|grabbed|picked up|found)(?= ${PICKED})|(?:have|got|had|found) (?:plenty|enough|lots|tons|a bunch)(?: left)? of(?= ${ONE}\b)`;
/** "Go ahead with all but the QO230". "We have everything but the QO230" says the opposite. */
const ALL_BUT_THIS = String.raw`(?<!\b(?:have|had|has|got|received|found|sent|shipped|delivered|brought|cancel|scratch|drop|skip|delete|remove|omit|kill|nix|scrap|ditch|lose|void|forget|strike) )(?:all|everything)(?: of (?:it|them|this|that|these|those))? (?:but|except(?: for)?|other than|besides|minus)(?= ${PICKED})|(?:minus|excluding|leaving (?:off|out))(?= ${PICKED})`;
const REFUSE = words(String.raw`
  ${ALL_BUT_THIS}
  (?:don'?t|do not|won'?t|will not|no longer|not going to|not gonna|aren'?t going to) (?:really |actually |even |be )?(?:need(?:ing|ed)?|want(?= ${ONE}\b))(?: to (?:order|buy|get|have))?
  (?:don'?t|do not) think (?:we|i|he|she|they)(?:'ll| will)? need
  no need for
  (?:is|are)n'?t needed|not needed
  (?:don'?t|do not) (?:send|ship|include|quote|add|order|bring|pack|bother with|worry about)(?= ${PICKED})
  (?:good|all set|covered) on(?= ${ONE}\b)
  ${HAS}
  (?:(?:[a-z]{2,12} )?(?:says?|said) )?no (?:on|to)(?= (?:the|that|those|these|this)\b)
  ya no (?:(?:me|lo|la|los|las|se) ){0,2}(?:ocup\w{1,4}|necesit\w{1,4}|quier\w{1,2}|queremos|va|van)
  no (?:ocup\w{1,4}|necesit\w{1,4}|quiero|queremos)(?= (?:el|la|los|las|es[oa]s?)\b)
`);
/** The second kind comes with a day as often as not: "don't need it till Friday". */
const VERB = new RegExp(String.raw`\b(?:(?:${STRIKE})|(${REFUSE}))\b`, "g");

/** "Don't forget", "please do not skip": they want it all the more. */
const NEGATED =
  /\b(?:don'?t|do not|doesn'?t|does not|can'?t|cannot|can not|won'?t|will not|never|not|nor|didn'?t|did not|shouldn'?t|should not|wouldn'?t|without|hate|rather not|instead of|no need)(?: (?:please|just|you|we|i|me|let|us|them|him|her|to|want|wanna|ever|even|go|and|have|need|be|fully|accidentally)){0,4} $/;
/** "No canceles el pedido". In front of an English verb a "no" is one more second thought: "no scratch that". */
const NEGADO = /\b(?:no|nunca)(?: (?:me|se|te|le|vayas?|a)){0,3} $/;
const SPANISH = /^(?:olvid|borr|elimin|quit|cancel(?:[ae]|ar|es|en)\b)/;
const isNegated = (before: string, verb: string) => NEGATED.test(before) || (SPANISH.test(verb) && NEGADO.test(before));
const HAS_THEM = /^(?:already|have|got|had|found)\b/;
const TAKES_WORDS = /^(?:forget|disregard|ignore|never ?mind|nvm|scratch|olvid)/;
const SAID = /^ (?:(?:everything|all|lo) )?(?:what|that|que) (?:i|we|he|she|they|te|les)\b/;
/** "I forget what size": nobody is told to forget anything. */
const JUST_FORGETS = /\b(?:i|we|he|she|they|always|keep|guys|might|may|to|did you) $/;
/** "2 scratch awls", "a drop ceiling". */
const COUNTED = /(?:^|[ (])(?:\d{1,5}|an?|some|no) $/;
/** Small words in front that belong to the verb. */
const LEAD = /(?:\b(?:we|we're|were|i'm|im|i|you|they|he|she|let's|lets|can|could|will|we'll|i'll|going to|please|pls|actually|just|go ahead and|the|that|those|de|favor)\s){1,5}$/;

/** "Till Friday", "right away": when they need it, and not whether. */
const LATER =
  /\b(?:till?|until|before|by|for (?:a|an|another|\d{1,2}|two|three|the next)(?: \w+)? ?(?:day|week|month|hour|couple|few)s?|yet|today|tonight|tomorrow|this (?:week|afternoon|morning|month)|next (?:week|month|year|mon|tue|wed|thu|fri)\w*|right (?:away|now|this)|immediately|asap|any ?time|in (?:a|any) (?:hurry|rush)|(?:so|that|this) (?:soon|fast|quick)(?:ly)?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|hasta|antes)\b|'til\b/;
/** "Everything but the 230s can wait": what is said of all the others takes nothing off. */
const OF_THE_REST = /\b(?:is|are|was|were|came|showed|arrived|can|could|has|have|goes|go|looks?|by|first|now)\b/;
/** "The 4 QO120 I asked for on Monday": that day is over. */
const ASKED_BEFORE = /\b(?:(?:that|which) )?(?:i|we|he|she|they|you) (?:just |already )?(?:asked|ordered|sent|called|wanted|said|put|had|requested|got|bought|gave)\b.*$/;
const UNTIL = /\b(?:till?|until|hasta)\b|'til\b/;
const SENDS = /^(?:don'?t|do not) (?:send|ship|bring|pack)$/;
/** "Don't send the strut with the truck": how or where to, and not whether. "With this order" is whether. */
const ANOTHER_WAY = /\b(?:(?:with|on|in|to|by|via|from) (?!(?:the|this|that|my|our) (?:order|list|quote|one|request|po|shipment|time)\b)|without|together|separate(?:ly)?|loose|unless|first)\b/;
/** ", we'll pick them up", "they go to the job". "We'll get them from Dave" gives them up. */
const COMES_FOR =
  /^[\s,.;:-]{0,3}(?:(?:and|but|so|because|cause|since) )?(?:(?:we|i|he|she|they|one of us|somebody|someone|my guys?|the guys?|the crew)(?:'ll| will|'re| are|'m| am| can| is|'s)? (?:just )?(?:going to |gonna )?(?:pick(?:ing)?|pickup|grab|get|come|coming|stop|stopping|swing|swinging|drive|driving)\b(?! (?:(?:it|them|those|these|that|some|one) )?(?:elsewhere|somewhere|from|at|locally|online))|(?:they|it|those|that|these) (?:goes?|are going|is going|need to go|needs to go) (?:to|straight|on|out)\b|(?:will[- ]call|pick ?up|hold (?:it|them|those|that))\b)/;
/** "Don't need them delivered": how, and not whether. */
const HOW = /\b(?:delivered|shipped|sent|dropped|installed|cut|assembled|wired|boxed|wrapped|overnighted|expedited|rushed|certified|labell?ed|stamped|quoted|priced|entregad\w{1,2})\b/;
/** "Don't need more than 6", "don't need all 10": how many. */
const HOW_MANY = /^(?:more than|that many|as many|so many|all \d|all of the \d|the full)\b/;

const IF = /\b(?:if|unless|in case|whenever|as long as|provided|si)\b/;
/** "If it's not too late" and "let me know if" set no condition. */
const POLITE_IF =
  /\b(?:(?:if|when|whenever) (?:you (?:can(?!'?t|not)|could(?!n'?t)|get (?:a|this|the)|don'?t mind|would(?!n'?t)|haven'?t|have not|didn'?t|did not)|(?:it'?s|it is|its|that'?s)? ?(?:not |still )?(?:too late|possible|ok|okay|alright|all right)|at all possible)|(?:let me know|tell me|see|check|not sure|wondering|ask|asked|find out|confirm) (?:if|when))\b(?: (?:chance|minute|sec|second|moment))?/g;
/** "Need it by Friday or cancel the order". */
const OR_ELSE = /\b(?:or|otherwise|else|o)(?: (?:else|we|i|you|just|please|we'll|i'll|can|will|have to|need to|then)){0,4} $/;
const PERHAPS = /\b(?:might|may|could(?! you)|probably|maybe|thinking (?:of|about)|about to|did you|have you|has|why)(?: (?:have to|need to|want to|just|ever|already)){0,2} $/;
/** "Should we skip the QO230?" */
const ASKS = /^\W*(?:(?:and|so|also|hey|ok|or|but)\W+){0,2}(?:should|do|does|did|is|are|was|were|why|what|how|have|has|would (?:it|we|that|i))\b/;

const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
/** "From Monday's order", "on the other PO". */
const ELSEWHERE = new RegExp(
  String.raw`\b(?:from|on|off) (?:(?:the|my|our|that|this) )?(?:yesterday|${DAY}|(?:last|other|previous|earlier|prior|old) (?:order|list|quote|po|rfq|request|one we|e-?mail|week|month|time)|order ?(?:#|no\.?)? ?\d|p\.?o\.?\b ?#? ?\d|[a-z]{3,12}'s (?:order|list|quote|e-?mail))`,
);
/** What may stand in front of a verb without being what it is about. */
const LEADS_IN = /^(?:[\s,.;:()*-]|\b(?:we're|were|i'm|im|and|also|oh|ok|okay|no|nah|wait|actually|sorry|hey|well|so|but|hmm+|uh|um|or|then|on second thought|i guess|i think|guess|think|pues|mejor|y|ah)\b)*$/;

/** Words that may follow without saying anything of what they mean. */
const TAIL =
  /(?:[\s,.!?;:)-]|\b(?:please|pls|plz|por favor|thanks|thx|ty|too|also|as well|now|then|guys|lol|sorry|after all|any ?more|any ?longer|ya|entirely|completely|altogether|for now|(?:from|off|on) (?:the|this|my|our|that) (?:list|order|quote|rfq|one|job)|off|out|this time|for (?:this|the) (?:job|order|one)))+$/;
const NUMBERS: Record<string, number> = {
  one: 1, first: 1, "1st": 1, top: 1, two: 2, second: 2, "2nd": 2, couple: 2, both: 2, three: 3, third: 3, "3rd": 3, few: 3, four: 4, fourth: 4, "4th": 4,
  five: 5, fifth: 5, "5th": 5, six: 6, sixth: 6, "6th": 6, seven: 7, seventh: 7, "7th": 7, eight: 8, eighth: 8, "8th": 8,
};
const numberOf = (word: string | undefined) => (word === undefined ? 1 : (NUMBERS[word] ?? (Number(word) || 1)));
const POINTS = /^(?:that|this|it|them|those|these|any|es[oa]s?|est[oa]s?)(?: (?:one|ones|line|item|thing))?$/;
const LAST = /^(?:that |the |this |my |those |these )?(?:very )?last(?: (one|two|three|four|five|\d|couple|few))?(?: (?:ones?|lines?|items?|things?|entry|row))?$|^(both)(?: of (?:them|those|these))?$|^(?:el|la) ultim[oa]$/;
const FIRST = /^(?:the |those |my )?(?:first|top) (two|three|four|five|\d|couple|few)(?: (?:ones|lines|items|things))?$/;
const NTH = /^(?:the |that |this |my )?(?:(first|second|third|fourth|fifth|sixth|seventh|eighth|1st|[2-8](?:nd|rd|th)|top)(?: (?:one|line|item|row|entry|thing|part))?|(?:line|item|row|number|no\.?|#)(?: item| no\.?| number)? ?#? ?(\d{1,2}))$/;
const LOT = String.raw`(?:everything|all (?:of )?(?:it|this|that|them|these|those|the (?:above|stuff|items))|it all|all(?= ?(?:[,.;!?]|$|but |except ))|(?:the|this|that) (?:whole|entire) (?:thing|lot|list|order)|any of (?:it|this|that|them|these|those)|todo(?: es[oa]| est[oa])?)`;
/** Of what, only they can say. */
const REST = /^\W*(?:the |los |las )?(?:rest|others?|remaining|remainder|demas)\b/;
const ALL = new RegExp(String.raw`^${LOT}(?: (?:above|listed|on (?:this|the|my) (?:list|order)))?$`);
const ALL_BUT = new RegExp(String.raw`^${LOT},? (?:but|except(?: for)?|besides|other than|menos|excepto) `);

/** Where the sentence around a position starts and ends, no further off than anybody writes one. */
function sentenceAround(text: string, start: number, end: number): Span {
  const before = text.slice(Math.max(0, start - 140), start);
  const isOver = /[.!?]/.test(text[end - 1] ?? "");
  const from = Math.max(before.lastIndexOf("\n"), ...[...before.matchAll(/[.!?](?=\s)/g)].map(({ index }) => index)) + 1;
  if (isOver) return { start: start - before.length + from, end };
  const after = text.slice(end, end + 140).search(/[.!?](?=\s|$)|\n/);
  return { start: start - before.length + from, end: after < 0 ? Math.min(text.length, end + 140) : end + after + (text[end + after] === "\n" ? 0 : 1) };
}

/** Whether what they say at a verb hangs on something, or is only asked. */
function isOpen(text: string, sentence: Span, at: number): boolean {
  const [before, after] = [text.slice(sentence.start, at), text.slice(at, sentence.end)].map((part) => part.replace(POLITE_IF, " "));
  if (IF.test(before) || IF.test(after) || OR_ELSE.test(before) || PERHAPS.test(before)) return true;
  return text[sentence.end - 1] === "?" && ASKS.test(text.slice(sentence.start, at));
}

/** Where what a verb is about ends for sure. */
const STOPS = /[,;:!?\n]|\.(?=\s|$)|\b(?:and|but|need|needs|want|send|add|just|also|then|pero|y)\b|$/;
/** What is left of some words once all that says nothing of the goods is gone. */
const bared = (words: string) => words.replace(TAIL, "").replace(/^[\s,]+/, "");

function whichIn(said: string): Which | null {
  if (said === "" || POINTS.test(said)) return { last: 1 };
  const last = LAST.exec(said);
  if (last) return { last: numberOf(last[1] ?? last[2]) };
  const first = FIRST.exec(said);
  if (first) return { first: numberOf(first[1]) };
  const nth = NTH.exec(said);
  if (nth) return { nth: [numberOf(nth[1] ?? nth[2])] };
  return ALL.test(said) ? { all: true, but: false } : null;
}

const LONGEST = 240;
/** "Never mind", which needs no more words to be about what stands in front of it. */
const ALONE = /^(?:never ?mind|nvm)$/;
/** "Found one", "we already have it": why, and not which. */
const WHY = /^ ?(?:(?:we|i|he|she|they)(?:'ve| have| has)? )?(?:already )?(?:found|got|have|had|bought|borrowed)\b/;
/** What the words from one position to another take back, or null when they take back nothing. */
export function takenBack(text: string, start: number, end: number): TakenBack | null {
  // "Wait, no QO230": what goes before may stand in front of a comma.
  const ahead = Math.min(start, 12);
  for (const verb of text.slice(start - ahead, end).matchAll(VERB)) {
    const at = start - ahead + verb.index;
    if (at < start) continue;
    const object = at + verb[0].length;
    // Nobody needs more words than this to say what they mean.
    const stop = Math.min(end, object + LONGEST);
    const rest = text.slice(object, stop);
    const before = text.slice(Math.max(0, at - 60), at).replace(/\s/g, " ");
    const refuses = verb[1] !== undefined;
    // A day may have been read already, and then stands behind these words.
    const reach = text.slice(object, stop + Math.max(0, text.slice(stop, stop + 48).search(STOPS)));
    const points = new RegExp(String.raw`^ ${ONE}\b`).test(rest);
    if (isNegated(before, verb[0]) || (!points && COUNTED.test(before) && !refuses && rest.trim() !== "")) continue;
    if (verb[0].startsWith("forget") && JUST_FORGETS.test(before)) continue;
    if (SENDS.test(verb[0]) && (ANOTHER_WAY.test(reach) || COMES_FOR.test(text.slice(object + reach.length, object + reach.length + 60)))) continue;
    const due = reach.replace(ASKED_BEFORE, "");
    if (UNTIL.test(due) || (refuses && isPutOff(due)) || (/^(?:all|everything)\b/.test(verb[0]) && OF_THE_REST.test(due))) continue;
    const front = text.slice(Math.max(start, at - LONGEST), at);
    const lead = LEAD.exec(front)?.[0].length ?? 0;
    const own = ALONE.test(verb[0]) && WHY.test(rest) ? "" : bared(rest);
    const own1st = front.slice(0, front.length - lead);
    // "Cancel PO 88121": the number was read already, and is what this is about.
    if (own === "" && bared(rest) === "" && bared(reach) !== "") continue;
    // "The QO230 we no longer need", "the last one we don't need".
    const turned = own === "" && !LEADS_IN.test(own1st);
    const said = turned ? bared(own1st) : own;
    const but = ALL_BUT.test(own);
    const which = but ? { all: true as const, but: true } : whichIn(said);
    const tail = (rest.includes("(") ? /[\s,.!?;:(-]*$/ : /[\s,.!?;:()-]*$/).exec(rest)![0].length;
    const sentence = sentenceAround(text, at, end);
    return {
      start: turned ? start : at - lead,
      end: Math.max(object, stop - tail),
      object: turned ? start : object,
      which: REST.test(rest) ? { last: 1 } : which,
      bare: said === "" || POINTS.test(said),
      fronted: turned,
      rest: REST.test(rest),
      has: HAS_THEM.test(verb[0]),
      // "Forget what I said about the QO230" may well mean that they need them.
      open: REST.test(rest) || (TAKES_WORDS.test(verb[0]) && SAID.test(rest)) || isOpen(text, sentence, at) || ELSEWHERE.test(text.slice(object, sentence.end).split(/[,;:]| (?:and|but|then) /, 1)[0]),
    };
  }
  return null;
}

const UNSEEN = new RegExp(
  String.raw`\b(?:on|to|for|in) (?:(?:the|my|our|that|this) )?(?:(?:last|other|previous|earlier|prior|old|existing|open|first|original) (?:order|po|list)|(?:yesterday|today|${DAY}|last week)'?s? (?:order|po|list))\b|\b(?:on|to) (?:po|p\.o\.) ?#? ?\d|\b(?:order|po|list|quote) (?:from|of) (?:yesterday|${DAY}|last week|this morning|the other day|earlier|before)\b|\b(?:order|po|list|quote) (?:i|we|he|she|they|[a-z]{3,10}) (?:just |already )?(?:placed|called|phoned|sent|gave|put|made|e-?mailed|texted|faxed|dropped)\b`,
);
/** Whether the sentence around some words is about an order from before. */
export function isUnseen(text: string, start: number, end: number): boolean {
  const sentence = sentenceAround(text, start, end);
  return UNSEEN.test(text.slice(sentence.start, sentence.end));
}

/** Whether some words behind "don't need" speak of a day, a manner or an amount, and not of the goods as such. */
export const isPutOff = (rest: string): boolean => LATER.test(rest) || HOW.test(rest) || HOW_MANY.test(rest.trim());

/** "Hey", "oh wait": words that only lead up to what they want to say. */
export const leadsIn = (words: string): boolean => LEADS_IN.test(words);

const BELOW = /^(?:(?:any of |all of )?(?:the )?(?:these|this|those|them|following|below|items below)(?: (?:items?|lines?|ones?|parts?|things?|below))?)?$/;
/** "Please take off the following:", over the rows it means. */
export function headsList(text: string, start: number, end: number): Span | null {
  if (text[end - 1] !== ":") return null;
  const back = takenBack(text, start, end);
  return back && !back.open && !back.fronted && BELOW.test(bared(text.slice(back.object, back.end))) ? { start: back.start, end: back.end } : null;
}

/** Whether a verb that takes something back starts at a position, with what it is about behind it. */
const STARTS = new RegExp(String.raw`(?:${STRIKE}|${REFUSE})\b(?= ${PICKED})|(?:nvm|never ?mind|forget it)\b`, "y");
export function startsTakingBack(text: string, at: number): boolean {
  STARTS.lastIndex = at;
  if (!STARTS.test(text)) return false;
  const stop = text.slice(at, at + 60).search(/[,.;!?\n]/);
  return takenBack(text, at, stop < 0 ? Math.min(text.length, at + 60) : at + stop) !== null;
}

/* ------------------------------------------------------------------ */
/* The whole order                                                     */
/* ------------------------------------------------------------------ */

export interface CalledOff extends Span {
  /**
   * this: the order in front of us. other: another one, or a message from before.
   * open: not said for certain, or a "do not cancel", which only wants to be read.
   */
  of: "this" | "other" | "open";
  /** The lines behind it are the ones they mean, and not what they want instead. */
  ahead: boolean;
}

const CALLS_OFF = "(?:cancel(?:l?ing|[ae]n?|es|ar)?|disregard|ignor[ea]|scrap|kill|void|scratch|nix|forget(?: about)?|never ?mind|nvm|call off|hold off on|olvid[ae](?:te)?(?: de)?)";
const NOT_THIS = String.raw`(?:last|previous|earlier|prior|other|old|first|original|second|duplicate|wrong|yesterday's|today's|${DAY}'s|[a-z]{3,10}'s)`;
const ORDER = String.raw`(?:order|request|rfq|quote(?: request)?|list|purchase order|po|job|pedido|orden|lista|cotizacion)s?(?! (?:prices?|pricing|numbers?|no\b|forms?|confirmation|total|name|site|box|qty|quantity|minimum|date|copy|status))`;
const MESSAGE = "(?:e-?mails?|messages?|texts?|correos?|mensajes?|voicemails?)";
const WHOLE = new RegExp(
  String.raw`\b${CALLS_OFF} (?:(this|that|the|my|our|your|all|el|la|mi|este|esta|ese|esa|nuestr[oa]) )?(?:whole |entire |complete |rest of (?:the|this|my) )?(?:(${NOT_THIS}) )?(?:${ORDER}|(${MESSAGE}))(?![a-z0-9'-])|\b${CALLS_OFF} (${LOT})(?![a-z0-9'-])`,
);
/** "Order 4471", "the order from Dave", "the order I sent yesterday". */
const WHICH_ORDER = /^\W{0,3}(?:#|no\.? ?\d|number|\d|from\b|for (?!(?:now|us|me|today|good)\b)|you\b|that\b|which\b|placed|dated|with\b|under\b|of\b|on (?!hold|my|this)|i (?!don|am|will|have)\w{1,10}|we (?:placed|sent|put|gave|made|called)\b|in the\b)/;
/** "Cancel everything on yesterday's list except the breakers." */
const BUT_THIS = /^(?: (?:on|in|from|off|of) [a-z' ]{1,30}?| above| below| here)? ?,? ?(?:but|except(?: for)?|besides|other than|minus|less|without|excluding|menos|excepto)\b/;
/** "Scratch all that, just send 6": what follows is what they do want. */
const INSTEAD = /\b(?:instead|new (?:one|list|order)|here(?:'s| is| are)|use th(?:is|ese)|(?:right|correct|corrected|revised|updated|real) (?:one|list|order)|just (?:send|need|get|do|want|give)|only (?:send|need|want)|replace|start over|en su lugar|mejor)\b/;

const WHO = "(?:(?:we|i|he|she|they|(?:the |my )?(?:customer|guy|boss|gc|owner|shop|office))(?:'ve|'s| have| has| already)? )?(?:just |already |actually |ended up )?";
/** "Never mind, found some": on a row of its own it calls off everything. */
const FOUND_SOME = new RegExp(
  String.raw`^\W{0,3}(?:(?:ok|okay|oh|hey|hi|actually|sorry|well|wait)[ ,]{1,2}){0,2}(?:never ?mind|nvm|forget (?:about )?it|disregard|cancel(?: (?:that|it|this))?)(?: (?:this|that|all|everything|please|guys))?(?: ?[,.!:;-]{1,3} ?|\n| (?=(?:we|i|he|she|they|customer|the customer|my guy)\b))${WHO}(?:found|got|getting|have|had|bought|buying|picked|changed|cancell?ed|went|sent|borrowed|don'?t need|won'?t need|job|the job|it'?s|its|they'?re|false alarm|wrong)\b`,
);

/** "Never mind the quote, just ship it": they want the goods and no paper. */
const JUST_SHIP = /\b(?:just|go ahead and|and) (?:ship|send|deliver|bring|process|enter|place) (?:it|them|everything|the)\b/;

/** "Cancel", "sorry guys, gonna have to cancel": with nothing named, it is the order. */
const JUST_CANCELS =
  /^\W{0,3}(?:(?:hey|hi|ok|okay|oh|sorry|so|well|actually|unfortunately|guys|guy|all|team|we|we're|we are|i|i'm|he|they|gonna|going to|have to|need to|needs to|got to|gotta|had to|want to|wanna|please|pls|plz|just|must|should|will|we'll|i'll|let's|and)[ ,]{1,2}){0,7}cancel(?: (?:please|pls|plz|thanks|on (?:you|ya|us|this one)))?(?=\s*(?:[.,;!:-]|\n|$))/;

/** Whether they call off a whole order, and which one. */
export function calledOff(text: string, start: number, given: number): CalledOff | null {
  // A PO or a day behind it was read already, and still says which order.
  const end = given + Math.max(0, text.slice(given, given + 48).search(STOPS));
  const clause = text.slice(start, end);
  const found = WHOLE.exec(clause);
  if (!found) {
    const row = text.lastIndexOf("\n", start - 1) + 1;
    const said = text.slice(row, row + 90);
    const cancels = JUST_CANCELS.exec(said);
    if (!(cancels && row + cancels[0].length > start) && !(text.slice(row, start).trim() === "" && FOUND_SOME.test(said))) return null;
    const { end: stop } = sentenceAround(text, start, end);
    return { start, end: stop - /[\s.!]*$/.exec(text.slice(start, stop))![0].length, of: "this", ahead: true };
  }
  const at = start + found.index;
  const behind = at + found[0].length;
  const rest = text.slice(behind, end);
  const [, which, another, message, lot] = found;
  if (lot && BUT_THIS.test(text.slice(behind, behind + 60))) return null;
  if (/\bquotes?$/.test(found[0]) && JUST_SHIP.test(text.slice(behind, behind + 60))) return null;
  const sentence = sentenceAround(text, at, end);
  const before = text.slice(Math.max(0, at - 60), at).replace(/\s/g, " ");
  const tail = /[\s,.!?;:(-]*$/.exec(clause)![0].length;
  const said = { start: at - (LEAD.exec(clause.slice(0, found.index))?.[0].length ?? 0), end: Math.max(behind, end - tail) };
  const ahead = !INSTEAD.test(text.slice(behind, behind + 120));
  if (isNegated(before, found[0]) || isOpen(text, sentence, at) || UNTIL.test(rest)) return { ...said, of: "open", ahead };
  const isThis = /^(?:this|este|esta)$/.test(which ?? "");
  const other = another !== undefined || (message !== undefined && !isThis) || (!lot && WHICH_ORDER.test(rest) && !(isThis && !/^\W{0,3}\d/.test(rest)));
  return { ...said, of: other ? "other" : "this", ahead };
}
