import { literalOf, type CatalogIndex } from "@/lib/engine/book-index";
import { voltValues } from "@/lib/engine/figures";
import { writtenAs, type Atom } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { isCount, isNoun } from "@/lib/engine/traits";
import { ouncesIn, type Unit } from "@/lib/engine/units";
import { attribute, isDescribing, isKindWord, isPlaceWord, type Meaning } from "@/lib/engine/words";

/** What one line asks for: its words with the part each of them plays. */

export type Role =
  | "part"
  | "code"
  /** Names the thing: "connector", "breaker". */
  | "noun"
  /** Describes it: "compression", "tamper resistant". */
  | "feature"
  | "fact"
  | "brand"
  | "number"
  /** A word neither the trade table nor the catalog knows. */
  | "unknown"
  /** Can speak for an item, never against one. */
  | "support";

export interface AskWord {
  token: Token;
  /** As they wrote it, in lower case. */
  written: string;
  role: Role;
  /** The word that says what kind of thing it is. */
  head: boolean;
  /** Taken from the line above or the heading, because this one leaves it out. */
  lent: boolean;
  /** Which phrase of the line it stands in. */
  phrase?: number;
  /** "2 coils for a C240A": a number that says what the goods go on. */
  isFor?: boolean;
  /** Tells about the machine it goes on, so an item that says nothing about it is none the worse. */
  ofMachine?: boolean;
}

export interface Ask {
  words: AskWord[];
  /** Everything any of its words may stand for. */
  means: Set<Meaning>;
  hasNoun: boolean;
  parts: AskWord[];
  /** What they count it in: "1 roll 6 green" is no capacitor. */
  unit: Unit | null;
  /** Any one of the part numbers will do: "Q220 or HOM220". */
  either: boolean;
  /** "Not the AFCI kind": an item that answers to all of one of these is none they want. */
  against: Token[][];
  /** The words as written, spaced and in lower case. */
  literal: string;
  /** The same with the small words at either end, which belong to some slang: "exit light with heads". */
  around: string;
  /** Two asks with the same key get the same answer. */
  key: string;
}

/** After these comes what the item is for, not what it is. */
const PURPOSE = new Set(["for", "para", "fits", "fit"]);
/** "3 fuses for it, 60 amp": the 60 amp is the fuse again. */
function isForIt(tokens: Token[], i: number): boolean {
  const [it, after] = [tokens[i + 1], tokens[i + 2]];
  return /^(?:it|them|that|this|those|these|me|us)$/.test(it?.value ?? "") && (!after || after.kind === "sign" || after.at !== it.next);
}

const COIL = /^coils?$/;

function roleOf(token: Token, index: CatalogIndex): Role | null {
  switch (token.kind) {
    case "part":
    case "code":
    case "fact":
    case "brand":
    case "number":
    case "unknown":
      return token.kind;
    case "word":
      // The figure behind it says which enclosure, or which size.
      if (token.value === "nema") return "support";
      return isNoun(token, index) ? "noun" : "feature";
    case "unit":
      // "Yellow 77, gallon" says which size.
      if (ouncesIn(token.unit) !== null) return "fact";
      // "Condenser fan coil": what a tube comes as is with other goods the thing itself.
      if (COIL.test(token.value)) return "unknown";
      return token.means.length > 0 ? "support" : null;
    case "chat":
      return token.means.length > 0 ? "support" : null;
    default:
      return null;
  }
}

const MEASURES = /^(?:long|wide|high|tall|thick)$/;
const HANDS = /^(?:left|right)$/;
/** The way a price list has it: "TEE COPPER PRESS", "ELBOW 90 STREET". Of the others, "3 breakers short" is talk. */
const BEHIND = /^(?:press|repair|street|used)$/;

const saysMuch = ({ kind }: Token) => kind === "word" || kind === "fact" || kind === "brand";

/**
 * "Press tee", "left hand motor": whether an everyday word says which kind of
 * goods. It does so right in front of them, and never in "3 left" or "4 ft long".
 */
