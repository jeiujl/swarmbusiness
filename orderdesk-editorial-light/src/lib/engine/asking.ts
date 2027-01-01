import { GROUPS } from "@/lib/engine/amounts";
import type { Piece } from "@/lib/engine/pieces";
import { isSize } from "@/lib/engine/numbers";
import type { Group } from "@/lib/engine/segments";
import type { Token } from "@/lib/engine/tokens";
import { isPartNumber } from "@/lib/engine/traits";

/**
 * Tells words that ask for goods from words that only mention them. "2 cases of
 * 20x20x1" is a line, and "2 cases of the 20x20x1 were crushed" is not.
 */

const oneOf = (...phrases: string[]) => phrases.join("|");

/** "Don't forget the QO230", "please do not skip it": they want it all the more. */
const INSISTS = String.raw`(?:don'?t|do not|can'?t|cannot|never|not) (?:let (?:me|us) |you |ever |please |go and |you guys ){0,2}(?:forget|skip|miss|drop|cancel|scratch|remove|leave (?:off|out))|no (?:se )?(?:te |le |me )?(?:olvid\w{1,4}|quit\w{1,3}|cancel\w{1,3})`;
const DOES_INSIST = new RegExp(String.raw`\b(?:${INSISTS})\b`, "i");
export const insists = (text: string): boolean => DOES_INSIST.test(text);

