import { askOf, type AskWord } from "@/lib/engine/ask";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { compare } from "@/lib/engine/compare";
import { NEW_ROW, type Atom } from "@/lib/engine/text";
import type { Piece } from "@/lib/engine/pieces";
import type { Range } from "@/lib/engine/segments";
import { NO_GOODS } from "@/lib/engine/taking-back";
import type { Token } from "@/lib/engine/tokens";
import { isCount, isNoun, isPartNumber, tells } from "@/lib/engine/traits";
import { isEveryday, isFiller, isNotForSale } from "@/lib/engine/words";

/**
 * Goods we do not carry. Nothing in "3 ton goodman condenser" is known to us, so
 * it easily passes for more words about the breaker on the row above, or for
 * talk. Either way it would be gone, and somebody waits for a condenser.
 */

const isFigure = ({ kind, n }: Token) => (kind === "number" || kind === "fact") && !Number.isNaN(n);
/** "5 lbs", "2 gal": how much of something, and not what size it is. */
const isMeasured = ({ unit, means }: Token) => unit === "LB" || unit === "FT" || means.some((meaning) => /^@(?:holds|weightLb|lengthFt)=/.test(meaning));
const isThing = ({ kind, value }: Token) => (kind === "unknown" || kind === "word" || kind === "brand" || kind === "code") && value.length > 2;
/** The same, less the makers: a brand alone is no thing to be counted. */
const isGoods = (token: Token) => isThing(token) && token.kind !== "brand" && token.unit === null;

/** What people count, ask for or are sent that is no goods: "two drops on this one", "need a callback". */
const NOT_GOODS = new Set(
  `drop drops delivery deliveries release releases shipment shipments load loads stop stops trip trips truck trucks van vans crew crews guy guys man men
  tech techs helper helpers job jobs unit units home homes house houses floor floors phase phases site sites story stories room rooms week weeks day days
  hour hours hr hrs minute minutes min mins moment month months year years yr yrs quote quotes quotation estimate price prices pricing cost costs copy copies
  call calls callback email emails text question questions answer answers reply response thing things option options list lists page pages line lines item items
  time times people person mile miles percent east west north south invoice invoices statement receipt credit credits refund signature po number numbers
  breakdown total discount deal favor hand help ride lift update eta date freight shipping tracking submittal submittals manual manuals literature
  warranty permit inspection approval confirmation availability info information service break certificate certificates cert certs coi w9
  account accounts appointment meeting visit order orders ticket tickets form forms contract contracts note notes link shout holler buzz pop rush hurry favour
  signature decision decisions schedule deadline forklift liftgate rep reps customer customers friend friends buddy boss neighbor contractor contractors company
  companies while way chance reason must side sides remodel party somebody someone anybody anyone everybody everyone nobody`.split(/\s+/),
);

/** The "time" of "time clock" is no word by itself. */
const isNoGoods = ({ value, kind, at, next }: Token) => NOT_GOODS.has(value) && !(kind === "word" && next - at > 1);
/** Everyday words that name no thing, or not by themselves: "a new one", "2 more", "a little early". */
const SAYS_LITTLE = new Set(
  `new used old other another different second third last next first good better best great big small bigger smaller little few lot lots bit bunch lil quick nice
  extra whole real same single simple regular normal usual more less much many most per each every ago again early late later soon sooner away together instead
  only just maybe tight thanks thank apiece today tonight tomorrow yesterday morning afternoon evening`.split(/\s+/),
);
/** One of the everyday words that make a name together: "a door closer", "trash bags". */
const isPlainThing = ({ kind, value }: Token) => kind === "chat" && value.length > 2 && isEveryday(value) && !isFiller(value) && !SAYS_LITTLE.has(value);
/** Where the name of a thing stops in a sentence. */
const GOES_ON = new Set("for para because since so if when where but please pls plz thanks asap by before this that would will is are was were has have it on in at to from with of and or no not y o about over until".split(" "));