function saysWhich(tokens: Token[], i: number): boolean {
  const [before, token, after] = [tokens[i - 1], tokens[i], tokens[i + 1]];
  if (token.kind !== "chat" || !isKindWord(token.value)) return false;
  const [follows, leads] = [before?.next === token.at, after?.at === token.next];
  if (follows && MEASURES.test(token.value) && /^(?:fact|number)$/.test(before.kind)) return false;
  if ((leads && HANDS.test(token.value) && after.value === "hand") || (follows && HANDS.test(before.value) && token.value === "hand")) return true;
  if (follows && saysMuch(before) && BEHIND.test(token.value) && (!leads || saysMuch(after) || after.kind === "sign")) return true;
  if (!leads) return false;
  if (after.kind === "chat") return saysWhich(tokens, i + 1);
  // "A small box of them": how much, and not which.
  const isGoods = after.kind === "fact" || (after.kind === "number" && (!isCount(after) || after.means.includes("elbow")));
  return after.unit === null && (after.kind === "word" || (!isPlaceWord(token.value) && isGoods));
}

/** The name with such words at either end of it, which are cut off as talk. */
function withKinds(own: Token[], beside: Token[]): Token[] {
  let first = beside.findIndex(({ at }) => at === own[0]?.at);
  let last = beside.findIndex(({ at }) => at === own.at(-1)?.at);
  if (first < 0 || last < first) return own;
  const [from, to] = [first, last];
  while (first > 0 && saysWhich(beside, first - 1)) first--;
  while (last < beside.length - 1 && saysWhich(beside, last + 1)) last++;
  return [...beside.slice(first, from), ...own, ...beside.slice(to + 1, last + 1)];
}

/** After one of these the noun in front only describes: "battery backup", "battery operated". */
const MAKES_DETAIL = new Set(["backup", "powered", "operated", "driven", "back"]);
export const isDetail = (noun: Token | undefined, next: Token | undefined): boolean =>
  noun?.kind === "word" && next !== undefined && next.at === noun.next && MAKES_DETAIL.has(next.value);

function setDetailsAside(words: AskWord[], own: Token[]) {
  for (const word of words) {
    if (word.role !== "noun" || word.lent) continue;
    const next = own[own.indexOf(word.token) + 1];
    if (!isDetail(word.token, next) || !words.some((other) => other.role === "noun" && other !== word)) continue;
    word.role = "feature";
    // "W/BATTERY" is a battery backup, whether anybody writes the backup or not.
    const more = words.find(({ token }) => token === next);
    if (more) more.role = "support";
  }
}

/** "90" is an elbow when nothing else says what it is, and then its degrees count. */
function nameByBend(words: AskWord[]) {
  const bend = words.find(({ role, token }) => role === "number" && token.means.includes("elbow"));
  if (!bend) return;
  const degrees = bend.token.means.filter((m) => m.startsWith("@degrees="));
  bend.role = "noun";
  words.push({ ...bend, token: { ...bend.token, kind: "fact", means: degrees }, role: "fact" });
}

/** Words that describe goods of ours, and name goods of their own when no other name is there: "heat pump thermostat", "a 4 ton heat pump", "1 lb solder". */
export const ALONE = new Set(["heatpump", "solder"]);

function nameByDetail(words: AskWord[]) {
  const name = words.findLast(({ role, lent, token }) => role === "feature" && !lent && token.means.some((m) => ALONE.has(m)));
  if (name) name.role = "noun";
}

/** Machines our goods go on. What stands in front of one tells which machine: "Goulds 1/2 hp jet pump pressure switch". */
const CARRIERS = new Set<Meaning>(["pump", "furnace", "boiler", "airhandler", "waterheater", "heatpump", "rtu"]);

function setMachinesAside(words: AskWord[], phrases: Map<AskWord, number>, head: AskWord | undefined) {
  const at = head ? words.indexOf(head) : -1;
  const machine = words.findLastIndex(({ role, lent, token }, k) => k < at && role !== "noun" && !lent && token.means.some((m) => CARRIERS.has(m)));
  if (machine < 0 || phrases.get(words[machine]) !== phrases.get(words[at])) return;
  for (const word of words.slice(0, machine)) if (!word.lent && word.role !== "part") word.ofMachine = true;
}

