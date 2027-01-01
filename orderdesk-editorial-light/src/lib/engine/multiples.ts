import { GIVES, groupAt, GROUPS, type Reading } from "@/lib/engine/amounts";
import type { Token } from "@/lib/engine/tokens";
import { isCount, tells } from "@/lib/engine/traits";
import { singular } from "@/lib/engine/words";

/**
 * Lists that hold for one of several: "We are roughing 6 units. Each unit gets
 * 4 receptacles", "2 rooftops, per rooftop:", "that is per floor, 3 floors".
 */

export interface Several {
  n: number;
  /** "unit", in the singular. */
  word: string;
  /** The atom of the number, to know the words again. */
  at: number;
  /** "Plus one spare set". */
  spare: boolean;
}

const PER = new Set(["each", "every", "per", "cada", "por"]);
/** What follows "each" when it stands for one of the things just counted: "each gets", "each one needs". */
const ONE_GETS = /^(?:one|1|una?|uno|gets?|needs?|takes?|has|have|requires?|will|should|with|w|:|llevan?|necesitan?)$/;
/** What people put together out of parts: "4 kits, each with:", "3 sets of the following:". */
const MADE_UP = "(kit|set|assembl|package|bundle|skid|crate)";
const PLURAL = "(?:s|y|ies)?";
const KITS = new RegExp(`(?<![\\w./-])(\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve) (?:complete |full |identical |matching |of these ){0,2}${MADE_UP}${PLURAL}\\b`);
const OF_A_KIT = new RegExp(`\\b(?:each|per|every) ${MADE_UP}${PLURAL}\\b`);
const MADE_OF =
  /^\W{0,3}(?:please |to |that |which )?(?:(?:and )?each (?:(?:one )?(?:will |should )?(?:with|of|has|have|having|gets?|needs?|contain\w{0,3}|consist\w{0,3} of|includ\w{1,3}|made (?:up )?of)\b|:)|(?:each )?(?:consist\w{0,3} of|contain\w{0,3}|includ\w{1,3}|made (?:up )?of|with the following|as follows|of (?:the following|these|this|everything (?:below|here)|what'?s below|the below|the items? below|all (?:of )?(?:this|these|the below))))\b/;
const SAID: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };

const UNLESS_NOTED = new RegExp(
  String.raw`(?<![\w./-])(?:(?:one|1|an?) set of )?(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|twelve) ?(?:pcs?\.?|pieces?|ea\.?|each|apiece|of (?:each|everything|all))?(?: each| ea\.?| apiece)?,? ?\(?(?:unless|except (?:where|as)|if not)(?: \w+){0,2} (?:noted|stated|listed|specified|shown|marked|said|indicated|written)\b[^\n]{0,20}$`,
);
/** "Fuses for the MCC, one set of three each unless noted:" holds for every row below that has no count of its own. */
export function countUnlessNoted(said: string): number | null {
  const found = UNLESS_NOTED.exec(said);
  return found && (SAID[found[1]] ?? (found[1] === "one" ? 1 : Number(found[1])));
}

/** "Each kit has", somewhere in the text. */
export const speaksOfKits = (text: string): boolean => OF_A_KIT.test(text);

/** How many kits some words speak of, where they say so, and whether what comes next is for one of them. */
export function kitsIn(said: string): { word: string; n: number | null; index: number; forOne: boolean } | null {
  const [some, one] = [KITS.exec(said), OF_A_KIT.exec(said)];
  const stem = some?.[2] ?? one?.[1];
  if (stem === undefined || (some && one && some[2] !== one[1])) return null;
  const n = some ? (SAID[some[1]] ?? Number(some[1])) : null;
  if (n !== null && n < 2) return null;
  const forOne = one !== null || (some !== null && MADE_OF.test(said.slice(some.index + some[0].length)));
  return { word: stem === "assembl" ? "assembly" : stem, n, index: some?.index ?? 0, forOne };
}

/** "What is the price per unit" multiplies nothing. */
const COSTING = /^(?:price|prices|pricing|cost|costs|rate|quote|dollars|cheaper|discount|precio)$/;
const POINTS = /^(?:the|these|those|our|my|all)$/;

/** "14 units, so 14 of each plus 2 spares of each": what all of them come to, and what goes on top. */
const isForAll = (tokens: Token[], k: number, n: number): boolean =>
  /^(?:spares?|extras?)$/.test(tokens[k]?.value ?? "") ||
  (tokens[k] !== undefined && isCount(tokens[k]) && (tokens[k].n === n || tokens.slice(Math.max(0, k - 3), k).some(({ value }) => value === "so" || value === "total")));

/** "6 units", "2 rooftops". */
export function severalIn(tokens: Token[]): Several | null {
  const k = tokens.findIndex((_, i) => groupAt(tokens, i) > 0);
  if (k < 0) return null;
  // "3 buildings, 4 floors each": twelve floors.
  const inner = tokens.findIndex((_, i) => i > groupAt(tokens, k) && groupAt(tokens, i) > 0);
  const within = inner > 0 ? groupAt(tokens, inner) : -1;
  if (within > 0 && /^(?:each|apiece|per)$/.test(tokens[within + 1]?.value ?? "")) return { n: tokens[k].n * tokens[inner].n, word: singular(tokens[within].value), at: tokens[inner].at, spare: false };
  return { n: tokens[k].n, word: singular(tokens[groupAt(tokens, k)].value), at: tokens[k].at, spare: false };
}

/** "Plus one spare set", "and a spare": all that some words say. The "plus" may have parted them from the rest. */
export const sparesIn = (tokens: Token[]): boolean =>
  /(?:^|\b(?:plus|and|\+) )(?:an?|one|1) (?:full |complete |extra )?(?:spare|extra)(?: (?:set|kit|round))?(?: of (?:each|everything|all))?\W*$/.test(tokens.map(({ value }) => value).join(" "));

interface Per {
  /** "panel" for "per panel". */
  word: string;
  /** Tokens of the phrase. */
  from: number;
  to: number;
  /** It holds for all that was counted before it: "for each of the three panels", "12 of these and 2 of those per floor". */
  forAll: boolean;
}

/** "Per panel", "for each of the three panels", "each gets" when `known` was counted before. */
function perIn(tokens: Token[], known: Several | null, beside: boolean): Per | null {
  for (const [i, token] of tokens.entries()) {
    // "4 QO120/floor"
    const isSlash = token.value === "/" && GROUPS.has(tokens[i + 1]?.value ?? "") && token.next === tokens[i + 1].at && i > 0;
    if (!PER.has(token.value) && !isSlash) continue;
    if (known && tokens[i - 1]?.value === "of" && isForAll(tokens, i - 2, known.n)) continue;
    const isFor = tokens[i - 1]?.value === "for";
    const from = isFor ? i - 1 : i;
    let j = i + 1;
    if (tokens[j]?.value === "of") j++;
    while (POINTS.test(tokens[j]?.value ?? "")) j++;
    // "Get 2 each, office gets 3": the office is the next thing they speak of.
    const apart = tokens[j] !== undefined && tokens[j - 1].next !== tokens[j].at;
    const group = apart ? -1 : groupAt(tokens, j) > 0 ? groupAt(tokens, j) : GROUPS.has(tokens[j]?.value ?? "") ? j : -1;
    if (group > 0) {
      // "4 QO120 and 2 QO230 per unit, 6 units": how many there are says nothing new about the goods.
      const rest = tokens.slice(group + 1);
      const counted = rest.findIndex((_, r) => groupAt(rest, r) > 0);
      const ends = rest.every(({ kind }, r) => kind === "sign" || (counted >= 0 && r >= counted && r <= groupAt(rest, counted)));
      return { word: singular(tokens[group].value), from, to: group + 1, forAll: isFor || ends };
    }
    const after = tokens[i + 1]?.value ?? "";
    // "Each of them needs"
    const ofThem = after === "of" && /^(?:them|these|those)$/.test(tokens[i + 2]?.value ?? "");
    if (known && ofThem && ONE_GETS.test(tokens[i + 3]?.value ?? "")) return { word: known.word, from, to: i + 3, forAll: false };
    if (known && ONE_GETS.test(after)) return { word: known.word, from, to: i + 1, forAll: false };
    const ends = after === "" || tokens[i + 1].kind === "sign" || token.next !== tokens[i + 1].at || (tokens[i + 1].value === "for" && groupAt(tokens, i + 2) > 0);
    // "4 floors with 12 QO120 on each", "7 classrooms get 2 QO120 each". Behind a bare count, "each" is for several goods.
    const counted = tokens.slice(0, Math.max(0, i - 1)).some((other, k) => isCount(other) && groupAt(tokens, k) < 0);
    const isWhere = isFor || /^(?:on|in|at|to)$/.test(tokens[i - 1]?.value ?? "") || (i > 0 && (counted || !isCount(tokens[i - 1])) && tokens[i - 1].kind !== "unit" && beside);
    if (known && ends && isWhere) return { word: known.word, from, to: i + 1, forAll: true };
  }
  return null;
}

/**
 * The thing a list is for one of: "unit" for "each unit gets", "per unit:".
 * "Each gets" is about whatever was counted last, which `known` says. `beside`
 * is true when that was in the same sentence, so that a mere "each" points at it.
 */
export function oneOf(tokens: Token[], known: Several | null, beside = false): { word: string; forAll: boolean; leads: boolean } | null {
  const per = tokens.some(({ value }) => COSTING.test(value)) ? null : perIn(tokens, known, beside);
  // The three of "3 floors, each floor gets 12" counts no goods.
  return per && { ...per, leads: !tokens.slice(0, per.from).some((token, k) => isCount(token) && groupAt(tokens, k) < 0) };
}

/** The atoms of "per panel" and "for each of the three panels", which say nothing about the goods. */
export function perPhrases(tokens: Token[]): [from: number, to: number][] {
  const per = perIn(tokens, null, false);
  const sharers = sharersIn(tokens);
  return [...(per ? [[tokens[per.from].at, tokens[per.to - 1].next] as [number, number]] : []), ...(sharers ? [sharers] : [])];
}

/** "14 units at the complex, each one needs a 35/5 cap": who gets them, up to the verb. */
function sharersIn(tokens: Token[]): [from: number, to: number] | null {
  const k = tokens.findIndex((_, i) => groupAt(tokens, i) >= 0);
  if (k < 0) return null;
  const each = tokens.findIndex(({ value }, i) => i > k && PER.has(value));
  const verb = each < 0 ? -1 : tokens.findIndex(({ value }, i) => i > each && i <= each + 3 && GIVES.test(value));
  return verb < 0 || tokens.slice(k + 1, verb).some(({ kind }) => kind === "part" || kind === "fact") ? null : [tokens[k].at, tokens[verb].next];
}

/** What one of them gets, times all of them. */
export function forAll(reading: Reading, { n, word, spare }: Several): Reading {
  if (reading.qty === null || reading.how) return reading;
  if (reading.whole !== undefined) {
    // "10 units, 2 each, 25 total": their sum counts, unless it is no sum of these.
    const worked = reading.whole * n;
    const fits = worked === 0 || (reading.qty >= worked && reading.qty <= worked * 1.1);
    return fits ? reading : { ...reading, ask: `They wrote ${n} ${word}s with ${reading.whole} each, which makes ${worked}, and ${reading.qty} in all. Which one is it?` };
  }
  return { ...reading, qty: reading.qty * (n + (spare ? 1 : 0)), how: `${n} ${word}s${spare ? " and a spare" : ""} with ${reading.qty} each` };
}

/** "Plus 6 spares", "+ 2 extra": how many more they want of what was just asked for. */
export function moreIn(tokens: Token[]): number | null {
  const said = tokens.map(({ value }) => value).join(" ");
  if (/^an? (?:spare|extra)(?: one)? (?:of|for) each\W*$/.test(said)) return 1;
  return /^\S+ (?:more )?(?:spares?|extras?)(?: ones?)?(?: (?:of|for) each)?\W*$/.test(said) && isCount(tokens[0]) ? tokens[0].n : null;
}

/** "2 spares of each" is for everything they just asked for. */
export const isOfEach = (tokens: Token[]): boolean => tokens.some(({ value }) => value === "each");

export const withSpares = (reading: Reading, spare: number): Reading =>
  reading.qty === null ? reading : { ...reading, qty: reading.qty + spare, how: `${reading.how ?? reading.qty} and ${spare} spare` };

/** The 6 of "and another 6 for Elm": a count with a place to go and no goods. */
export function strayIn(tokens: Token[]): number | null {
  const at = tokens.findIndex(isCount);
  const nothing = at >= 0 && tokens.every((token, i) => i === at || !(tells(token) || isCount(token)));
  return nothing && /^(?:for|to|at|para)$/.test(tokens[at + 1]?.value ?? "") ? tokens[at].n : null;
}