/** Whether some words behind an "a" or a figure name a thing the way anybody would: "door closer for the shop". */
function namesPlainly(tokens: Token[], fewest: number): boolean {
  const end = tokens.findIndex((token, k) => token.kind === "sign" || GOES_ON.has(token.value) || (k > 0 && tokens[k - 1].next < token.at));
  const said = (end < 0 ? tokens : tokens.slice(0, end)).filter((token) => isGoods(token) || isPlainThing(token) || token.unit !== null);
  const head = said.at(-1);
  if (!head || said.length < fewest || said.some(isNoGoods) || NO_GOODS.test(head.value) || isNotForSale(head.value) || isNotForSale(`${head.value}s`)) return false;
  return said.some((token) => isGoods(token) || isPlainThing(token));
}

/** The same for words that count it: "and a door closer", "2 step ladders". In a list "trash bags - 2" does, too. */
export function countsPlainly(tokens: Token[], listed = false): boolean {
  const from = tokens.findIndex(({ value, kind }) => kind !== "sign" && !OPENERS.has(value));
  if (from < 0) return false;
  const [first, rest] = [tokens[from], tokens.slice(from + 1)];
  // "For a customer" asks for none. "Looking for a ladder" does.
  if (ARTICLES.has(first.value)) return !(tokens[from - 1]?.value === "for" && tokens[from - 2]?.value !== "looking") && namesPlainly(rest, 1);
  if (isCount(first)) return first.n < TOO_MANY && namesPlainly(rest, 2);
  // "Van 2" has no mark in front of its figure.
  const last = tokens.length - 1;
  return listed && last > from + 1 && isCount(tokens[last]) && /^(?:[-\u2013\u2014:(x*]|qty)$/.test(tokens[last - 1].value) && namesPlainly(tokens.slice(from, last - 1), 1);
}

/** "Wire nuts, 2 boxes for the school": a count that is over before any goods come belongs to what stands in front of it. */
export function countsBefore([count, ...rest]: Token[]): boolean {
  if (count === undefined || !isCount(count)) return false;
  const [next] = rest.filter(({ unit }) => unit === null);
  if (next?.value === "no") return true;
  return next !== undefined && (next.kind === "chat" || next.kind === "sign") && !rest.some((token) => token.unit === null && tells(token));
}

/** "Solder 1 lb", "5 gal bucket": a word for a thing, and how much of it. */
const hasOwnAmount = (tokens: Token[]) => tokens.some(isMeasured) && tokens.some((token) => token.kind === "word" || token.kind === "unknown" || CONTAINER.test(token.value));

/** What goods come in, and what people buy by that name as well: "a bucket", "coil - 2". */
const CONTAINER = /^(?:buckets?|pails?|coils?|box(?:es)?|cans?|drums?|bags?|reels?|spools?)$/;
function countsContainer(tokens: Token[]): boolean {
  const said = tokens.filter(({ value, kind }) => kind !== "sign" && !OPENERS.has(value));
  return said.length === 2 && said.some(({ value }) => CONTAINER.test(value)) && said.some((token) => ARTICLES.has(token.value) || isCount(token));
}

/**
 * Whether some words open the way goods are asked for: a figure, and right behind
 * it a word for a thing. "5 lbs duct seal", "4 bags of mortar", "3 ton goodman
 * condenser", and not "2 for the shop" or "20 amp single pole".
 */
export const asksForThing = ([figure, ...rest]: Token[]): boolean => figure !== undefined && isFigure(figure) && opensWithThing(rest);

/** Whether the first word that is no size and no container names a thing: "pallet of ice melt", "100 gallon propane tank". */
function opensWithThing(tokens: Token[]): boolean {
  for (const [k, token] of tokens.entries()) {
    if (isNoGoods(token)) return false;
    // "One tube" of what stands before it is no thing by itself.
    if (token.unit !== null || token.kind === "unit" || token.kind === "fact" || token.kind === "number" || token.value === "of") continue;
    // "2 pallets of ice melt": what stands in front of "of" is only what it comes in.
    if (token.kind === "chat" && tokens[k + 1]?.value === "of") continue;
    return isThing(token);
  }
  return false;
}

/** Whether a word is true of an item, and not just a figure that happens to stand in its description. */
const speaksFor = ({ token, role }: AskWord, { keys }: Item) =>
  role !== "support" && role !== "unknown" && role !== "number" && (role !== "fact" || token.means.some((meaning) => meaning.startsWith("@") && keys.has(meaning)));

/** Whether anything in some words is true of an item. */
export function describes(tokens: Token[], item: Item, index: CatalogIndex, atoms: Atom[]): boolean {
  const ask = askOf(tokens, atoms, index);
  const { verdicts } = compare(item, index.items.indexOf(item), ask);
  return ask.words.some((word, k) => verdicts[k] === "covers" || (verdicts[k] === "matches" && speaksFor(word, item)));
}

/** Nobody says so much about one thing. */
const FAR = 60;
/** This many words are enough to see what a figure counts. */
const NEAR = 8;

/**
 * Where some words stop speaking of the thing they started with, as a position in
 * them, or null. `known` is the item of the words before that position.
 */
export function strangerIn(tokens: Token[], atoms: Atom[], known: (tokens: Token[]) => Item | null, index: CatalogIndex): number | null {
  const parted = (k: number) => isParted(tokens, k, atoms);
  for (let k = 1; k < Math.min(tokens.length, FAR); k++) {
    const token = tokens[k];
    if (!isFigure(token) || !asksForThing(tokens.slice(k, k + NEAR))) continue;
    const before = tokens[k - 1];
    // "2 inch PVC 90 degree sweeps" goes on about one thing. "10 QO120 4 bags mortar" does not.
    if (!parted(k) && !(isCount(token) && before.kind !== "chat" && before.kind !== "number" && tokens.slice(0, k).some(({ kind }) => kind === "part"))) continue;
    const item = known(tokens.slice(0, k));
    let end = k + 1;
    while (end < tokens.length && !(parted(end) && isFigure(tokens[end]))) end++;
    if (item ? !describes(tokens.slice(k, end), item, index, atoms) : parted(k) && (isCount(token) || isMeasured(token))) return k;
  }
  return null;
}

/** What may stand in front of the goods: "also need 3 sheets of plywood". */
const OPENERS = new Set(
  "i we i'll we'll i'd also and plus then oh ok need needs want wants would like get grab send give bring add quote price us me you can could please pls plz maybe about looking for necesito quiero ocupo dame y".split(" "),
);
const SAYS_NEED = /^(?:needs?|wants?|like|get|grab|send|give|bring|add|looking|necesito|quiero|ocupo|dame)$/;
/** "A ladder", "some caulk": counts as well as a figure does. */
const ARTICLES = new Set("a an another some any one una un unas unos".split(" "));
/** "2118 Oak Grove": nobody asks for two thousand of a thing we have never heard of. */
const TOO_MANY = 1000;

interface Setting {
  /** They say that they need something. */
  asked?: boolean;
  /** It stands in a list, and not in a sentence. */
  listed?: boolean;
}

/** Whether some words name goods the way people do who want them, whatever the goods are. */
export function wantsThing(tokens: Token[], { asked = false, listed = false }: Setting = {}): boolean {
  const said = tokens.filter(({ kind }) => kind !== "sign");
  const from = said.findIndex(({ value }) => !OPENERS.has(value));
  if (from < 0 || (said[from].kind === "number" && said[from].n >= TOO_MANY)) return false;
  const rest = said.slice(from, from + NEAR);
  if (asksForThing(rest) || ((asked || listed) && ARTICLES.has(rest[0].value) && opensWithThing(rest.slice(1)))) return true;
  // "Plywood 4 sheets": a list may say it the other way round. "Suite 4" is where it goes.
  const count = rest.findIndex(isCount);
  return listed && count > 0 && count === rest.length - 2 && isThing(rest[0]) && isThing(rest[count + 1]) && !rest.some(isNoGoods);
}

/** Whether some words count one thing that neither the trade nor the catalog knows: "an EMT bender", and not "matched" or "size large". */
export function countsStranger(tokens: Token[]): boolean {
  const said = tokens.filter(({ value, kind }) => kind !== "sign" && !OPENERS.has(value));
  const counted = said[0] !== undefined && (asksForThing(said) || (ARTICLES.has(said[0].value) && opensWithThing(said.slice(1))));
  return counted && said.find(isGoods)?.kind === "unknown" && !said.some(({ kind }) => kind === "part");
}

/** Where the words for some goods stop and other talk starts: "for the shop", "if you have it". */
const LEAVES_OFF = new Set("for para because since so if when where but please pls plz thanks asap by before this that would will is are was were has have it".split(" "));

/** The tokens of `tokens` that name goods we do not know, with what counts them: "a pallet of ice melt". */
export function wordsForThing(tokens: Token[]): Token[] {
  const from = tokens.findIndex(({ value, kind }) => kind !== "sign" && !OPENERS.has(value));
  const said = tokens.slice(Math.max(0, from));
  const end = said.findIndex(({ value }, k) => k > 1 && LEAVES_OFF.has(value));
  const words = end < 0 ? said : said.slice(0, end);
  return words.slice(0, words.findLastIndex(({ kind }) => kind !== "chat" && kind !== "sign") + 1);
}

/** "A" or "an" in front of goods, which counts one. */
export const articleIn = ([first]: Token[]): Token | null => (first && /^(?:a|an|another|una?)$/.test(first.value) ? first : null);

/** Whether a row, a comma or an "and" stands in front of a token. */
const isParted = (tokens: Token[], k: number, atoms: Atom[]) => tokens[k - 1].next < tokens[k].at || atoms[tokens[k].at].gap >= NEW_ROW;

/**
 * Words at the end of a line that say nothing about its item, and stand apart
 * from it: the ladders of "10 QO120, ladders and mortar". Null when there are none.
 * `noted` stands under Notes and has been found to be about the item.
 */
export function idleTail({ piece: { tokens, ask, answer }, noted = [] }: { piece: Pick<Piece, "tokens" | "ask" | "answer">; noted?: Range[] }, atoms: Atom[]): Range | null {
  if (!answer.match) return null;
  const { verdicts } = answer.match.comparison;
  const useful = Math.max(0, ...ask.words.flatMap(({ token }, k) => (verdicts[k] === "matches" || verdicts[k] === "covers" ? [token.at] : [])));
  // "A48 | cogged": the border of a cell parts nothing from its row.
  const isNoted = ({ at }: Token) => noted.some(([start, end]) => start <= at && at < end);
  // "5 gal bucket" and "solder 1 lb" on the row below "4 QO120": a thing with an amount of its own.
  const row = tokens.findIndex(({ at }, k) => k > 0 && atoms[at].gap >= NEW_ROW);
  const below = row > 0 && tokens.slice(0, row).some(({ kind }) => kind === "part") ? tokens.slice(row) : [];
  const isTrue = (token: Token) => ask.words.some((word, k) => word.token === token && (verdicts[k] === "matches" || verdicts[k] === "covers"));
  if (below.length > 1 && below.length < 6 && hasOwnAmount(below) && !below.some((token) => isNoGoods(token) || (token.kind === "word" && isTrue(token)))) return [below[0].at, tokens[tokens.length - 1].next];

  const from = tokens.findIndex((token, k) => k > 0 && token.at > useful && isParted(tokens, k, atoms) && !isNoted(token));
  if (from < 0) return null;
  const behind = tokens.slice(from);
  if (countsBefore(behind)) return null;
  if (countsPlainly(behind)) return [tokens[from].at, tokens[tokens.length - 1].next];
  const tail = behind.filter((token) => !OPENERS.has(token.value) && !isNoGoods(token));
  const last = tail.findLast((token) => isGoods(token) || ((token.kind === "unknown" || token.kind === "code") && token.value.length === 2));
  // "Kyle A: who needs what" goes on with somebody else.
  const isLabel = last !== undefined && [0, 1].some((k) => atoms[last.next + k]?.text === ":");
  return last && !isLabel ? [tokens[from].at, last.next] : null;
}

/** What a job is made of, and nobody orders: "the 3 ton system", "a 200 amp service". */
const AT_THE_JOB = /^(?:system|systems|unit|units|service|job|house|home|building|shop|floor|room|kitchen|garage|truck|van|site|rooftop|rtu|ahu|old|existing|stays?|staying)$/;

/**
 * Whether words that no line took name goods we know something about: a catalog
 * number, two facts of a product, or a thing of the trade with a count. They are
 * shown, whatever else the words say.
 */
export function namesProduct(tokens: Token[], index: CatalogIndex): boolean {
  if (tokens.some(isPartNumber)) return true;
  if (tokens.some(({ value }) => AT_THE_JOB.test(value))) return false;
  const facts = new Set(tokens.flatMap(({ kind, means }) => (kind === "fact" && means[0]?.startsWith("@") ? [means[0].split("=")[0]] : [])));
  return facts.size > 1 || tokens.some((token, k) => isCount(token) && tokens.slice(k + 1, k + 4).some((other) => isNoun(other, index)));
}

/**
 * Whether words that no line took may be goods somebody waits for: "ladders and
 * mortar" after "we need", "2 rooftop units" in a list. `beside` is a list row
 * right below a line, where a thing may stand without a count. `added` comes
 * behind an "also". `thing` tells
 * whether some words are nothing but a name: see row-tests.ts.
 */
export function mayBeGoods(tokens: Token[], { asked = false, listed = false, beside = false, added = false, thing }: Setting & { beside?: boolean; added?: boolean; thing: (tokens: Token[]) => "plain" | "titled" | null }): boolean {
  const opening = tokens.findIndex(({ value, kind }) => kind !== "sign" && !OPENERS.has(value) && !ARTICLES.has(value));
  const name = opening < 0 ? [] : tokens.slice(opening);
  const stops = name.findIndex(({ kind, value, at }, k) => k > 0 && (kind === "sign" || kind === "skip" || name[k - 1].next < at || LEAVES_OFF.has(value)));
  const named = name.length > 0 ? thing(stops < 0 ? name : name.slice(0, stops)) : null;
  // "Phone cable" on a row of its own, "need a service disconnect". "Pumps & Motors" may be a letterhead.
  if (named !== null && (asked || (listed && (named === "plain" || beside)))) return true;
  const said = tokens.filter(({ kind }) => kind !== "sign" && kind !== "skip");
  const from = said.findIndex(({ value }) => !OPENERS.has(value));
  const [first, ...rest] = from < 0 ? [] : said.slice(from);
  if (!first || said.some(({ value }) => /^(?:who|what|when|where|why|how)$/.test(value))) return false;
  // "Also the sprocket for the head shaft": one of them, whatever it is. "Also the gate is locked" asks for no gate.
  if (added && first.value === "the") {
    const thing = rest.findIndex((token, k) => k < 3 && isThing(token));
    if (thing >= 0 && !isNoGoods(rest[thing]) && !/^(?:is|are|was|were|has|have|had|will|should|needs?|can|must|keeps?|went|goes)$/.test(rest[thing + 1]?.value ?? "")) return true;
  }
  // "And a door closer", "need a step ladder": nothing in it is a word of the trade.
  if ((asked || listed) && (countsPlainly(tokens, listed) || (listed && (countsContainer(tokens) || (said.length < 5 && hasOwnAmount(tokens) && !said.some(isNoGoods)))))) return true;
  if (said.some(isNoGoods)) return false;
  const [what, after] = ARTICLES.has(first.value) ? rest : [first, rest[0]];
  // "Rick, I need": they speak to him.
  const names = what !== undefined && isGoods(what) && !(after && OPENERS.has(after.value) && after.value !== "and");
  // "PURCHASE REQUEST" at the head of a form asks as well, but not for what stands next to it.
  const isAsked = asked && (!listed || said.slice(0, from).some(({ value }) => SAYS_NEED.test(value)));
  return (isAsked && names) || (listed && ((isCount(first) && first.n < TOO_MANY && rest.length > 0) || (names && (beside || what !== first))));
}