/** "Loctite 242, small tube": nothing Loctite makes is called a tube, so that is only what it comes in. */
function setContainersAside(words: AskWord[], index: CatalogIndex, own: Token[]) {
  // "Box of 3/8 x 3 wedge anchors"
  const [first] = words.filter(({ lent }) => !lent);
  const isLast = (word: AskWord) => !words.some(({ role }, k) => role === "noun" && words[k] !== word);
  if (first?.role === "noun" && first.token.unit && /^(?:of|de)$/.test(own[own.indexOf(first.token) + 1]?.value ?? "") && !isLast(first)) first.role = "support";
  const makers = words.flatMap(({ role, token }) => (role === "brand" ? token.means : []));
  if (makers.length === 0) return;
  const sold = (token: Token) => makers.some((maker) => token.means.some((key) => index.madeBy.get(maker)?.has(key)));
  for (const word of words) if (word.role === "noun" && word.token.unit && !sold(word.token)) word.role = "support";
}

/** "480 to 120 transformer": what stands behind the "to" comes out of it. */
function withSecondary(tokens: Token[]): Token[] {
  if (!tokens.some(({ means }) => means.includes("transformer"))) return tokens;
  return tokens.map((token, i) => {
    const isOut = token.kind === "number" && tokens[i - 1]?.value === "to" && token.at === tokens[i - 1].next && Number(tokens[i - 2]?.value) >= 100;
    return isOut ? { ...token, kind: "fact", means: voltValues(token.value).map((volts) => attribute("coil", volts)) } : token;
  });
}

/** "3/4 L copper": the wall of the tube. Anywhere else a letter by itself says little. */
const isWall = (token: Token, after: Token | undefined) => token.kind === "chat" && token.means.some((key) => /^@family=[KLM]$/.test(key)) && Boolean(after?.means.includes("@material=copper"));

/** After one of these a new phrase starts: "wall pack, LED, photocell". */
const PARTS_PHRASES = new Set([",", ";", "(", "with", "w", "con", "in", "inside"]);

/**
 * The noun that says what kind of thing is asked for: the last one of the first
 * phrase that has any, or what stands right behind it.
 */
function headOf(words: AskWord[], phrases: Map<AskWord, number>, atoms: Atom[]): AskWord | undefined {
  const nouns = words.filter((word) => word.role === "noun");
  const [first] = nouns.flatMap((word) => phrases.get(word) ?? []);
  const head = nouns.findLast((word) => phrases.get(word) === first);
  if (!head) return besideNumber(words, atoms);
  // "breaker lockout" is a lockout, whatever that is.
  const after = words[words.indexOf(head) + 1];
  return after?.role === "unknown" && !after.token.unit && after.token.at === head.token.next ? after : head;
}

/**
 * "FRN-R-30 holders", "3 holders FRN-R-30": with no other name in the line, the
 * word beside a number says what they want. In front of it stand makers and
 * talk as well, so there it has to open the line. The next column of a table says nothing.
 */
function besideNumber(words: AskWord[], atoms: Atom[]): AskWord | undefined {
  const at = words.findLastIndex(({ role }) => role === "part");
  if (at < 0) return undefined;
  const follows = (one: AskWord, other: AskWord | undefined) =>
    other !== undefined && other.token.at === one.token.next && atoms[other.token.at].start - atoms[other.token.at - 1].end === 1;
  const isThing = ({ role, written, token }: AskWord) =>
    role === "unknown" ? written.length > 3 : role === "feature" && !token.means.some(isDescribing);
  const [before, part, after] = [words[at - 1], words[at], words[at + 1]];
  if (follows(part, after) && isThing(after)) return after;
  return at === 1 && follows(before, part) && isThing(before) ? before : undefined;
}

