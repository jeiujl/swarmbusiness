import { BRANCHES } from "@/data/company";
import { companyKey } from "@/lib/engine/account";
import { insists } from "@/lib/engine/asking";
import type { TextRow } from "@/lib/engine/rows";
import { sentencesOf } from "@/lib/engine/sentences";
import { DROPS_OFF } from "@/lib/engine/taking-back";
import type { Customer, OrderLine, Remark, RemarkTopic, Span } from "@/lib/types";

/**
 * What people write next to their order that is no goods, and that somebody has
 * to read before the quote goes out: who pays, how it ships, what went wrong last
 * time. Small talk is left alone. A list of everything would soon be read by nobody.
 */

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");

/** In this order: a sentence about a card for the Dorsey account is about who pays. */
const TOPICS: [RemarkTopic, RegExp][] = [
  ["tax", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:sales )?tax[- ]?exempt(?:ion)?
    exempt from (?:sales |state )?tax(?:es)?
    exempt(?:ion)?\b[^.;]{0,24}\btax(?:es)?
    tax[^.;]{0,16}\bexempt(?:ion)?
    resale (?:cert(?:ificate)?|number|permit|no\.?)
    for resale
    no (?:sales )?tax
    non-?taxable
  `)})\b`)],
  ["bill-to", /\b(?:charge|bill|book) (?:it |this |these |that |them |everything |all of (?:it|this|these) |the (?:order|whole thing|lot) )?(?:to|on|under|against) (?!(?:me|us|my|our|the|a|your|this|that|same|po|p\.o)\b(?! [a-z&' -]{2,30}(?:account|acct)\b))([a-z][a-z\d&'. -]{1,40}?)(?:'s)?(?: account| acct)?(?=[.,;:!?()]|$| - | and | please| pls| not | instead| this time)/],
  ["bill-to", /\b(?:put|charge|bill|goes|go|get it|this is) (?:[a-z]{1,10} ){0,2}(?:on|to|under) (?:the )?(?!(?:our|my|your|same|usual|house|open|regular|this|that|an?)\b)([a-z][a-z\d&'. -]{1,40}?)(?:'s)? (?:account|acct)\b/],
  ["payment", new RegExp(String.raw`\b(?:${words(String.raw`
    credit card
    (?:pay|paying|paid|put it|charge it|charge|run it|bill it)(?: for (?:it|this|these|them))? (?:with|by|on|in|to) (?:a |my |the |our |his |her )?(?:company )?(?:cards?|visa|amex|mastercard|cash|check|cheque)
    (?<!608 )(?:card|visa|amex|mastercard) (?:on file|number|over the phone)
    cash (?:sale|price|only)
    c\.o\.d\.?
    cod
    net ?\d{2}
    past due
    payment terms
    credit (?:app(?:lication)?|limit|hold)
    open an? account
  `)})(?![a-z])`)],
  ["earlier-order", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:return|returning|send(?:ing)? back|bring(?:ing)? back|take back|taking back)(?! air| grill| duct| vent| my| your| the call) (?:it|them|this|these|those|the|a|an|one|two|some|\d)
    returns?(?= (?:label|slip|auth|policy|from))
    rma
    refund(?:ed)?
    credit (?:me|us|for|on|memo|back)
    (?:need|want|get|issue|owe (?:me|us)) (?:a |the )?credit
    shorted
    (?:came|arrived|showed up|was|were|got here) (?:in )?(?:crushed|damaged|broken|bent|cracked|dented|wrong|short|wet|half empty|open|smashed)
    (?:was|were) short
    (?:sent|shipped|gave|delivered|got|brought)(?: me| us)? (?:the )?wrong
    wrong (?:ones?|parts?|size|item|order|color|box|boxes)
    never (?:came|showed(?: up)?|arrived|got here|got (?:it|them|the))
    still (?:waiting (?:on|for)|haven'?t|missing|owe(?:s|d)?)
    over ?charged
    double[- ]billed
    billed (?:me|us) (?:twice|for|wrong)
    (?:didn'?t|did not) (?:come|show(?: up)?|arrive|get (?:the|my|our))
    (?:returned|defective|doa|damaged|missing|(?<!x ?\d{1,2}"? )returns?|rtn)(?= ?(?:$|[.,;:!?)]))
    for (?:return|credit)
    (?:order )?status (?:of|on)|order status
    where(?:'s| is| are) (?:my|our|the) (?:order|stuff|shipment|delivery|parts|material|rest)
    (?:update|word|news|eta) on (?:my|our|the|that|this|those|these|po|p\.o|order)
    never (?:got|received|saw) (?:these|this|those|that|my|our|any|one|mine|ours|\d)
    invoice (?:#|no\.? ?|number )?[a-z]{0,3}-?\d{4,}
    you (?:guys )?(?:sent|shorted|billed|charged|shipped|owe)
  `)})\b`)],
  ["papers", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:cut|spec|data|safety data) ?sheets?
    submittals?(?! package)
    m?sds
    w-?9
    certificates? of [a-z]{4,12}
    (?:insurance|material|mill|test) cert(?:ificate)?s?
    (?:epa|608)(?: 608)? (?:cards?|cert(?:ification|ificate)?s?|license|number)
    lien waivers?
    tracking(?: numbers?| info| #)?(?! down)
    packing (?:slips?|lists?)
    buy american?
    made in (?:the )?u\.?s\.?a?
    o ?& ?m(?: manuals?)?
    (?:copy|copies) of (?:the|my|our|your|that|an?|all|last)
    (?:need|want|send|get|have|give|e-?mail|text|fax|forward|mail|see|include)(?: (?:me|us|him|her|them|over|out))?(?: (?:an?|the|my|our|your|that|this|last|all|both))?(?: [a-z]{2,10})? (?:invoices?|statements?|receipts?|packing lists?|order acknowledge?ments?|sales orders?|proof of delivery|pod)
    (?:invoices?|statements?|receipts?) (?:needs? to |has to |have to |must |should |to )?(?:go|be sent|be e-?mailed|e-?mailed|sent|mailed) to
    (?:put|include|reference|show|list|need|write) (?:the |our |my |a )?(?:po|p\.o\.|job)(?: name| number| #| no\.?)? on
  `)})(?![a-z])`)],
  ["delivery", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:call|text|phone|ring)(?: me| us| him| her| them| the [a-z]{3,10}| [a-z]{3,10})? (?:before|when|first|ahead|once|as soon as|on the way|(?:an? |\d{1,2} )?(?:hour|min(?:ute)?s?)(?: ahead| before)?)
    (?:gate|door|lock ?box) (?:code|is)
    (?:have|get) (?:it|them|this|these|everything|the (?:order|stuff|parts)|my (?:order|stuff|parts)) (?:all )?(?:ready|pulled|staged|boxed)
    (?:we|they|i|office|shop|site|store|plant|warehouse|yard|dock|place|building)(?: is| are|'?re|'?ll be| will be)? (?:closed|shut|not (?:open|there|here|in)|off)\b(?! (?:the|on|by))
    (?:nobody|no one|noone|somebody|someone) (?:is |will be |'s )?(?:there|here|on site|at the (?:shop|site|office))
    (?:new|different|other|correct|right|updated) address
    address (?:is|has|will|changed|changes)
    we(?:'?ve| have)? (?:just )?(?:moved|relocated)
    (?:ship|deliver|send|release|drop) (?:only )?\d{1,4}(?: [a-z]{1,10}){0,2} (?:at a time|per (?:release|drop|shipment|delivery|load|truck|week|month))
    (?:first|second|next|last|final) (?:release|shipment|drop|delivery)
    lift ?gate
    fork ?lift
    (?:loading |receiving )?dock (?:hours|closes|is|at|only)
    receiving (?:hours|closes|is|dock)
    (?:leave|drop|put|set|stage) (?:it|them|everything|this|the (?:order|stuff|boxes|material))(?: off)? (?:at|by|behind|in|inside|with|on|next|around|under)(?! (?:the |your |a )?(?:truck|quote|order|list|account|card|bill))
    leave (?:it |them |everything |this )?(?:on|in|at|by|behind|with|under|inside|next to) (?:the |our |my |your |an? )?(?:truck|van|trailer|porch|gate|garage|shed|dock|office|front desk|side door|back door|lock ?box|gang ?box|conex)
    ship (?:it |them |this |everything |the order )?(?:complete|together|all at once|in one|partial|what you have)
    (?:complete|full) (?:order|shipment|shipments) only
    no (?:partials?|partial shipments|back ?orders?|deliver(?:y|ies))
    haul (?:it |them |this |everything )?to
    freight (?:allowed|included|prepaid|collect|terms)
    ship(?:ped|ping)? (?:via|ground|air|freight|ltl)
    (?:ups|fedex|ltl|common carrier|courier|freight line)
    split (?:the |this |it )?(?:shipment|delivery|deliveries|order|into)
    (?:two|three|2|3|separate|partial) (?:drops|deliveries|shipments|releases|stops)
    hold (?:it|them|this|these|everything|the order|off)
    (?:do not|don'?t) (?:ship|deliver|send|release)
    (?:only |not )?deliver(?:y|ies)?(?: only)? (?:between|after|before|by \d|hours)
    (?:tag|label|mark)(?:ged|ed)? (?:it|them|each|every|for|by|the (?:boxes|order|bundles|material)|everything)
    (?:bag|box|bundle|kit|palletize|pack)(?:ged|ed|led)? (?:it|them|each|everything|by|separate(?:ly)?)
    f\.?o\.?b\.?
    (?:free|prepaid|collect|pay for|cover|include|including|includes?|with|plus) (?:the )?(?:freight|shipping|delivery)
    sign(?:ature)? (?:for|required)
    before the truck
    ask for [a-z]{3,12}
  `)})(?![a-z])`)],
  ["reply", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:call|text|phone|ring)(?: me| us| him| her| them| [a-z]{3,10})?(?: back)?(?:,? (?:(?:at|on) )?(?:my cell,? )?\(?\d{3}\)?[ .-]{1,2}\d{3}[ .-]\d{4})?,? (?:if|before|when|once|as soon as|after|first)\b
    if [^.;!?]{3,50} (?:call|text|phone|ring) (?:me|us|him|her)
    (?:quotes?|quotations?|bids?|proposals?|pricing|prices|replies|responses?|(?:order )?confirmations?|acknowledge?ments?|answers?) (?:is |are |will be |must be )?(?:due|needed|required|received)
    (?:confirm|acknowledge|verify)\b[^.;!?]{0,40}\b(?:by|before|no later than|asap|today|tomorrow|right away)(?= |$)(?! (?:hand|phone|email|text|the (?:truck|way)))
    (?:let (?:me|us) know|get back to (?:me|us)|need to know|want to know|need an answer|need a (?:yes|answer|response|reply))\b[^.;!?]{0,40}\b(?:by|before|no later than|asap|today|tomorrow|right away|this (?:morning|afternoon))(?= |$)
    bids? (?:closes?|opens?|goes out|go out)
    (?:reply|respond|answer|get back to (?:me|us)|(?:quote|price|prices|pricing|numbers?|bid|proposal|this|it)(?: back)?(?: to (?:me|us|him|her|them))?|turn(?:ing)? (?:this|it|them) in) (?:by|before|no later than) (?:the end|end of|close|noon|lunch|\d|mon|tue|wed|thu|fri|sat|sun|today|tomorrow|tonight|eod|cob|i leave|then)[^.;!?]{0,24}
    (?:need|want|have) (?:(?:the|your|a|this|my|some|firm|these) ){0,2}(?:quotes?|prices?|pricing|numbers?|bids?|proposals?)(?: back)? (?:today|tomorrow|tonight|this (?:morning|afternoon)|asap|right away|now|by|before)
    (?:call|text|phone|fax|e-?mail) (?:me|us|him|her|them|[a-z]{3,12}) (?:with |back with )?(?:the |a |your )?(?:total|totals|price|prices|pricing|quote|quotes|numbers?)
    (?:pdf|fax|text|e-?mail) (?:it |them |this |everything )?(?:to|at) (?:my|the|our)
    cc (?:me|us|him|her|them|[a-z]{3,12})
  `)})(?![a-z])`)],
  ["price", new RegExp(String.raw`\b(?:${words(String.raw`
    (?:best|better|lowest|good|sharp(?:est|er)?|budget(?:ary)?) (?:price|prices|pricing|numbers?|deal|you can do)
    price (?:break|match|hold)
    (?:match|beat) (?:the |their |that |this |his |my |your )?(?:price|quote|number|\$|\d)
    (?:match|beat) (?:[a-z'&]{1,15} ){1,3}(?:price|pricing|prices|quote|quotes|numbers?)
    (?:match|beat) (?:them|that|his|theirs|him)
    (?:can'?t|cannot|can not|won'?t|don'?t want to) (?:go|spend|pay) (?:over|above|past|more than)
    discount
    same (?:price|pricing) (?:as|we|i|you|from)
    (?:quote|price|break|itemi[sz]e|split|list|total|bill)(?: it| them| these| this| those| that| everything| the [a-z]{3,12})?(?: out| up| down)? (?:separate(?:ly)?|by (?:the )?(?:phase|unit|floor|area|building|room|panel|job|site|house|address)|per (?:unit|floor|phase|building|house))
    separate (?:quotes?|prices?|totals?|pricing|invoices?|po'?s)
    (?:as|for) an? (?:option|alternate|adder|alternative)
    add ?alternates?
    hold (?:the |that |this |your |these )?(?:price|prices|pricing|quote)
    (?:price|prices|pricing|quote|quotes) (?:has to be |have to be |must be |should be |needs? to be |to be )?(?:good|firm|valid|held) (?:for|through|thru|until|till)
    (?:price|prices|pricing|numbers?|quote) (?:that )?(?:you|we|u|yall|y'all)(?: guys)?(?:'ve)? (?:gave|sent|quoted|had|got|agreed|discussed|talked)
    contract (?:price|prices|pricing)
    what (?:can you|you can|can u|u can) do
    (?:i'?m|we'?re|the only thing i'?m) tight on
    (?:tariffs?|surcharges?|escalation)
    too high
    cheaper
    (?:they|he|she|someone|guys?|graybar|rexel|grainger|supply house|competitor|other (?:guy|house|supplier|quote)s?) (?:is|are|has|have|had|quoted) (?:me |us |them |it )?(?:at )?\$?\d
    (?:they|he|she|someone|guys?|graybar|rexel|grainger|supply house|competitor|other (?:guy|house|supplier)s?) wants? (?:\$\d|\d{1,5}(?:\.\d\d| (?:each|ea|apiece|per|for (?:it|them|that|the)|an?|bucks|dollars)\b))
  `)})(?![a-z])`)],
];

/** "Double the wire", "half that on the boxes": how much of something, with nothing said about what it is of. */
const CHANGES = /\b(?:double|triple|twice|half)(?: up on)? (?:the|that|those|these|of the|as many|as much|everything|it on)\b|\badd (?:\d{1,2} ?%|(?:five|ten|fifteen|twenty) percent)|\bround (?:it |them |these |everything )?(?:up|down)\b|\b(?:\d{1,3}|an?|one|two|three|a few|some|a couple) more (?:of|on) (?:each|everything|all)\b|\b(?:maybe|perhaps|possibly) (?:an?|another|one|two|\d{1,3}|some)(?: (?:extra|more|spares?))?\b/;

/** "Hold the 230s until Friday", and not "in 4 days to hold the build slot". */
const HOLDS_BACK =
  /\bhold (?:back|off)(?: on)? (?:the|that|this|those|these|my|our|all)\b|\bhold (?:the|that|this|those|these|my|our|all)\b[^.;!?]{0,60} (?:until|till?|for (?:now|a|the))\b|(?:^\W{0,3}|[,;] |\b(?:please|pls|and|but|also|just) )hold (?:the|that|those|these|my|our|all)\b/;
/** Words that may leave something off. When no line was struck for them, somebody has to read them. */
const LEAVES_OFF =
  /\b(?:no (?:worries|problem|big deal) if (?:not|you (?:can|do)(?:'?t| ?not))|nix(?:ed|ing)?|skip(?:ping)?|scratch|scrap|omit|exclud(?:e|es|ing)|disregard|delete|cancel(?:l?ed|l?ing)?|(?:leave|take) (?:\w{1,10} ){0,3}(?:off|out)|drop(?:ped)? (?:the|that|those|one|line|item)\b(?![^.;!?]{0,40} to \d)|(?:got|been|was|were|is|are|getting) cut (?:from|out)|furnish(?:ed|es|ing)|(?:we|i|they|he|gc|owner|customer)(?:'ll| will|'re| is| are)? (?:supply|supplying|provide|providing) (?:the|our|his|their|that|those)|by others|(?:all|everything) but|except(?! that)|minus the)\b/;

/** What stands in front of a street that they send us to: "use", "we are at", "the new address is". */
const LEADS_THERE = /(?<!\b(?:return|remit(?:tance)?|billing|mailing) address\W{0,3}(?:is )?)\b(?:to|at|is|use|into|near|behind|from|off|on|address|location)\b\W{0,3}(?:(?:our|the|my|their) (?:[a-z]{3,12} ){1,2}(?:at|on) )?$/;

const QUESTION =
  /^\W*(?:(?:and|also|oh|so|but|btw|hey|p\.?s\.?|quick (?:one|question))[ ,:]{1,2})*(?:(?:what|when|where|how|who|which|why)(?:'?s| is| are| was| were| did| do| does| will| much| many| long| soon| late| early| far| time| hours| would| can| could| about)|(?:is|are|will|does|did|was) (?!(?:it|this|that|there|these|those|everything|all)\b)(?:the )?[a-z'.]{2,14} (?:be )?(?:in|there|around|working|available|open|still|coming|back|here)\b|(?:did|do|does|is|are|was|were|will|would|can|could|should|have|has) (?:you|u|ya|we|i|he|she|they|it|there|this|that|these|those|the|your|our|my|any|anybody|anyone|someone)|any (?:idea|chance|word|news|update))\b/;
/** Words that ask us for the quote itself, or for nothing at all. */
const POLITE =
  /\b(?:quote|price|pricing|prices|numbers?|bid|proposal|availability|lead times?|help|the following|the below|this list|get (?:me|us|this|these|it|them|that|back)|send (?:me|us|it|them|this|these)|let me know|do (?:this|these|that|it)|how (?:are|is|was|have) (?:you|it|everything|things|your|the (?:weekend|holidays?|family))|how(?:'s| is) (?:it going|everything|business)|what'?s up|(?:make|makes) sense|ok(?:ay)?|right|thanks?)\b/;
/** "If any of this is wrong for the job please tell me": they want to be told, and a quote does not do that. */
const TELL_ME =
  /\b(?:tell|correct) (?:me|us)\b[^.;!?]{0,30}\bif\b|\bif (?:any of )?(?:this|that|these|it|anything|something) (?:is|are|looks?|seems?|sounds?) (?:wrong|off|not right|incorrect)\b|\badvise (?:(?:me|us|on|of|as to|the|your|an?|estimated|expected|exact) ){0,4}(?:ship|shipping|delivery|arrival|eta|status|tracking|when|if|whether|where|how)\b|\b(?:double[- ]?check|not sure (?:if|which|what|about))\b/;
/** One of these makes a question worth an answer, however politely it is put. */
const ANSWERABLE =
  /\b(?:how (?:long|soon|many|much|far|late)|lead times? (?:on|for|of|now)|when (?:can|will|would|could|is|are|do)|what (?:did|do) (?:we|i|you)|last time|open (?:on|till|until|saturday|sunday|late|tomorrow|the day)|carry|compatible|fit|work with|difference|instead|equivalent|good for|rated|on file|still (?:good|open|valid)|with tax|come to)\b/;

/** "Ordered these last week, when do they get here?" */
const ASKS_LATER = /[,;-] ?(?:(?:and|but|so) )?((?:when|where|what|how|who|which|did|do|does|is|are|was|were|have|has)\b[^,;?]{4,80}\?)$/;
const LONGEST = 180;

interface Around {
  raw: string;
  /** The same text in plain lower case, position by position. */
  text: string;
  /** The rows of the messages that count, without greetings and signatures. */
  rows: TextRow[];
  lines: Pick<OrderLine, "source" | "requestedPrice" | "leftOff">[];
  /** What stands in a field of the order already: the PO, the day, the address. */
  fields: Span[];
  /** Words that would take something back, and no line answers to. */
  open: Span[];
  /** What they say of a line by its place, and that is no change to it: "line 2 is for the shop". */
  ofLines: Span[];
  /** An if, or a "not before", that is about the whole order. */
  hanging: Span[];
  /** About the delivery, and in no field: a day nobody can mean, a second day, somebody to ask for. */
  delivers: Span[];
  /** A second PO that no line stands under. */
  papers: Span[];
  /** Streets they name that are not where the order goes. */
  places: Span[];
  /** Goods somebody may want that no line speaks of. */
  leftOver: Span[];
  /** Prices they mention and do not ask us for. */
  money: Span[];
  /** Prices they ask for without a word on which line they mean. */
  strays: Span[];
  customers: Customer[];
  /** Whose order it is. */
  customer: Customer | null;
}

export const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

/** The part of a sentence that a cue belongs to, when the sentence asks for goods as well. */
function clauseAt(text: string, sentence: Span, cue: Span, taken: Span[]): Span {
  let { start, end } = sentence;
  let isCut = false;
  for (const span of taken) {
    if (span.end <= cue.start) start = Math.max(start, span.end);
    if (span.start < cue.end || span.start >= end) continue;
    end = span.start;
    isCut = true;
  }
  const breaks = [...text.slice(start, cue.start).matchAll(/[,;:()]\s*|\s-\s|\b(?:and|but)\s/g)].at(-1);
  if (breaks) start += breaks.index + breaks[0].length;
  // "Double the wire and throw in 4 QO120": what leads on to the next line is none of it.
  const next = isCut ? text.slice(cue.end, end).search(/[,;:()\n]|\s-\s|\s(?:and|but|plus)\b/) : -1;
  return { start, end: next < 0 ? end : cue.end + next };
}

/** Without the marks and small words at either end. */
function trimmed(raw: string, { start, end }: Span): Span {
  const words = raw.slice(start, end);
  const lead = /^(?:[\s,;:()*•-]|(?:and|but|also|oh|plus|so)\s)*/i.exec(words)![0].length;
  const tail = (words.includes("(") ? /[\s,;:(-]*$/ : /[\s,;:()-]*$/).exec(words)![0].length;
  return { start: start + lead, end: Math.max(start + lead, end - tail) };
}

/** The one account a few words can mean: "dorsey" is Dorsey Mechanical. */
function accountCalled(who: string, customers: Customer[]): Customer | null {
  const key = companyKey(who);
  if (key.length < 3) return null;
  const found = customers.filter(({ name }) => ` ${companyKey(name)} `.startsWith(` ${key} `) || companyKey(name) === key);
  return found.length === 1 ? found[0] : null;
}

const BRANCH = new Map(BRANCHES.map(({ id, city }) => [id, city.toLowerCase()]));

/** "I can pick it up in Dubuque": one of our branches, and not the one that serves them. */
function otherBranch(said: string, customer: Customer | null): RegExpExecArray | null {
  const others = [...BRANCH].flatMap(([id, city]) => (id === (customer?.branch ?? "RFD") ? [] : [city]));
  return new RegExp(String.raw`\b(?:pick(?:ing|ed)?|grab|will ?call|swing|stop|counter|come|get)\b[^.;!?]{0,40}\b(?:${others.join("|")})\b`).exec(said);
}

/** What else the message says, in the order it was written. */
export function remarksIn({ raw, text, rows, lines, fields, open, ofLines, hanging, delivers, papers, places, leftOver, money, strays, customers, customer }: Around): Remark[] {
  const remarks: Remark[] = [];
  const add = (topic: RemarkTopic, span: Span, more: Partial<Remark> = {}) => {
    const { start, end } = trimmed(raw, span);
    // A "mop" and a "fan" are goods all the same.
    if (end - start < (topic === "goods" ? 2 : 4) || remarks.some((other) => overlaps(other, { start, end }))) return;
    remarks.push({ start, end: Math.min(end, start + LONGEST), topic, ...more });
  };
  const sources = lines.map((line) => ({ line, ...line.source })).sort((a, b) => a.start - b.start);
  let passed = 0;
  /** Sentences that say something the order knows already. */
  const known: Span[] = [];
  for (const sentence of sentencesOf(text, rows)) {
    while (sources[passed] && sources[passed].end <= sentence.start) passed++;
    const here: Around["lines"] = [];
    for (let i = passed; sources[i] && sources[i].start < sentence.end; i++) if (sources[i].end > sentence.start) here.push(sources[i].line);
    const read = [...here.map(({ source }) => source), ...fields];
    const isRead = (span: Span) => read.some((other) => other.start <= span.start && other.end >= span.end);
    const said = text.slice(sentence.start, sentence.end).replace(/\s/g, " ");
    const at = (found: RegExpExecArray): Span => ({ start: sentence.start + found.index, end: sentence.start + found.index + found[0].length });
    const around = (cue: Span) => (here.length > 0 || sentence.end - sentence.start > LONGEST ? clauseAt(text, sentence, cue, here.flatMap(({ source }) => (source.start < sentence.start ? [] : [source]))) : sentence);

    const turn = open.find((span) => overlaps(span, sentence));
    if (turn) {
      add("change", around({ start: Math.max(turn.start, sentence.start), end: Math.min(turn.end, sentence.end) }));
      continue;
    }
    const day = delivers.find((span) => overlaps(span, sentence));
    if (day) {
      add("delivery", around(day));
      continue;
    }
    const paper = papers.find((span) => overlaps(span, sentence));
    if (paper) {
      add("papers", around(paper));
      continue;
    }
    let topic: RemarkTopic | null = null;
    for (const [about, pattern] of TOPICS) {
      const found = pattern.exec(said);
      if (!found || isRead(at(found)) || (about === "price" && here.some(({ requestedPrice }) => requestedPrice))) continue;
      topic = about;
      const account = about === "bill-to" ? accountCalled(found[1], customers) : null;
      // "Charge it to Dorsey", from Dorsey, goes without saying.
      if ((account && account.id === customer?.id) || (about === "tax" && customer?.taxExempt)) known.push(sentence);
      else add(about, around(at(found)), account ? { customerId: account.id } : {});
      break;
    }
    if (topic) continue;
    // "4 QO120, use 1420 Harlem Rd": an address in a sentence says something. Behind a name it is a letterhead.
    const place = places.find((span) => overlaps(span, sentence) && LEADS_THERE.test(text.slice(sentence.start, span.start)));
    if (place && !fields.some((field) => overlaps(field, place))) {
      const { start, end } = around(place);
      // The dot of "40 Main St." may end the sentence as well.
      const isLast = raw[place.end - 1] === "." && /^\s+[A-Z]/.test(raw.slice(place.end, place.end + 4));
      add("delivery", { start, end: isLast ? place.end : end });
      continue;
    }
    // The second price in the row of a line is what the row comes to.
    const mentioned = money.find((span) => overlaps(span, sentence)) ?? (here.length === 0 ? strays.find((span) => overlaps(span, sentence)) : undefined);
    if (mentioned) {
      add("price", around(mentioned));
      continue;
    }
    const branch = otherBranch(said, customer);
    const change = CHANGES.exec(said);
    const dropped = DROPS_OFF.exec(said);
    const leaves = LEAVES_OFF.exec(said) ?? HOLDS_BACK.exec(said);
    if (branch) add("delivery", around(at(branch)));
    else if (change && !isRead(at(change))) add("change", around(at(change)));
    // "Drop the 120s off at the shop" says where. By its words it could as well take them off, so a person reads it.
    else if (dropped) add("delivery", around(at(dropped)));
    else if (leaves && !insists(said) && !lines.some(({ leftOff }) => leftOff && overlaps(leftOff, sentence))) add("change", around(at(leaves)));
    // "Are these UL listed?" goes on about the line above it.
    else if (here.every(({ source }) => source.start < sentence.start) && (TELL_ME.test(said) || (QUESTION.test(said) && (ANSWERABLE.test(said) || !POLITE.test(said))) || ANSWERABLE.test(ASKS_LATER.exec(said)?.[1] ?? ""))) add("question", sentence);
    else {
      const hangs = hanging.find((span) => overlaps(span, sentence));
      if (hangs) add("change", around(hangs));
    }
  }
  for (const span of ofLines) add("change", span);
  for (const span of leftOver) if (!known.some((other) => overlaps(other, span))) add("goods", span);
  remarks.sort((a, b) => a.start - b.start);
  // "Yesterday I ordered 5 QO230. Make it 10 please." is one thing they say.
  return remarks.flatMap((remark, i): Remark[] => {
    const [before, next] = [remarks[i - 1], remarks[i + 1]];
    const isOne = (one: Remark, other: Remark | undefined) => one.topic === "goods" && other?.topic === "change" && other.end - one.start < LONGEST && /^[ .]*$/.test(raw.slice(one.end, other.start));
    if (isOne(remark, next)) return [];
    return before && isOne(before, remark) ? [{ ...remark, start: before.start }] : [remark];
  });
}
