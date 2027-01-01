import { datesIn } from "@/lib/engine/dates";
import type { Section } from "@/lib/engine/layout";
import type { TextRow } from "@/lib/engine/rows";
import { plain } from "@/lib/engine/text";
import { isOurs } from "@/lib/ours";
import type { Customer, Ours } from "@/lib/types";

/**
 * Who wrote which message of a thread, and what the newest one makes of the list
 * below it: whether they want it now, are done with it, or do not say.
 */

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");

/** Words that lead to an older message. */
export const POINTS_BACK =
  /\b(?:(?:see|per|as|from|like|list|request|order|quote|email|items?|the following|same(?: as| thing)?) (?:is |are |was )?(?:below|attached below|underneath)|below\b|same (?:as|order|thing|list|stuff|items?)\b|go ahead|proceed|let's do it|approved|looks good|(?:any|an) (?:update|word|news|luck)|still (?:need|waiting|looking)|did you (?:get|see)|following up|follow(?:ing)?[- ]?up|checking (?:in|on|back)|bump(?:ing)?|resend(?:ing)?|re-?quote|forward(?:ing|ed)?|see (?:the )?(?:thread|chain|attached)|lo de abajo|lo mismo)\b/;

/** What a man writes who wants our answer, and what he could mean by it below. */
const GOODS = String.raw`(?:(?:all |all of |both |both of |any |any of |the rest of |some of )?(?:these|this|those|them|'?em|it|that|everything)|(?:the |my |our |this |that )?(?:order|list|items?|parts?|rest|materials?|stuff|following|lot|whole thing))`;
const ASKS_FOR = new RegExp(String.raw`\b(?:${words(String.raw`
  go ahead
  go for it
  proceed
  approved
  let'?s (?:do|go with|roll with|order|get) (?:it|this|these|them|that|those)
  looks good
  (?:re-?)?order (?:me |us )?(?:up )?${GOODS}
  (?:re-?)?(?:quote|price)(?: me| us)?(?: out| up)? ${GOODS}
  (?:quote|price|pricing|prices|total|number|quotation)s? (?:on|for) ${GOODS}
  (?:ship|send|deliver|get|bring|pull|stage|enter|process|fill|book|expedite|rush|put|set|do)(?: me| us)? ${GOODS}
  run ${GOODS}(?! by)
  (?:do|did|would) (?:you|u|ya|y'?all)(?: guys)?(?: still)? (?:have|got|carry|stock)
  (?:can|could|may) (?:i|we) (?:get|have|pick up|order|buy)
  (?:need|want|require|take|buy|use|looking for)(?:ing|s)? ${GOODS}
  (?:need|want|looking for|get|have|send)(?: me| us)?(?: an?| the| your| some)? (?:quote|price|prices|pricing|numbers?|quotation|bid)s?
  still (?:need|want|waiting|looking)
  (?:need|want)(?:ed)? (?:by|before|for|on|today|tomorrow|asap|now|right away)
  how much
  what'?(?:s|re| is| are)? (?:the |your )?(?:prices?|pricing|cost|total|availability|lead times?)
  price and availability
  lead times?
  (?:in|on the) (?:stock|shelf)
  availability
  (?:is|are) ${GOODS} available
  please (?:quote|order|ship|advise|confirm|price|process|help|respond|reply)
  (?:will|gonna|going to|can) (?:pick|swing|stop|be by|grab)
  asap
  urgent
  (?:p\.?o\.?|purchase order)(?: number| no\.?| ?#)?(?: is| to follow| will| coming| attached| ?[:#]| [a-z]{0,3}-?\d)
  necesit[oa](?:mos)?
  ocup[oa](?:mos)?
  cotiz[a-z]{1,8}
  cuanto
  precios?
  adelante
  mand[ae](?:n|me|nos|lo|los|melos|noslos)?
`)})(?![a-z])`, "g");
/** "Yes please", and not "Yes we got it". */
const SAYS_YES = /^\W{0,3}(?:yes|yep|yeah|yup|sure|correct|absolutely|si)\b(?![, ]{1,2}(?:(?:we|i|they|it) |all (?:set|good|done|taken|covered|here)\b))/;

/** They have it from somebody else, or want it no longer. */
const IS_OVER = new RegExp(String.raw`\b(?:${words(String.raw`
  (?:went|going|gone|go|gonna go) with (?:someone|somebody|some one|another|a different|a diff|the other|other|your competitor|graybar|rexel|grainger|menards|lowe'?s|(?:the )?home depot|ferguson)
  (?:bought|buying|buy|ordered|ordering|found|finding|got|get|getting|picked up|purchased|sourced|sourcing)\b[^.!?\n]{0,40}\b(?:elsewhere|somewhere else|some place else|someplace else|someone else|somebody else|another (?:supplier|place|store|branch|house|vendor)|(?:the |our |your )?other (?:supplier|place|store|branch|house|vendor|guys?)|online|(?:at|from) (?:graybar|rexel|grainger|menards|lowe'?s|(?:the )?home depot|ferguson|amazon))
  (?:gave|giving|awarded|give) (?:it|this|these|the (?:job|order|work)) to
  (?:we'?ll |i'?ll |gonna |going to |have to )?pass on (?:this|these|it|that)
  no longer (?:need|want|necessary)
  (?:please |pls )?(?:ignore|disregard)
  (?:all|we'?re|we are|i'?m|i am) (?:all )?(?:set|good|covered|taken care of|squared away)
  all good
  (?:is|was|are|were|been|already) (?:already )?(?:taken care of|handled|covered)
  (?:lost|didn'?t get|did not get) (?:the|that|this) (?:job|bid|work|one)
  job (?:fell through|got (?:cancell?ed|pulled|killed)|is dead|went away)
  (?:not (?:needed|interested|this time)|(?:no thanks|no thank you|nope)(?! (?:on|to|for) ))
  ya (?:los|las|lo|la) (?:compr|consegu|encontr|ten)[a-z]{1,8}
  ya no (?:los|las|lo|la)? ?(?:necesit|ocup|quier)[a-z]{1,8}
  (?:en|por) otro (?:lado|lugar)
`)})(?![a-z])`);
/** The goods are there. They may still want the ones that are not. */
const HAS_COME = new RegExp(String.raw`\b(?:${words(String.raw`
  (?:got|received|recieved|picked up|signed for|we have|i have|already have) (?:the |my |our |all |all the |all of the |all of |your )?(?:parts|order|materials?|stuff|delivery|shipment|everything|goods|boxes|package|these|them|'?em|those|it all)(?! (?:quoted|priced|ready))
  picked (?:them|these|it|this|everything|the order) up
  (?:parts|order|materials?|stuff|delivery|shipment|everything|goods|boxes|they|it|these|those|this|all of it) (?:all |just |finally )?(?:showed up|came in|came|arrived|got here|made it|(?:is|are|was|were) (?:here|delivered|received|dropped off))
  (?:already )?(?:ordered|bought|purchased|placed|have) (?:these|this|them|it|those)(?: already)?
  (?:llegaron|llego|recibimos|recibi)
`)})(?![a-z])`);

/** Papers, a delivery on its way, something wrong with the last one: they ask, and not for goods. */
const PAPERS = String.raw`(?:tracking(?: ?(?:numbers?|info|#|no\.?))?|invoices?|receipts?|statements?|credits?(?: memos?)?(?! card)|refunds?|returns?|rma(?: number)?|warranty(?: claim)?|packing (?:slips?|lists?)|proof of (?:delivery|purchase)|pod|bol|bill of lading|cut ?sheets?|(?:spec|data|safety data) ?sheets?|submittals?|m?sds|w-?9|certificates?|lien waivers?)`;
const A_PAPER = new RegExp(String.raw`\b(?:the |an? |my |our |your |some |that |this )?(?:[a-z]{1,10} )?${PAPERS}(?: (?:for|on|of|to|from|with) ${GOODS}(?: (?:one|order))?)?(?![a-z])`, "g");
const ON_ITS_WAY = new RegExp(String.raw`\b(?:${words(String.raw`
  where(?:'?s| is| are) (?:the |my |our )?(?:order|parts|stuff|truck|driver|delivery|shipment|these|this|it|they)
  (?:has|have|did|is|are|was|were) (?:this|these|it|they|those|(?:the|my|our) (?:order|parts|stuff)) (?:been |already |even )?(?:shipp?(?:ed)?|sent|left|leave|go out|out|deliver(?:ed)?|on (?:the|a) truck|on (?:its|the|their) way)
  did (?:you|u|ya|y'?all)(?: guys)? (?:already )?(?:ship|send|deliver|bill|charge)
  when (?:will|did|does|do|are|is) (?:this|these|it|they|those|(?:the|my|our) (?:order|parts|stuff|truck|driver))\b[^.!?\n]{0,12} (?:ship|shipping|arrive|arriving|here|delivered|coming|come|get here)
  (?:was|were|came|arrived|showed up|is|are) (?:in )?(?:damaged|broken|wrong|bent|crushed|cracked|missing|short)
  (?:sent|shipped|got|gave) (?:me |us )?(?:the )?wrong
  shorted
`)})(?![a-z])`);
/** "We need to send these back." */
const GOES_BACK = new RegExp(String.raw`\b(?:send|bring|ship|take|get)(?:ing)? ${GOODS} back(?![a-z])`, "g");

const THANKS =
  /^\W{0,3}(?:(?:ok(?:ay)?|perfect|great|awesome|cool|nice|excellent|got it|received|will do|sounds good|10-4|copy that|you're the best|you rock|many thanks|thanks|thank you|thank u|thx|ty|tks|(?:much )?appreciated|appreciate (?:it|you|the help)|muchas gracias|gracias)\b[\s,.!]{0,4}){1,4}(?:[a-z]{2,12}[\s,.!]{0,4})?(?:(?:again|so much|very much|much|a (?:lot|bunch|million|ton)|guys|all|everyone|man|bud|buddy|sir|boss|talk soon|(?:for|and) [a-z' ]{2,50})[\s,.!]{0,4}){0,3}$/;
export const isThanks = (said: string): boolean => THANKS.test(said);
/** They take what we offered, so our own list is the order. */
const TAKES_IT = new RegExp(String.raw`\b(?:${words(String.raw`
  go ahead
  go for it
  proceed
  approved
  let'?s (?:do|go with|roll with|order|get) (?:it|this|these|them|that|those)
  (?:place|enter|process|book) (?:the|this|my|our|that) (?:order|quote)
  (?:ship|send|book|order|enter|process|stage|pull|deliver) (?:it|them|these|this|everything|the order)(?! (?:again|to my|to me|as an?|over|back|in an?)\b)
  (?:we'?ll|i'?ll|we will|i will|will|can we|can i) (?:take|get|have|do) (?:it|them|these|this|everything|all)
  (?:need|want) (?:it|them|these|this|everything)
  (?:ship|send|order|enter|process|deliver|bring)(?: (?:me|us))? (?:the )?(?:rest|others|remainder)
  (?:the )?(?:rest|others|remainder|everything else)(?: of (?:it|them))? (?:is|are|looks?) (?:fine|good|ok|okay|great|a go|approved|all right|alright)
  works for (?:us|me)
  get (?:it|this|these|them|that|everything) (?:rolling|going|moving|started|in the works|on (?:the|a) truck|out(?: the door)?)
  (?:please |pls |go ahead and )(?:process|ship|order|proceed|send|enter|book|release|pull)(?= ?(?:$|[.,!;]| asap| today| tomorrow| now))
  (?:p\.?o\.?|purchase order)(?: number| no\.?| ?#)?(?: is| to follow| attached| ?[:#]| [a-z]{0,3}-?\d)
  adelante
  mand[ae](?:n|me|nos|lo|los|melos|noslos)?
`)})(?![a-z])`, "g");
/** "Looks good, let me run it by the boss" is no yes yet. */
const LIKES_IT = /\b(?:looks (?:good|great|fine|perfect)|sounds (?:good|great|perfect)|(?:that|this|it)(?:'?s| is) (?:perfect|great|good|fine)|that works|esta bien)\b/g;
const PUTS_OFF = /\b(?:let me|(?:i'?ll|we'?ll|i will|we will|will) (?:let you know|get back|check|think|call|see|talk)|get back to you|run (?:it|this) by|check with|waiting (?:on|for|to)|once|pending|think about it|not yet|hold off)\b/;

/** "Don't order these yet", "not sure if we still need them". */
const SAYS_NO = /\b(?:do not|don'?t|not|never|no need to|didn'?t|won'?t|can'?t|cannot|before (?:you|we|i)|until|unless|if|no)\b[^,.;]{0,16}$/;
const says = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].some(({ index }) => !SAYS_NO.test(text.slice(Math.max(0, index - 32), index)));

const sentencesIn = (said: string) => said.split(/(?<=[a-z\d)][.!?]{1,3}) |[;\n]/).map((one) => one.trim()).filter((one) => /[a-z]/.test(one));
const DID_YOU = /\bdid (?:you|u|ya|y'?all)(?: guys)? (?:already )?(?:ship|send|deliver|bill|charge)\b/g;
const masked = (text: string) => text.replace(GOES_BACK, " return ").replace(DID_YOU, " did you ").replace(A_PAPER, " paper ");

/** What the newest message wants done with the list below it. */
export type Wish = "wanted" | "done" | "unclear";

const HELLO = /^\W{0,3}(?:(?:hi|hey|hello|yo|good (?:morning|afternoon|evening)|morning|afternoon|fyi|fwd?|fw|rv|hola|buenos dias|buenas tardes|team|all|guys|sir|counter|sales|[a-z]{2,14}(?=[,:.!-]|$))[\s,.:!-]{0,4}){1,4}$/;

/**
 * What they say about an older list in a message that has none of its own.
 * `signed` is what stands under it, because "Thanks!" and not a word more is no
 * signature, and "Thanks, Jim" is one.
 */
export function wishIn(said: string, signed: string, ours: Ours | undefined): Wish {
  if (!/[a-z]/.test(said)) return onlyThanks(signed, ours);
  let [isDone, isOpen, points, asksElse, thanks] = [false, false, false, false, false];
  for (const sentence of sentencesIn(said)) {
    const plainly = masked(sentence);
    const over = IS_OVER.test(sentence);
    if (!over && (SAYS_YES.test(sentence) || says(plainly, ASKS_FOR))) return "wanted";
    if (over || HAS_COME.test(sentence)) isDone = true;
    else if (says(sentence, new RegExp(POINTS_BACK, "g"))) points = true;
    else if (plainly !== sentence || ON_ITS_WAY.test(sentence)) asksElse = true;
    else if (THANKS.test(sentence)) thanks = true;
    else if (!HELLO.test(sentence)) isOpen = true;
  }
  if (isDone) return "done";
  // "Mike's reply is in caps:" hands on what stands below it.
  if (points || /:\s*$/.test(said)) return "wanted";
  if (asksElse) return "done";
  if (isOpen) return "unclear";
  return thanks ? "done" : "wanted";
}

/** "Thanks!" alone closes the matter. "Thanks," with a name below only signs a message that says nothing. */
function onlyThanks(signed: string, ours: Ours | undefined): Wish {
  const [first = "", second = ""] = signed.split("\n");
  const thanked = /^\W{0,3}(?:(?:ok|okay|perfect|great|awesome),? )?(?:many thanks|thanks|thank you|thx|ty|tks|gracias|muchas gracias)\b(.{0,60})$/i.exec(first.trim());
  if (!thanked) return "wanted";
  const rest = thanked[1].replace(/[\s,.!-]{1,20}/g, " ").trim();
  const isUs = ours?.people.some((name) => plain(name).split(" ")[0] === plain(rest)) ?? false;
  // "Thanks, Jim" signs, and "Thanks, Renee" speaks to one of us.
  if (!isUs && /^[A-Z][A-Za-z.'-]{1,20}(?: [A-Z][A-Za-z.'-]{0,20}){0,2}$/.test(rest)) return "wanted";
  if (second.trim() === "") return "done";
  return /!\s*$/.test(first) ? "unclear" : "wanted";
}

/** Whether they take the quote we sent. */
export function takesOurs(said: string): boolean {
  if (IS_OVER.test(said)) return false;
  return sentencesIn(said).some((sentence) => {
    const plainly = masked(sentence);
    return SAYS_YES.test(sentence) || says(plainly, TAKES_IT) || (says(plainly, LIKES_IT) && !PUTS_OFF.test(said));
  });
}

/** "Yes please", "we'll take it", "go ahead": they take what stands below, by itself. */
const TAKES_ALL = new RegExp(String.raw`\b(?:${words(String.raw`
  (?:go ahead|go for it|proceed|approved|do it|send it|ship it|book it|order it|works for (?:us|me)|that works|looks (?:good|great|fine)|sounds (?:good|great)|good to go)
  let'?s (?:do|go with|roll with|order|get) (?:it|this|these|them|that|those)
  (?:ship|send|book|order|enter|process|stage|pull|deliver|place|run) (?:it|them|these|this|everything|all of it|the (?:order|quote|whole thing|lot))(?! (?:again|to my|to me|as an?|over|back|in an?)\b)
  (?:we'?ll|i'?ll|we will|i will|will) (?:take|do|go with) (?:it|them|these|this|that|those|everything|all)
  (?:p\.?o\.?|purchase order)(?: number| no\.?| ?#| ?:)? ?[a-z\d-]{2,14},? (?:for|covers|on|is for) (?:it|them|these|this|everything|all|the (?:whole|lot|order|quote|rest))
  (?:yes|yep|yeah|yup|ok|okay|sure)(?:,? (?:please|pls|go|sir|thanks|thank you|to (?:all|everything)))?(?= ?[.,!;-]|$| and\b)
`)})(?![a-z])`, "g");
/** "Also 2 cans", "throw in 2 cans", "2 cans as well": on top of what they have. */
const ON_TOP = /\b(?:add(?:ing)?|also|plus|throw(?: me)? in|toss in|tack on|include|as well|too|on top|in addition|along with|with (?:that|it|those|them|this)|another|(?:one|two|a couple) more|and (?:need|send|get|give me))\b/;
/** "Add 2 cans to this", "tack these onto the order". */
const TO_THIS = /\b(?:add|tack|throw|put|toss|include|need|want)\b[^.!?;\n]{0,80}?\b(?:to|on(?:to)?|in(?:to)?|with) (?:it|this|that|these|those|(?:the|my|our|this|that|your) (?:order|quote|quotation|list|one|ticket|po|same order|rest))(?![a-z])(?! (?:one|address|number)\b)/;

/** Whether they want the list below with something on top of it: "Yes please, and add 2 cans". */
export function addsTo(said: string): boolean {
  if (IS_OVER.test(said) || PUTS_OFF.test(said)) return false;
  if (TO_THIS.test(said)) return true;
  return ON_TOP.test(said) && sentencesIn(said).some((sentence) => says(masked(sentence), TAKES_ALL));
}

/** How somebody writes who answers a request: "Here is your quote", "Thank you for your order". */
const OUR_VOICE = new RegExp(String.raw`\b(?:${words(String.raw`
  (?:here(?:'s| is| are)|attached (?:is|are)|please find(?: attached)?|see attached|below is|below are) (?:the |your |our )(?:quote|quotation|pricing|prices|estimate|numbers|proposal)
  (?:thanks|thank you) for (?:your|the|sending your) (?:order|inquiry|enquiry|business|request|interest|rfq|email|opportunity)
  your (?:quote|quotation|estimate) (?:is|#|number|no\.?|below|attached|follows)
  your order (?:is|has|will|was|#|number|confirmation|confirmed)
  (?:quote|prices?|pricing) (?:is |are )?(?:valid|good|firm) (?:for|through|thru|until) 
  we (?:can|could) (?:do|offer|get you|ship|have) (?:these|those|them|it|this|the following)
  let (?:me|us) know if you(?:'d| would) like (?:me |us )?to (?:enter|place|process|order|ship)
`)})`);

/** The messages of a thread that we wrote ourselves. */
export function ownMessages(sections: Section[], ours: Ours | undefined, customers: Customer[]): Set<Section> {
  const own = new Set(sections.filter(({ from }) => isOurs(from, ours)));
  const domainOf = (section: Section | undefined) => section?.from?.email?.split("@")[1] ?? null;
  const theirs = new Set(customers.flatMap(({ domains, contacts }) => [...domains, ...contacts.map(({ email }) => email.split("@")[1])].map((domain) => domain?.toLowerCase())));
  const [top, ...older] = sections;
  for (const section of older) {
    const domain = domainOf(section);
    // Somebody at the customer's may price a list for his own people.
    if (own.has(section) || (domain !== null && (theirs.has(domain) || domain === domainOf(top)))) continue;
    if (OUR_VOICE.test(section.body.map(({ text }) => text).join(" "))) own.add(section);
  }
  return own;
}

const monthDay = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" });

/** The question for a list they may be done with. */
export function doTheyWant({ sent }: Section): string {
  const [date] = sent ? datesIn(plain(sent), new Date(2000, 0, 1)).filter(({ exact }) => exact) : [];
  return `This list is from ${date ? `their message of ${monthDay.format(date.day)}` : "an older message"}. Do they want it now?`;
}

/** What some rows say. A short row ends its sentence, and a long one was wrapped. */
export const spoken = (rows: TextRow[]) => rows.map(({ text }) => text + (text.length > 45 ? " " : "\n")).join("").trim();