export function askOf(named: Token[], atoms: Atom[], index: CatalogIndex, lent: Token[] = [], beside: Token[] = named, ruledOut: Token[][] = [], unit: Unit | null = null): Ask {
  const own = withSecondary(withKinds(named, beside));
  const words: AskWord[] = [];
  /** Which phrase each of their own words stands in. */
  const phrases = new Map<AskWord, number>();
  let phrase = 0;
  let purpose = false;
  // The coil of "2 coils for a C240A" was taken for how it comes.
  const isUnitFor = unit !== null && unit !== "EA" && PURPOSE.has(beside[0]?.value ?? "");
  /** at: where it stands among their own words. A borrowed one stands in front of them. */
  const add = (token: Token, at = -1) => {
    const isLent = at < 0;
    const role = !isLent && saysWhich(own, at) ? "unknown" : isWall(token, own[at + 1]) ? "fact" : roleOf(token, index);
    if (!role) return;
    const isFor = role === "part" && !words.some((other) => other.role === "part") && (isUnitFor || (purpose && words.some((other) => other.role === "noun" || other.token.kind === "unit")));
    // "And one 10hp same speed": the speed is said, only not here.
    const isSame = !isLent && role === "feature" && own[at - 1]?.value === "same";
    const word: AskWord = {
      token, written: writtenAs(atoms.slice(token.at, token.next)), role: isSame || (purpose && role !== "part") ? "support" : role, head: false, lent: isLent,
      ...(!isLent && { phrase }), ...(isFor && { isFor }),
    };
    words.push(word);
    if (!isLent) phrases.set(word, phrase);
  };
  // Borrowed words go where people would have put them: sizes in front, the thing itself last.
  const names = (token: Token) => token.kind === "word";
  const front = lent.filter((token) => !names(token));
  const back = lent.filter(names);
  for (const token of front) add(token);
  for (const [i, token] of own.entries()) {
    // "Starter in enclosure", and not "6 in square box".
    const isInch = token.value === "in" && i > 0 && own[i - 1].kind === "number";
    if ((PARTS_PHRASES.has(token.value) && !isInch) || (i > 0 && token.at !== own[i - 1].next)) phrase++;
    const isKindOfFit = token.value === "fit" && /^(?:snap|press|push|slip)$/.test(own[i - 1]?.value ?? "");
    if (PURPOSE.has(token.value) && words.length > front.length && !isForIt(own, i) && !isKindOfFit) purpose = true;
    add(token, i);
  }
  purpose = false;
  for (const token of back) add(token);
  setContainersAside(words, index, own);
  setDetailsAside(words, own);
  if (!words.some((word) => word.role === "noun")) nameByBend(words);
  if (!words.some((word) => word.role === "noun")) nameByDetail(words);
  const head = headOf(words, phrases, atoms);
  if (head) head.head = true;
  setMachinesAside(words, phrases, head);
  const written = (tokens: Token[]) => [...front, ...tokens, ...back].map((token) => literalOf(atoms.slice(token.at, token.next))).filter(Boolean).join(" ");
  const literal = written(own);
  const around = beside.length > own.length ? written(beside) : literal;
  const parts = words.filter((word) => word.role === "part");
  const [one, other] = [parts[0], parts.at(-1)].map((word) => (word ? own.indexOf(word.token) : -1));
  const playing = (word: AskWord) => (word.lent ? "+" : word.ofMachine ? "~" : word.isFor ? ">" : "") + word.role[0] + (word.token.means.join("|") || word.token.value);
  const means = new Set(words.flatMap(({ token }) => token.means));
  // "20 amp breakers, not the 20 amp GFCI": the 20 amp is what they want.
  const against = ruledOut.map((facts) => facts.filter((token) => !token.means.some((m) => means.has(m)))).filter((facts) => facts.length > 0);

  return {
    words,
    means,
    hasNoun: words.some((word) => word.role === "noun"),
    parts,
    unit,
    against,
    either: parts.length > 1 && own.slice(one, other).some(({ value }) => value === "or" || value === "o"),
    literal,
    around,
    key: `${around} / ${literal.length}${unit ? ` ${unit}` : ""} / ${words.map(playing).join(" ")}${against.map((facts) => ` ! ${facts.map(({ means: all, value }) => all.join("|") || value).join(" ")}`).join("")}`,
  };
}