/** "Not needed until Monday" is still needed. */
const LATER = "(?!(?: (?:it|them|these|those|this|any))? (?:until|till?|before|by|today|tomorrow|tonight|right|immediately|asap)\\b)";
/** "Bring them to the back door" sends nothing back. */
const PLACE = "(?! (?:door|dock|gate|lot|entrance|side|of|room|office|alley|porch|yard|bay|building|bldg|shop)\\b)";
/** Goods that are here already, came wrong, or nobody wants. */
const TALKING = oneOf(
  `(?:doesn't|does not|didn't|did not|never) (?:need|want|order|add)(?:ed)?(?: to (?:order|buy|send|get))?${LATER}`, `(?:don't|dont|do not|won't|will not|not) (?:order|add)(?:ed)?${LATER}`,
  "received", "got (?:the|your|my|our|his|here)", "arrived", "showed up", "never (?:came|showed|arrived|got)",
  "(?:you|they|he|she|you guys|driver) (?:sent|shipped|delivered|brought|left|dropped|charged|shorted|billed)",
  // "The number he gave me is TH6220U2000" only says where they have it from.
  "(?<!(?:number|model|part|#) )(?:you|they|you guys|driver) gave", "(?:sent|shipped|charged|billed) (?:me|us)",
  "(?<=\\b(?:is|are|am|he's|she's|we're|i'm|they're) )(?:dropping off|bringing (?:back|in))",
  "wrong", "return(?:s|ing|ed)?(?! air| grill| duct| bend| vent| unit| side| line| plenum| fan| box| trunk| filter)", `(?:send|sending|take|taking|bring|bringing) (?:[a-z0-9]{1,12} ){0,3}back${PLACE}`, "rma",
  "credit(?:s|ed|ing)?(?! card)", "refund(?:ed)?", "invoiced?", "statement", "already (?:have|has|got|ordered|installed|bought)",
  "ha(?:ve|s) plenty", "still (?:ha(?:ve|s)|waiting)", `(?:we|i) (?:have|had|got) \\d{1,4}(?! (?:${[...GROUPS].join("|")})\\b)`, "on hand", "on the truck", "on file", `not needed${LATER}`,
  "(?:ordered|bought|used|installed|purchased|picked up) (?:last|yesterday|on|in|\\d|the|some|from|these|those)",
  "crushed", "damaged", "dented", "broken", "broke", "missing", "defective",
  "short(?:ed)? (?:on|me|us|by)", "(?:is|are|was|were) (?:short|gone|here)", "work(?:s|ed) (?:great|fine|good|well)",
  // "Do these fit a Homeline panel?" has a panel in it that they own.
  "(?:do|does|will|would|can) (?:it|this|these|those|they|that) (?:fit|work|go|mount|match|replace|hold|handle)", "(?:is|are) (?:this|that) one",
  "(?:called|phoned|faxed|texted|e-?mailed) in",
  "(?:spec|cut|data|safety) ?sheets?", "submittals?", "manuals?", "literature", "warranty", "tracking", "copy of", "ya no",
  "quantities are", "counts? (?:below|above)?(?: ?are)", "(?:listed|shown) (?:in|on)",
);
/** What they have in place gave up. That is why people order, and hardly ever a complaint. */
const GAVE_UP = oneOf("tripp(?:ed|ing|s)", "blew", "burn(?:t|ed)", "fried", "failed", "cooked", "(?:is|are|was|were|went) (?:bad|shot|dead|down|out|toast|junk|leaking)");
/** Says that they do not want something, which is for the ones who take lines off, or when they need it. */
const REFUSING = "(?:don't|dont|do not|won't|wont|will not|not|no longer) (?:really |even |actually )?(?:need|want)(?:ed)?(?: to (?:order|buy|send|get))?";
const ASKING = oneOf(
  INSISTS,
  "need(?:s|ed|ing)?(?! \\d{1,3} (?:days?|weeks?|hours?|hrs?|minutes?|mins?|months?)\\b)", "want(?:s|ed)?", "(?:would|'d)(?: also| really)? like", "(?:send|get|give|grab|ship|hook|set|bring|deliver|order) (?:me|us|over|out)",
  "(?:also|plus)(?= (?:an? |one |another |\\d))", "(?:send|get|grab|ship|bring|order|take) (?:one|two|another)",
  "(?:send|get|grab|ship|bring|deliver|order|buy|take|quote|price|include)(?= (?:\\d|an? |the |some |more |another |one |two |three |four |five |six |ten |couple ))",
  "(?<!(?:your|the|an?|this|that|my|our|last|old|unit|list|target|same) )(?:quotes?|quoted|prices?|priced)", "pricing", "ordering",
  "looking (?:for|to (?:get|buy|order))", "(?:can|could) (?:you|i|we)", "do you(?: guys)?(?: still)? (?:have|stock|carry|got|sell|keep)",
  "(?:you|ya|y'all)(?: guys)? (?:have|got|carry|stock|sell)(?= (?:an? |any |some |the |\\d))", "(?:have|got) any", "add", "pick(?:ing)? up",
  "if (?:you|ya|u|y'all)(?: guys)?(?: (?:can|could|do|happen|have|got|carry|stock|sell|still))", "if (?:it's |its )?(?:available|possible|in stock)",
  "requir\\w{1,5}", "request(?:ing)?", "replac\\w{1,5}", "please", "pls", "plz", "(?:we'll|i'll|we will|i will) (?:need|take)", "run (?:me|us)", "how much",
  "what(?:'s|s| is| are) (?:(?:the|your|ur) (?:best |current |going )?(?:prices?|pricing|cost|rate)|an?)", "due", "necesit\\w{1,4}", "ocup\\w{1,3}", "quiero", "queremos", "mand[ae](?:me|nos)?", "favor",
  "cotiz\\w{1,5}", "aparta\\w{0,4}", "me (?:puede|das|da|manda)n?",
);
const CUES = new RegExp(String.raw`\b(?:(${TALKING})|(${REFUSING})|(${GAVE_UP})|${ASKING})\b`, "g");
/** "Need 16", and not "need 3 days". */
const COUNT_AHEAD = /^ \d{1,4}(?![\d.%:/-]| ?(?:days?|weeks?|hours?|hrs?|minutes?|mins?|months?|am|pm)\b)/;

