import type { Token } from "@/lib/engine/tokens";
import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { unitOf, type Unit } from "@/lib/engine/units";

/** Finds the price a line names: "@ 4.10", "4.10 ea", "need to be at 95/roll", "paid 11 last time". */

export interface Price {
  value: number;
  /** What it is for: a foot, a roll, a thousand. Null when they did not say. */
  per: Unit | null;
  /** Atoms it was read from. */
  used: [from: number, to: number];
}

/** What stands in front of a price. Longer ways of saying it come first. */
const CUES = [
  "need to be at", "needs to be at", "need to be around", "have to be at", "has to be at", "gotta be at", "need to hit", "need to be",
  "you had it at", "you had them at", "you had these at", "had them at", "had it at", "has them at", "has it at", "have them at", "have it at",
  "got them for", "got it for", "getting them for", "getting it for", "quoted me", "quoted us", "quoted at", "quoted",
  "we paid", "i paid", "last paid", "paid", "last price", "last time was", "was paying", "been paying", "paying",
  "if you can do", "if you could do", "if you can hit", "if you can meet", "if you can get to", "you were at",
  "target price", "target", "price of", "unit price", "price", "our cost", "beat", "match", "at or under", "under", "not to exceed", "max", "around", "about", "at", "for",
  "me los dejo en", "me lo dejo en", "nos los dejo en", "me los dejaron en", "me lo dejaron en", "los dejaste en", "precio de", "pagamos", "pague", "a como", "en",
].map((cue) => cue.split(" "));
/** A lone "at" or "about" is no sign of money unless the figure looks like money. */
const WEAK_CUES = new Set(["around", "about", "at", "under", "max", "match", "price", "quoted", "for", "en"]);
const AFTERWARDS = /^(?:last|time|before|previously|now|then|or|better|less|max|tops|this|week|month|order|from|you|guys|them|other|graybar|elsewhere|today|la|ultima|vez|cada|uno)$/;
/** Money for the whole order, or for something that is not a part. */
const NOT_A_LINE = /^(?:total|budget|freight|shipping|minimum|credit|invoice|balance|limit|subtotal|tax|deposit|order)$/;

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
    return { start: mine ? start - 1 : start, weak: cue.length === 1 && WEAK_CUES.has(cue[0]), words: cue.join(" ") };
  }
  return null;
}

const amount = (text: string) => Number(text.replaceAll(",", ""));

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
    const last = next >= to || /^[,;|]$/.test(atoms[next].text);
    const closing = looksLikeMoney && last && at > from + 1;
    if (!sure && !likely && !closing) continue;

    let end = next;
    while (end < to && AFTERWARDS.test(atoms[end].text) && atoms[end].gap <= SPACED) end++;
    const around = atoms.slice(Math.max(from, start - 4), Math.min(to, end + 3));
    if (around.some((a) => NOT_A_LINE.test(a.text)) && !/^(?:last|unit)$/.test(atoms[start - 1]?.text ?? "") && per === null) continue;
    prices.push({ value: cents ? value / 100 : value, per, used: [cue && (!cue.weak || likely) ? cue.start : start, end] });
    at = end - 1;
  }
  return prices;
}

function span(from: number, to: number): number[] {
  return Array.from({ length: to - from }, (_, i) => from + i);
}
