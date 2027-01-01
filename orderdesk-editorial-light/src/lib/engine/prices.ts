import type { Token } from "@/lib/engine/tokens";
import { NEW_BLOCK, NEW_ROW, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { unitOf, type Unit } from "@/lib/engine/units";

/** Finds the price a line names: "@ 4.10", "4.10 ea", "need to be at 95/roll", "paid 11 last time". */

export interface Price {
  value: number;
  /** What it is for: a foot, a roll, a thousand. Null when they did not say. */
  per: Unit | null;
  /** Atoms it was read from. */
  used: [from: number, to: number];
  /** Set when nobody asks us for it: what others want or it cost before, or what all of it may come to. */
  mention?: "theirs" | "total";
  /** Somebody else's, and they want it from us: "Menards has them for 6.99. Can you beat that?" */
  isWanted?: true;
}

/** What stands in front of a price. Longer ways of saying it come first. */
const CUES = [
  "need to be at", "needs to be at", "need to be around", "have to be at", "has to be at", "gotta be at", "need to hit", "need to be",
  "you had it at", "you had them at", "you had these at", "had them at", "had it at", "has them at", "has it at", "have them at", "have it at",
  "got them for", "got it for", "getting them for", "getting it for", "quoted me", "quoted us", "quoted at", "quoted",
  "we paid", "i paid", "last paid", "paid", "last price", "last time was", "was paying", "been paying", "paying",
  "can you do", "could you do", "can u do", "if you can do", "if you could do", "if you can hit", "if you can meet", "if you can get to", "you were at",
  "target price", "target", "price of", "unit price", "price", "our cost", "beat", "match", "at or under", "under", "not to exceed", "nte", "max", "around", "about", "at", "for",
  "me los dejo en", "me lo dejo en", "nos los dejo en", "me los dejaron en", "me lo dejaron en", "los dejaste en", "precio de", "pagamos", "pague", "a como", "en",
].map((cue) => cue.split(" "));
/** A lone "at" or "about" is no sign of money unless the figure looks like money. */
const WEAK_CUES = new Set(["around", "about", "at", "under", "max", "match", "price", "quoted", "for", "en"]);
const AFTERWARDS = /^(?:last|time|before|previously|now|then|or|better|less|max|tops|this|week|month|order|from|you|guys|them|other|graybar|elsewhere|today|la|ultima|vez|cada|uno)$/;
/** Money for the whole order, or for something that is not a part. */
const NOT_A_LINE = /^(?:total|amount|budget|freight|shipping|minimum|credit|invoice|balance|limit|subtotal|tax|deposit|order)$/;

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
/** What people pay for, and no part: "late fee is $50", "each occurrence $1,000,000", "have a check for $120 ready". */
const PAID_FOR = String.raw`${words(String.raw`
  fees?|penalt(?:y|ies)|fines? of|bonds?|surcharges?|upcharges?|retainage|retainer|demurrage|detention|mileage|tolls?|permits?|per diem|lds?|damages|allowances?|rebates?|refunds?
  insurance|premiums?|deductibles?|liability|coverage|occurrence|aggregate|injury|umbrella|accident|med(?:ical)? exp(?:enses?)?|expenses?|fire damage|products ?- ?comp[a-z/ ]*
  bills? (?:is|was|of|for|came to)|rent|payroll|wages?|overtime|labor|bets?|tips?|coupons?|gift cards?|lunch|loan|payments?|past due|owed?|owes|che(?:ck|que)s? (?:for|of)
`)}`;
const FOR_NO_PART = new RegExp(String.raw`(?<![a-z\d-])(?:${PAID_FOR})(?: [a-z()&'/]{1,14}){0,4}(?: ?[(:=)-])? ?$`);
/** "The $75 rebate", "a $65 allowance". */
const IS_NO_PART = new RegExp(String.raw`^ ?(?:[a-z]{1,10} )?(?:${words(String.raw`
  fees?|penalt(?:y|ies)|fines?|bonds?|surcharges?|upcharges?|allowances?|rebates?|refunds?|deductibles?|insurance|coverage|premiums?|expenses?|checks?|cheques?|bills?|bets?|tips?|coupons?|gift cards?|payments?|says|jobs?|projects?
`)})\b`);
/** Nobody sells a part by the day, the hour or the trip. */
const BY_TIME = /^ ?(?:\/|an?|per|each|every|for each|for every)? ?(?:day|days|hour|hours|hr|hrs|week|weeks|wk|month|months|mo|year|years|yr|visit|trip|mile|occurrence|person|accident|man)\b/;
const THEM = "(?:me|us|it|them|em|these|those|this|that|one|all of (?:it|them|these)|the same(?: [a-z]{1,10})?|the [a-z\\d]{2,10})";
/** "Menards has them for", "the guy across town sells it at". What we or they themselves say is no such thing. */
const RIVAL = new RegExp(
  String.raw`(?<!\b(?:you|u|ya|yall|y'all|guys|i|we|to|who|price|budget|target|cost|only|just|and|me|us|please)) ?\b(?!(?:you|u|ya|yall|y'all|guys|i|we|to|who|price|budget|target|cost|only|just|and|me|us|please)\b)[a-z][a-z'&]{1,20} (?:has|have|had|got|gets|sells?|sold|selling|lists?|quoted?|quotes|offers?|offered|gave|(?:can|will|could|would) do|(?:is|are|was|were) (?:at|selling|asking|charging)|charges|charged|beats?|asks|does|said|told)(?: ${THEM})?(?: [a-z]{1,8}[\d/-]{1,8})?(?: (?:listed|on sale|down|priced|there))?(?: (?:at|for|around|about))? ?$|\b(?:me |te |nos )?(?:lo|la|los|las) (?:tienen?|venden?|dan|cobran?)(?: (?:a|en|por))? ?$`,
);
const STORES = "home depot|the depot|depot|hd|lowe'?s|menards|ace|graybar|rexel|grainger|wesco|ced|city electric|sonepar|johnstone|ferguson|crescent|supply ?house(?:\\.com)?|amazon|zoro|ebay|walmart|(?:the|my|our|an) ?other (?:guys?|house|place|supplier|vendor|store)|(?:my|our) (?:regular|usual|old) (?:guy|supplier|house|vendor)|the (?:web|internet)|crosstown|across town|competitors?|online|elsewhere";
const ITS_STORE = new RegExp(String.raw`\b(?:${STORES}) (?:is |are |was |has |had |at |for |said |says |wants |price |pricing )?(?:it |them |these |at |for )?(?:at |for )?$`);
/** "Last time I paid", "was", "used to be". */
const BEFORE = new RegExp(
  String.raw`\b(?:${words(String.raw`
    (?:last|other) (?:time|order|year|month|week|job|one|price|invoice|batch|go(?: ?round)?|ones)
    paid
    was paying|been paying|been getting (?:it|them|these|those)|been buying (?:it|them|these|those)
    used to (?:be|pay|get|run|cost)(?: (?:it|them|these|those))?
    (?<!\byou )(?<!\bu )(?<!\bour )(?<!\bmy )(?:was|were|cost(?: me| us)?|ran(?: me| us)?)
    (?:i|we) (?:got|get|bought|had) (?:it|them|em|these|those)
    bought (?:it|them|em|these|those)
    normally|usually|previously
    pagamos|pague|antes|la ultima vez
  `)})(?: (?:[a-z]{1,10}|[\d/-]{1,6})){0,3}(?: (?:at|for|about|around|like|a|en))? ?$`,
);
const LATER_ON = new RegExp(
  String.raw`^(?: ?(?:each|ea|apiece|\/ ?[a-z]{1,6}|(?:a|per) [a-z]{2,8}))?,? ?(?:(?:on |in |for )?(?:the |my |our )?(?:last|other|previous) (?:time|order|year|month|week|job|one|invoice|batch|wing|house|phase)|before\b(?! (?:tax|tariff|freight|ship|discount))|previously|(?:at|from|over at|down at) (?:the )?(?:${STORES})\b|online\b|elsewhere\b|a year ago|in (?:20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b)`,
);
/** What turns any of these into a price they want: "can you match it", "need to stay there". */
const ASKS_FOR_IT = new RegExp(
  String.raw`\b(?:${words(String.raw`
    (?:can|could|will|would|any chance|think|able) (?:you|u|ya|y'?all|to)(?: guys)? (?:still |also |please |maybe |at least )?(?:do|match|beat|meet|get|hold|honor|come|give|go|work|make|keep|sell|touch|be)
    match|beat|meet (?:it|that|them|this)|honor|price match
    (?:need|needs|want|wants|like|love|has|have|got|gotta|trying|hoping|looking|hope)(?: [a-z]{1,6})? (?:to )?(?:be|stay|get|hit|come|pay|keep)(?: [a-z]{1,8}){0,2} (?:at|under|below|there|close|near|around|that|it|this|lower)
    if (?:you|u) (?:can|could)
    same (?:price|pricing|deal|number|cost)|the same\b(?! (?:thing|one|stuff))
    (?:do|hold|keep) (?:that|it|this|me|us|those) (?:price|there|again|at|for|to)
    respetar|mismo precio|igualar?|puedes?|puede[ns]?|podrias?|me los? (?:deja|dejas|das|da)
  `)})\b`,
);

/** "Call me if it's more than $200", "the PO is only good for $200". */
const IN_ALL = /\b(?:if|when|unless|call|once)\b[^,.;:]{0,30}\b(?:(?:more|less) than|over|above|past|under|exceeds?)$|\b(?:good for|comes? to|adds? up to|spend|spending)$/;

/** "Keep it under 150 bucks". With cents to it, that is what one may cost. */
const KEEP_UNDER = /\b(?:keep|stay|hold|bring|get) (?:it|this|that|everything|us|all of it|the whole thing) (?:under|below)$/;

const PER_WORDS = new Set(["/", "per", "a", "an", "the", "el", "la", "por"]);
const LARGE: Record<string, Unit> = { m: "THOUSAND", mft: "THOUSAND", k: "THOUSAND", c: "HUNDRED", cft: "HUNDRED", cwt: "HUNDRED" };
const MONEY = new Set(["bucks", "dollars", "dollar", "dolares", "pesos", "usd"]);
const CENTS = new Set(["cents", "cent", "centavos", "\u00a2"]);

const unitAt = (atom: Atom | undefined): Unit | null => (atom?.kind === "word" ? (LARGE[atom.text] ?? unitOf(atom.text)) : null);

/** The unit after a price: "/ft", "per roll", "a foot", "ea", "/100". */
function perAt(atoms: Atom[], at: number): { per: Unit | null; next: number; linked: boolean } {
  const [mark, word, more] = [atoms[at], atoms[at + 1], atoms[at + 2]];
  const found = (per: Unit | null, next: number, linked = false) => ({ per, next, linked });
  if (!mark || mark.gap > SPACED) return found(null, at);
  if (PER_WORDS.has(mark.text) && word && word.gap <= SPACED) {
    if (word.text === "100" || word.text === "1000") return found(word.text === "100" ? "HUNDRED" : "THOUSAND", at + (unitAt(more) && more.gap <= SPACED ? 3 : 2), true);
    const unit = unitAt(word);
    if (unit) return found(unit, at + 2, true);
  }
  const direct = unitOf(mark.text);
  if (direct === "EA") return found("EA", at + 1);
  // "$95 roll", "$4.10/ea" read from the slash on.
  return direct && direct !== "FT" && mark.kind === "word" ? found(direct, at + 1) : found(null, at);
}

function cueBefore(atoms: Atom[], from: number, at: number): { start: number; weak: boolean; words: string } | null {
  let end = at;
  if (atoms[end - 1]?.text === ":" || atoms[end - 1]?.text === "=" || atoms[end - 1]?.text === "is") end--;
  for (const cue of CUES) {
    const start = end - cue.length;
    if (start < from || !cue.every((word, i) => atoms[start + i].text === word)) continue;
    const mine = /^(?:i|we|you)$/.test(atoms[start - 1]?.text ?? "") && start - 1 >= from;
    // "Can you do 17.40" names a price, and "can you do 4 QO120" a count.
    return { start: mine ? start - 1 : start, weak: (cue.length === 1 && WEAK_CUES.has(cue[0])) || (cue.length === 3 && cue[2] === "do"), words: cue.join(" ") };
  }
  return null;
}

const amount = (text: string) => Number(text.replaceAll(",", ""));

/** Some atoms as words with one space between them, no further than the paragraph goes. */
function wordsFrom(atoms: Atom[], at: number, most: number): string {
  let said = "";
  for (let i = at; i < Math.min(atoms.length, at + most) && (i === at || atoms[i].gap < NEW_BLOCK); i++) said += (i > at && atoms[i].gap > TOUCHING ? " " : "") + atoms[i].text;
  return said;
}

/** Somebody else's price, or an old one: whether they mention it, and whether they want it from us all the same. */
function mentionedAt(atoms: Atom[], start: number, end: number): { isTheirs: boolean; isAsked: boolean } {
  let from = start;
  while (from > 0 && start - from < 16 && atoms[from].gap < NEW_ROW && !/^[.;!?]$/.test(atoms[from - 1].text)) from--;
  const said = from === start ? "" : ` ${wordsFrom(atoms, from, start - from)} `;
  const clause = said.split(/[,:()]/).at(-1)!.replace(/[$@]/g, "").trimEnd();
  const isTheirs = RIVAL.test(clause) || ITS_STORE.test(`${clause} `) || BEFORE.test(clause) || LATER_ON.test(wordsFrom(atoms, end, 8));
  return { isTheirs, isAsked: !isTheirs || ASKS_FOR_IT.test(said) || ASKS_FOR_IT.test(wordsFrom(atoms, end, 60)) };
}

/** "Late fee is $50 per day", "med exp (any one person) $5,000", "the $75 rebate": money that no part costs. */
function isPaidForOther(atoms: Atom[], from: number, start: number, end: number, per: Unit | null): boolean {
  let at = start;
  while (at > from && start - at < 10 && atoms[at].gap < NEW_ROW && !/^[.;!?,]$/.test(atoms[at - 1].text)) at--;
  const [before, behind] = [at === start ? "" : ` ${wordsFrom(atoms, at, start - at)}`, atoms[end] && atoms[end].gap < NEW_ROW ? wordsFrom(atoms, end, 4) : ""];
  // The "each" of "$500 each day" was read as "a piece".
  return BY_TIME.test(behind) || (per === "EA" && /^(?:day|hour|week|month|year|time|trip|visit|occurrence|accident|person)\b/.test(behind)) || FOR_NO_PART.test(before) || (per === null && IS_NO_PART.test(behind));
}

/** "Total should be under $200" sets a limit. The total at the foot of a form only adds up. */
const LIMITS = /\b(?:nte|under|over|max(?:imum)?|budget|limit(?:ed)?|(?:more|less) than|below|keep|good for|exceed|cap(?:ped)?|tops|spend|stay|only|have|got|can'?t|should|must|has to|needs? to)\b/;
/** Whether a price in some words is one that nobody asks us for, and that somebody has to read all the same. */
export const isMentioned = ({ mention }: Price, said: string): boolean => mention === "theirs" || (mention === "total" && LIMITS.test(said));

/** "Need to be at", "target", "beat": they say what it is to them. "At" and "for" alone do not. */
export const isNamedPrice = (atoms: Atom[], { used: [from], isWanted }: Price): boolean => isWanted === true || (atoms[from]?.kind === "word" && !WEAK_CUES.has(atoms[from].text));

/** The price between two atoms, when everything around it says that it is one. */
export function priceIn(atoms: Atom[], from: number, to: number): Price | null {
  const at = atoms.slice(from, to).findIndex(({ kind, text }) => kind === "number" && amount(text) > 0) + from;
  return at < from ? null : { value: amount(atoms[at].text), per: perAt(atoms, at + 1).per, used: [from, to] };
}

/** Every price named between two atoms, in order. */
export function pricesIn(atoms: Atom[], tokens: Token[], from: number, to: number): Price[] {
  const prices: Price[] = [];
  const taken = new Set(tokens.filter((token) => token.kind === "part" || token.kind === "skip").flatMap((token) => span(token.at, token.next)));
  for (let at = from; at < to; at++) {
    const atom = atoms[at];
    if (atom.kind !== "number" || atom.text.includes("/") || taken.has(at)) continue;
    const value = amount(atom.text);
    if (!(value > 0)) continue;

    const before = atoms[at - 1];
    const dollar = at > from && before.text === "$" && atom.gap <= SPACED;
    const lead = dollar ? at - 1 : at;
    const sign = lead > from && atoms[lead - 1].text === "@";
    const start = sign ? lead - 1 : lead;
    const cue = cueBefore(atoms, from, start);
    const looksLikeMoney = /\.\d{2}$/.test(atom.text) || /^\.\d{2,3}$/.test(atom.text);

    const said = atoms[at + 1];
    const cents = CENTS.has(said?.text ?? "") && said.gap <= SPACED;
    const spoken = cents || (MONEY.has(said?.text ?? "") && said.gap <= SPACED);
    const { per, next, linked } = perAt(atoms, at + (spoken ? 2 : 1));
    const slashed = atoms[at + 1]?.text === "/" && atoms[at + 1].gap === TOUCHING;
    const priced = per !== null && ((looksLikeMoney && !(per === "FT" && !slashed)) || (slashed && (per === "FT" || per === "THOUSAND")));

    const sure = dollar || sign || spoken || (cue !== null && !cue.weak) || priced;
    // "for 91 a roll" is a price, and "for 12 ea" is a count.
    const likely = cue !== null && (looksLikeMoney || (per !== null && (linked || cue.words !== "for")));
    // "QO120  12  4.10": two decimals at the end of a row that already has its count.
    const last = next >= to || atoms[next].gap >= NEW_ROW || /^[,;|]$/.test(atoms[next].text);
    const closing = looksLikeMoney && last && at > from + 1;
    // "18.50 max", "18.50 last time", "it was 18.50 on the web".
    const { isTheirs, isAsked } = looksLikeMoney || sure || likely ? mentionedAt(atoms, start, next) : { isTheirs: false, isAsked: true };
    const isTold = looksLikeMoney && (isTheirs || /^(?:max|tops)$/.test(atoms[next]?.text ?? ""));
    if (!sure && !likely && !closing && !isTold) continue;

    let end = next;
    while (end < to && AFTERWARDS.test(atoms[end].text) && atoms[end].gap <= SPACED) end++;
    const below = atoms.slice(end, end + 3).findIndex((a) => a.gap >= NEW_ROW);
    const around = atoms.slice(Math.max(from, start - 4), Math.min(to, end + (below < 0 ? 3 : below)));
    const ahead = wordsFrom(atoms, Math.max(from, start - 9), start - Math.max(from, start - 9));
    // Money for all of it is no price of one thing, and no count either.
    const isForAll = per === null && ((cue !== null && !looksLikeMoney && /^(?:nte|not to exceed)$/.test(cue.words)) || (around.some((a) => NOT_A_LINE.test(a.text)) && !/^(?:last|unit)$/.test(atoms[start - 1]?.text ?? "")) || IN_ALL.test(ahead) || (!looksLikeMoney && KEEP_UNDER.test(ahead)));
    if (isForAll && !dollar && !spoken && !looksLikeMoney) continue;
    const isForOther = !isForAll && isPaidForOther(atoms, from, start, next, per);
    prices.push({ value: cents ? value / 100 : value, per, used: [cue && (!cue.weak || likely) ? cue.start : start, end], ...(isForAll ? { mention: "total" } : !isAsked || isForOther ? { mention: "theirs" } : isTheirs ? { isWanted: true } : {}) });
    at = end - 1;
  }
  return prices;
}

function span(from: number, to: number): number[] {
  return Array.from({ length: to - from }, (_, i) => from + i);
}