/** What broke down is no goods of the list: "pallet jack is broken so no liftgate". */
const SHOP_THINGS = String.raw`(?:and |but |so |since |because |as |cause )?(?:the |our |my |your |their )?(?:pallet ?jack|fork ?lift|lift ?gate|hoist|crane|loading dock|dock|elevator|phones?|fax|printer|e-?mail|internet|computer|truck|van|trailer|gate|door|office|shop|yard|boss|foreman|driver|a ?\/ ?c)\b`;
const OF_THE_SHOP = new RegExp(`[,.;-] ?${SHOP_THINGS}[^,.;]*$`);
const SPEAKS_OF_THE_SHOP = new RegExp(`^${SHOP_THINGS} (?:is|are|was|went|got|broke|died|has|had)\\b`);
export const speaksOfTheShop = (text: string): boolean => SPEAKS_OF_THE_SHOP.test(text);
const SOMETHING_ELSE = /^ (?!(?:it|them|these|those|this|that|one|some|all|in|on|at|from|here|left|and|but|so)\b)[a-z\d]/;
/** A row of its own says something new, unless it leans on the one above it: "came damaged", "that we got last week". */
const LEANS = /\n\W*(?:was|were|is|are|came|come|that|which|and|but|or|from|on|for|with|showed|arrived|got|had|has|have|all|both|wrong|damaged|broken)\b/;

