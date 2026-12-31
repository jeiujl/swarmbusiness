import { literalOf, type CatalogIndex } from "@/lib/engine/book-index";
import type { Atom } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { isNoun } from "@/lib/engine/traits";
import { ouncesIn, type Unit } from "@/lib/engine/units";
import type { Meaning } from "@/lib/engine/words";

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
      return token.means.length > 0 ? "support" : null;
    case "chat":
      return token.means.length > 0 ? "support" : null;
    default:
      return null;
  }
}

/** After one of these the noun in front only describes: "battery backup", "battery operated". */
const MAKES_DETAIL = new Set(["backup", "powered", "operated", "driven", "back"]);
export const isDetail = (noun: Token | undefined, next: Token | undefined): boolean =>
  noun?.kind === "word" && next !== undefined && next.at === noun.next && MAKES_DETAIL.has(next.value);

function setDetailsAside(words: AskWord[], own: Token[]) {
  for (const word of words) {
    if (word.role !== "noun" || word.lent) continue;
    if (isDetail(word.token, own[own.indexOf(word.token) + 1]) && words.some((other) => other.role === "noun" && other !== word)) word.role = "feature";
  }
}

/** "90" is an elbow when nothing else says what it is, and then its degrees count. */
function nameByBend(words: AskWord[]) {
  const bend = words.find(({ role, token }) => role === "number" && token.means.includes("elbow"));
  if (!bend) return;
  const degrees = bend.token.means.filter((m) => m.startsWith("@degrees="));
  bend.role = "noun";
  words.push({ token: { ...bend.token, kind: "fact", means: degrees }, role: "fact", head: false, lent: false });
}

/** Words that describe goods of ours, and name a machine when they stand alone: "heat pump thermostat", "a 4 ton heat pump". */
export const MACHINES = new Set(["heatpump"]);

function nameByMachine(words: AskWord[]) {
  const machine = words.findLast(({ role, lent, token }) => role === "feature" && !lent && token.means.some((m) => MACHINES.has(m)));
  if (machine) machine.role = "noun";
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

/** After one of these a new phrase starts: "wall pack, LED, photocell". */
const PARTS_PHRASES = new Set([",", ";", "(", "with", "w", "con", "in", "inside"]);

/**
 * The noun that says what kind of thing is asked for: the last one of the first
 * phrase that has any, or what stands right behind it.
 */
function headOf(words: AskWord[], phrases: Map<AskWord, number>): AskWord | undefined {
  const nouns = words.filter((word) => word.role === "noun");
  const [first] = nouns.flatMap((word) => phrases.get(word) ?? []);
  const head = nouns.findLast((word) => phrases.get(word) === first);
  // "breaker lockout" is a lockout, whatever that is.
  const after = head && words[words.indexOf(head) + 1];
  return after?.role === "unknown" && after.token.at === head!.token.next ? after : head;
}

export function askOf(own: Token[], atoms: Atom[], index: CatalogIndex, lent: Token[] = [], beside: Token[] = own, ruledOut: Token[][] = [], unit: Unit | null = null): Ask {
  const words: AskWord[] = [];
  /** Which phrase each of their own words stands in. */
  const phrases = new Map<AskWord, number>();
  let phrase = 0;
  let purpose = false;
  // The coil of "2 coils for a C240A" was taken for how it comes.
  const isUnitFor = unit !== null && unit !== "EA" && PURPOSE.has(beside[0]?.value ?? "");
  const add = (token: Token, isLent: boolean) => {
    const role = roleOf(token, index);
    if (!role) return;
    const isFor = role === "part" && !words.some((other) => other.role === "part") && (isUnitFor || (purpose && words.some((other) => other.role === "noun" || other.token.kind === "unit")));
    // "And one 10hp same speed": the speed is said, only not here.
    const isSame = !isLent && role === "feature" && own[own.indexOf(token) - 1]?.value === "same";
    const word: AskWord = { token, role: isSame || (purpose && role !== "part") ? "support" : role, head: false, lent: isLent, ...(!isLent && { phrase }), ...(isFor && { isFor }) };
    words.push(word);
    if (!isLent) phrases.set(word, phrase);
  };
  // Borrowed words go where people would have put them: sizes in front, the thing itself last.
  const names = (token: Token) => token.kind === "word";
  const front = lent.filter((token) => !names(token));
  const back = lent.filter(names);
  for (const token of front) add(token, true);
  for (const [i, token] of own.entries()) {
    // "Starter in enclosure", and not "6 in square box".
    const isInch = token.value === "in" && i > 0 && own[i - 1].kind === "number";
    if ((PARTS_PHRASES.has(token.value) && !isInch) || (i > 0 && token.at !== own[i - 1].next)) phrase++;
    if (PURPOSE.has(token.value) && words.length > front.length) purpose = true;
    add(token, false);
  }
  purpose = false;
  for (const token of back) add(token, true);
  setContainersAside(words, index, own);
  setDetailsAside(words, own);
  if (!words.some((word) => word.role === "noun")) nameByBend(words);
  if (!words.some((word) => word.role === "noun")) nameByMachine(words);
  const head = headOf(words, phrases);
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
