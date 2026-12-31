import { GROUPS, type Reading } from "@/lib/engine/amounts";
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
const ONE_GETS = /^(?:one|1|gets?|needs?|takes?|has|have|requires?|will|:|lleva|necesita)$/;
/** "What is the price per unit" multiplies nothing. */
const COSTING = /^(?:price|prices|pricing|cost|costs|rate|quote|dollars|cheaper|discount|precio)$/;
const POINTS = /^(?:the|these|those|our|my|all)$/;
/** Words that may stand between the number and the things: "3 identical drive panels". */
const BETWEEN = 3;

/** The things counted at a token, "3 identical panels": the word and where it stands. */
function groupAt(tokens: Token[], k: number): number {
  if (!tokens[k] || !isCount(tokens[k]) || tokens[k].n < 2) return -1;
  for (let i = k + 1; i <= k + BETWEEN && tokens[i]; i++) {
    if (GROUPS.has(tokens[i].value)) return i;
    if (!/^(?:word|unknown|chat)$/.test(tokens[i].kind) || PER.has(tokens[i].value)) return -1;
  }
  return -1;
}

/** "6 units", "2 rooftops". */
export function severalIn(tokens: Token[]): Several | null {
  const k = tokens.findIndex((_, i) => groupAt(tokens, i) > 0);
  if (k < 0) return null;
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
function perIn(tokens: Token[], known: Several | null): Per | null {
  for (const [i, token] of tokens.entries()) {
    // "4 QO120/floor"
    const isSlash = token.value === "/" && GROUPS.has(tokens[i + 1]?.value ?? "") && token.next === tokens[i + 1].at && i > 0;
    if (!PER.has(token.value) && !isSlash) continue;
    const isFor = tokens[i - 1]?.value === "for";
    const from = isFor ? i - 1 : i;
    let j = i + 1;
    if (tokens[j]?.value === "of") j++;
    while (POINTS.test(tokens[j]?.value ?? "")) j++;
    const group = groupAt(tokens, j) > 0 ? groupAt(tokens, j) : GROUPS.has(tokens[j]?.value ?? "") ? j : -1;
    if (group > 0) return { word: singular(tokens[group].value), from, to: group + 1, forAll: isFor || !tokens.slice(group + 1).some((other) => other.kind !== "sign") };
    const after = tokens[i + 1]?.value ?? "";
    // "Each of them needs"
    const ofThem = after === "of" && /^(?:them|these|those)$/.test(tokens[i + 2]?.value ?? "");
    if (known && ofThem && ONE_GETS.test(tokens[i + 3]?.value ?? "")) return { word: known.word, from, to: i + 3, forAll: false };
    if (known && ONE_GETS.test(after)) return { word: known.word, from, to: i + 1, forAll: false };
    if (known && isFor && (after === "" || tokens[i + 1].kind === "sign")) return { word: known.word, from, to: i + 1, forAll: true };
  }
  return null;
}

/**
 * The thing a list is for one of: "unit" for "each unit gets", "per unit:".
 * "Each gets" is about whatever was counted last, which `known` says.
 */
export function oneOf(tokens: Token[], known: Several | null): { word: string; forAll: boolean; leads: boolean } | null {
  const per = tokens.some(({ value }) => COSTING.test(value)) ? null : perIn(tokens, known);
  // The three of "3 floors, each floor gets 12" counts no goods.
  return per && { ...per, leads: !tokens.slice(0, per.from).some((token, k) => isCount(token) && groupAt(tokens, k) < 0) };
}

/** The atoms of "per panel" and "for each of the three panels", which say nothing about the goods. */
export function perPhrases(tokens: Token[]): [from: number, to: number][] {
  const per = perIn(tokens, null);
  return per ? [[tokens[per.from].at, tokens[per.to - 1].next]] : [];
}

/** What one of them gets, times all of them. */
export function forAll(reading: Reading, { n, word, spare }: Several): Reading {
  if (reading.qty === null || reading.how) return reading;
  return { ...reading, qty: reading.qty * (n + (spare ? 1 : 0)), how: `${n} ${word}s${spare ? " and a spare" : ""} with ${reading.qty} each` };
}

/** "Plus 6 spares", "+ 2 extra": how many more they want of what was just asked for. */
export function moreIn(tokens: Token[]): number | null {
  const said = tokens.map(({ value }) => value).join(" ");
  return /^\S+ (?:more )?(?:spares?|extras?)(?: ones?)?\W*$/.test(said) && isCount(tokens[0]) ? tokens[0].n : null;
}

export const withSpares = (reading: Reading, spare: number): Reading =>
  reading.qty === null || reading.how ? reading : { ...reading, qty: reading.qty + spare, how: `${reading.qty} and ${spare} spare` };

/** The 6 of "and another 6 for Elm": a count with a place to go and no goods. */
export function strayIn(tokens: Token[]): number | null {
  const at = tokens.findIndex(isCount);
  const nothing = at >= 0 && tokens.every((token, i) => i === at || !(tells(token) || isCount(token)));
  return nothing && /^(?:for|to|at|para)$/.test(tokens[at + 1]?.value ?? "") ? tokens[at].n : null;
}