/** What is in use, and not what they order: "ours", "the old one", "the last ones you sent". */
const IN_USE = String.raw`(?:the |our |my |his |her |their |your |these |those |both |all |two |an? )*(?:(?:old|older|existing|original|installed)\b(?! (?:order|invoice|po|quote|account)\b)|(?:last|first|other|current|present|previous|factory|spare|new)(?: \w+)? ones?\b|(?:ours|mine|theirs|his|hers|yours)\b)|(?:the|that|this|my|our|both) ones?\b`;
const OPENS_CLAUSE = String.raw`(?:^|[,;:(] ?|- ?|\b(?:because|cause|cuz|cos|bc|since|as|so|and|but|when|after|while|where) )`;
const OF_ITS_OWN = new RegExp(`${OPENS_CLAUSE}(?:${IN_USE})[^,;.]*$`);
/** Who or what is "down", "out" or "dead", right in front of those words. */
const WHO_IS = /(?:^|\W)(?:we|i|he|she|you|you guys|one|somebody|someone|customer|tenant|owner|store|kitchen|plant|shop|school|building|house|line|unit|units|machine|system|equipment|rooftop|rtu|ahu|power|heat|cooling|everything)(?:[- ]?#?\d{1,3}[a-z]?)?(?: (?:just|finally|also|all|completely|totally|keeps?|has|have|had|got))* $/;
const FOR = String.raw`\b(?:for|on|in|at|to|with|replac\w*|swap\w*|fix\w*|repair\w*)`;
/** "For the unit that is down", "to replace the burnt ones": the words are about what the goods are for. */
const FOR_WHAT_IS = new RegExp(String.raw`${FOR} [^,;.]*\b(?:that|which|who|where|whose)(?: (?:just|finally|all|keeps?|has|have|had|got))* $|${FOR}(?: (?:the|an?|our|my|this|that|his|her|their|some|old|those|these|any|another|one|two|both|all|customer'?s|tenant'?s))* $`);
/** Goods that go back go back, whatever they are for: "4 QO120 for return". */
const GOES_BACK = /^(?:return|credit|refund|rma|send|tak|bring)/;
/** Papers and terms are wanted along with the goods: "10 A48 with cut sheets", "4 QO120, invoice to the office". */
const ALONG = /^(?:invoice|statement|on file|(?:spec|cut|data|safety) ?sheet|submittal|manual|literature|warranty|tracking|copy of|(?:called|phoned|faxed|texted|e-?mailed) in|quantities|counts?|(?:do|does|will|would|can) |(?:is|are) (?:this|that) one|on hand|work|listed|shown)/;
const WITH = /(?:\b(?:with|w|and|plus|including|incl|need|send|also|if|have)\b|[(+/])[^,;.]*$/;
/** What may stand in front of "never came" and "came damaged" when that is said of the goods before the comma. */
const OF_THEM = /^\W*(?:(?:and|but|all|both|some|half|most|they|these|those|them|it|that|which|who|is|are|was|were|has|have|had|just|also|we|i|you|guys|never|came|arrived|got|showed|up|here|in|\d{1,3}|one|two|three|of) )*$/;
/** "They go back", "need a credit": said of goods, wherever in the sentence. */
const SENT_BACK = /\b(?:credit(?:ed|s)?(?! (?:card|app|terms|limit|hold|line|dep))|refund(?:ed)?|rma|(?:return|returning) (?:them|these|those|it|all|for)|(?:send|sending|take|taking|bring|bringing) (?:them|these|those|it|all|both) back)\b/;
/** "Missing from my list", "I ordered the wrong size before": why they ask. */
const OWN_FAULT = /\b(?:(?:missing|left off|forgot\w*)(?: \w+){0,2} (?:on|from|off|in) (?:\w+ ){0,3}(?:list|e-?mail|order|request)|(?:we|i) (?:ordered|bought|got|had) the wrong|returns? (?:ok|okay|if|policy|possible|allowed))\b/;

/** Where goods stand in some words, and what is known of them. */
interface Named {
  /** Position of the goods, or Infinity when the words name none. */
  item: number;
  /** They are plainly wanted: with a count, or behind a word that asks for them. */
  wanted: boolean;
  /** They stand in front of these words, before a comma. */
  before: boolean;
}

/** Whether "blew" and "you sent" in some words speak of the goods in front of them. If not, they say why somebody orders, or something else. */
function isOfGoods(text: string, cue: RegExpMatchArray, { item, wanted, before }: Named): boolean {
  const at = cue.index!;
  const between = text.slice(at < item ? 0 : item, at);
  const [said, delivered] = cue;
  if (OF_ITS_OWN.test(between)) return false;
  if (delivered === undefined && WHO_IS.test(between)) return false;
  if (!wanted || at < item && !before) return true;
  // "4 QO120 from invoice 22981" speaks of an earlier delivery.
  if (at >= item) return ALONG.test(said) ? !WITH.test(between) && !said.startsWith("warranty") : GOES_BACK.test(said) || !FOR_WHAT_IS.test(between);
  if (SENT_BACK.test(text)) return true;
  return delivered !== undefined && !ALONG.test(said) && OF_THEM.test(between) && !OWN_FAULT.test(text);
}

/**
 * What some words do with the goods they name: ask for them, only talk about
 * them, or neither. What stands in front of the goods counts first.
 */
export function moodOf(text: string, named: Named): boolean | null {
  const { item } = named;
  let mood: boolean | null = null;
  for (const cue of text.matchAll(CUES)) {
    const talks = cue[1] !== undefined || cue[3] !== undefined;
    const asks = !talks && cue[2] === undefined;
    if (cue.index >= item && mood !== null) {
      // "QO120, 4 on hand, need 16" says what they have first.
      if (!mood && asks && COUNT_AHEAD.test(text.slice(cue.index + cue[0].length, cue.index + cue[0].length + 14))) return true;
      if (mood) break;
      continue;
    }
    if (cue[2] !== undefined) continue;
    // "4 QO120", and on the next row "Never got these last time".
    const between = talks && cue.index > item ? text.slice(item, cue.index + cue[0].length) : "";
    if (between.includes("\n") && !LEANS.test(between)) continue;
    // "2 QO120, pallet jack is broken so no liftgate"
    if (OF_THE_SHOP.test(between)) continue;
    // "4 QO120 already have an account with you": they have something else.
    if (between !== "" && cue[0].startsWith("already") && SOMETHING_ELSE.test(text.slice(cue.index + cue[0].length))) continue;
    if (talks && !isOfGoods(text, cue, named)) continue;
    mood = asks;
  }
  return mood;
}

/** "The pump is down": said of that alone, and not of what they go on to order. */
export function onlyGaveUp(text: string): boolean {
  const cues = [...text.matchAll(CUES)].filter((cue) => cue[1] !== undefined || cue[3] !== undefined);
  return cues.length > 0 && cues.every((cue) => cue[3] !== undefined);
}

const HAVE = /^(?:already|received|got|never got|ha(?:ve|s) plenty|still ha(?:ve|s)|(?:we|i) (?:have|had|got))\b/;
/** "Already have the rough-in done", "got the invoice": what they have is named right there. */
export function hasItsOwn(text: string): boolean {
  const cue = [...text.matchAll(CUES)].findLast((one) => one[1] !== undefined || one[3] !== undefined);
  return cue !== undefined && HAVE.test(cue[0]) && SOMETHING_ELSE.test(text.slice(cue.index + cue[0].length).replace(/^ (?:the|an?|my|our|your|his|her) /, " "));
}

/** What a piece says of its own accord, before anything is borrowed for it. */
export interface Evidence {
  /** A part number, ours or one we have never seen. */
  number: boolean;
  /** The thing itself: "breaker", "romex". */
  noun: boolean;
  /** Something that tells one from another: a size, a color, a brand. */
  detail: boolean;
  /** One of those that was measured: "30 amp". */
  figure: boolean;
  /** Two of them say enough to ask for it: "a 40 amp two pole". */
  figures: number;
  /** Words from outside the trade and outside everyday talk. */
  strange: Token[];
}

/** A B52 is a belt as surely as an A48 is, though we carry only one of them. */
const isOwnNumber = ({ kind, value }: Token) => kind === "part" || (kind === "code" && ((value.length > 3 && /\d/.test(value)) || /^[a-d]x?\d{2}$/.test(value)));
const DETAILS = new Set(["fact", "brand", "feature", "code"]);

export function evidenceOf({ ask, answer }: Piece): Evidence {
  const own = ask.words.filter(({ lent, role }) => !lent && role !== "support");
  return {
    number: own.some(({ token }) => isOwnNumber(token)),
    noun: own.some(({ role }) => role === "noun") || answer.match?.comparison.called === true,
    detail: own.some(({ role, token }) => DETAILS.has(role) || (role === "number" && (Number.isNaN(token.n) || isSize(token.value)))),
    figure: own.some(({ role }) => role === "fact"),
    figures: new Set(own.flatMap(({ role, token }) => (role === "fact" ? token.means.slice(0, 1).map((meaning) => meaning.split("=")[0]) : []))).size,
    strange: own.flatMap(({ token }) => (token.kind === "unknown" && token.value.length > 2 ? [token] : [])),
  };
}

/** How surely a piece says how many, whether as a number or as "a few". */
export const countedBy = ({ reading }: Piece): number => (reading.qty === null && reading.vague === null ? 0 : reading.prior);

/** Sure enough of the item to take a line for one that gives no count. */
export const TELLING = 70;
/** Sure enough of it to need no word for the kind of thing. */
const CERTAIN = 90;
/** A number this likely to be a count makes a line of anything we know. */
const COUNTED = 60;
/** "A disconnect": less than a count, and more than a figure that happens to stand there. */
export const HINTED = 45;
/** And one this likely makes a line of something we have never heard of. */
const PLAINLY_COUNTED = 78;

/** Whether a piece really asks for goods, or only mentions them. */
export function asksFor(piece: Piece, { asked, names, tokens }: Group, prose: boolean): boolean {
  if (asked === false) return false;
  // "Need belts for the unit. A48 and B52.": a sentence of nothing but numbers is a list.
  if (prose && asked === null && tokens.every((token) => isOwnNumber(token) || token.kind === "sign")) return true;
  const { answer, ask } = piece;
  const { number, noun, detail, figure, figures, strange } = evidenceOf(piece);
  const said = countedBy(piece);
  const measured = figures > 1 && said >= HINTED;
  // "Can I get a price on QOB2150VH": we do not carry it, and they want one.
  const isForeign = ask.words.some(({ role, lent, token }) => role === "code" && !lent && isPartNumber(token));
  if (ask.parts.length > 0 || (isForeign && asked === true)) return !prose || said >= HINTED || asked === true;
  const known = answer.match !== null && answer.quality >= TELLING;
  // "a taco 007" has no word in it for what it is, and could be nothing else.
  const certain = known && answer.match!.confidence >= CERTAIN;
  if (said >= COUNTED) {
    if (noun || detail) return !prose || asked === true || known;
    return (number || strange.length > 0) && said >= PLAINLY_COUNTED && (!prose || asked === true);
  }
  // "a 30 amp disconnect", "do you have any 12/2 romex"
  if (prose) return asked === true && (noun || names || certain || measured) && (said >= HINTED || detail || known);
  // "30 amp disconnect" could be any of several, and still asks for one of them.
  const listed = answer.match !== null || (figure && answer.others.length > 0);
  // "Need 1/2 inch LB": asked for, and none of ours.
  if (asked === true && noun && detail) return true;
  return measured || ((noun || names || certain) && (known || (detail && strange.length === 0 && listed))) || (number && ask.words.length < 5);
}
