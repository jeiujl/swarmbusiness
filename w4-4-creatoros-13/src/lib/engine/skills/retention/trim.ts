import { readShape } from "../../brief/shape";
import { isVerb } from "../../brief/verbs";
import { INNER_FILLERS } from "../../lexicons/retention";
import { capitalize, countWords, sum, unstop } from "../../text";
import { clausesOf, joinClauses, standsAlone, withoutLead, type Clause, type IsOwnPhrase } from "./clauses";
import { bare, figuresOf, tidy } from "./script";

export interface Trimmed {
  text: string;
  /** The words that went, as typed, for the reason next to the cut. */
  removed: string[];
}

export interface Speech {
  isPunctuated: boolean;
  isOwnPhrase: IsOwnPhrase;
}

/** "11 of them were", once "them" has just been said. */
const OF_THEM = /^(.*\b(?:them|they|these|those)\b.*\b(?:\d+|half|most|some|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)) of them(?= (?:were|are|was|is|had|have|said|did|came|went|got)\b)/i;

/** "What I did with Biscuit, my sister's terrier, is I recorded the doorbell" to "With Biscuit, my sister's terrier, I recorded the doorbell". */
const ROUND_THE_HOUSES = /^(?:so |and )?what (?:i|we) did (with|for|to|about|on) (.{2,60}?),? (?:is|was),? (?:that )?(?=(?:i|we) )/i;

/** Takes out the words nobody would miss and leaves the rest exactly as it was said. */
export function trimFiller(text: string, { isPunctuated, isOwnPhrase }: Speech): Trimmed {
  const direct = isOwnPhrase(text) ? text : text.replace(ROUND_THE_HOUSES, (_, link: string, who: string) => `${capitalize(link.toLowerCase())} ${who}, `);
  const rest = withoutLead(direct, isOwnPhrase);
  const lead = direct.slice(0, direct.length - rest.length);
  const removed = direct !== text ? ["what I did was"] : rest === text ? [] : [unstop(lead).replace(/,$/, "")];
  let kept = rest;
  for (const [pattern, left] of INNER_FILLERS) {
    kept = kept.replace(pattern, (...found) => {
      const groups = found as [string, ...unknown[]];
      const put = left.replace("$1", typeof groups[1] === "string" ? groups[1] : "");
      const gone = groups[0].startsWith(put) ? groups[0].slice(put.length) : groups[0].replace(new RegExp(`^${put.trim()}`), "");
      removed.push(gone.replace(/^[\s,]+|[\s,]+$/g, ""));
      return put;
    });
  }
  const shorter = kept.replace(OF_THEM, "$1");
  if (shorter !== kept) removed.push("of them");
  return removed.length === 0 ? { text, removed } : { text: tidy(shorter, isPunctuated), removed: removed.filter(Boolean) };
}

/* ---------------------------- Cutting the middle ----------------------- */

const ASIDE = /^(?:just|only|obviously|of course|well|or at least|i think|i guess|i suppose|as you can see|which is|weirdly|funnily enough|to be fair|admittedly) \S+(?: \S+){0,5}$/;

/** "I made up a bakery, just a pretend one, because…": the middle says what the start already said. */
export function withoutAside(text: string): Trimmed {
  const clauses = clausesOf(text);
  const at = clauses.findIndex((clause, index) => {
    const isBetween = index > 0 && index < clauses.length - 1 && /^,/.test(clause.joint);
    return isBetween && ASIDE.test(bare(clause.joint + clause.text)) && figuresOf(clause.text).length === 0 && !/\p{Lu}/u.test(clause.text);
  });
  if (at < 0) return { text, removed: [] };
  return { text: joinClauses(clauses.filter((_, index) => index !== at)), removed: [clauses[at]!.text.trim()] };
}

/** "I signed up and I made up a bakery" only needs one "I". */
export function withoutSecondSubject(text: string): string {
  const match = /^((?:I|We|You|They|He|She)\b[^,.;]{3,60}?) and (I|we|you|they|he|she) (?!was\b|were\b|am\b|are\b|is\b|'|will\b|can\b|could\b|would\b|have\b|had\b)(\p{L}+)/u.exec(text);
  if (!match || match[1]!.split(" ")[0]!.toLowerCase() !== match[2]!.toLowerCase()) return text;
  return `${match[1]} and ${match[3]}${text.slice(match[0].length)}`;
}

/* ---------------------------- Splitting -------------------------------- */

const SUBORDINATE = /^(?:(?:and|but|so) )?(?:when|if|while|because|although|though|since|after|before|as|once|until|unless|every time|the first time|whenever|by the time)\b/i;

/** Can finish on a full stop: a statement, an order, or "If you're tired, stop." */
function isComplete(text: string): boolean {
  const said = unstop(text);
  if (/^to /i.test(said)) return false;
  if (/^(?:(?:and|but|so) )?what .+ (?:is|was) .+/i.test(said)) return true;
  if (!SUBORDINATE.test(said)) {
    const direct = said.replace(/^(?:and|but|so|then) /i, "").replace(/^(?:next (?:week|time|month)|this (?:week|weekend)|tomorrow|tonight|after that|otherwise),? /i, "");
    if (standsAlone(direct) || /^do (?:one|two|three|\d+|a|an|the|it|this|that|some|your|more|less|not)\b/i.test(direct)) return true;
    if (readShape(direct.charAt(0).toLowerCase() + direct.slice(1)).shape === "order") return true;
    // "With Biscuit, my sister's terrier, I recorded the doorbell" says its sentence after the introduction.
    return /^(?:with|for|after|before|in|on|at|by|to|from|instead of|without)\b/i.test(direct) && clausesOf(direct).slice(1).some((clause) => standsAlone(clause.text));
  }
  if (/^every time\b/i.test(said) && standsAlone(said)) return true;
  const main = clausesOf(said).slice(1);
  return main.some((clause) => /^,/.test(clause.joint) && isComplete(clause.text));
}

/** What the next sentence starts with once the joint in front of it is gone. Null when it can't start there. */
function startAfter(joint: string, rest: string): string | null {
  const word = bare(joint);
  if (word === "but" || word === "but then") return `But ${rest}`;
  if (word === "so") return `So ${rest}`;
  if (word === "then" || word === "and then") return `Then ${rest}`;
  if (word === "which") {
    const verb = rest.split(" ")[0] ?? "";
    return /^(?:is|was|means|has|had|will|can)$/i.test(verb) || isVerb(verb, "s") || isVerb(verb, "past") ? `That ${rest}` : null;
  }
  if (word === "when") return /^what\b/i.test(rest) ? rest : null;
  return /^(?:|and|and also|and so|because|plus)$/.test(word) ? rest : null;
}

interface Break {
  at: number;
  start: string;
}

function breaksIn(clauses: readonly Clause[]): Break[] {
  return clauses.flatMap((clause, at): Break[] => {
    if (at === 0) return [];
    const rest = joinClauses([{ joint: "", text: clause.text }, ...clauses.slice(at + 1)]);
    const start = startAfter(clause.joint, rest);
    return start && countWords(clause.text) >= 2 && isComplete(start) ? [{ at, start }] : [];
  });
}

/** "Pick four lifts, write down what you did" was half a list. On its own it wants a full stop in the middle. */
const countSplices = (piece: string) =>
  clausesOf(piece).filter((clause, at, all) => at > 0 && bare(clause.joint) === "" && isComplete(clause.text) && isComplete(all[at - 1]!.text)).length;

/** Every way to pick from a handful of breaks. */
function choices<T>(items: readonly T[]): T[][] {
  const all: T[][] = [[]];
  for (const item of items.slice(0, 8)) all.push(...all.map((chosen) => [...chosen, item]));
  return all;
}

/** Splits a run-on where the speaker would breathe. The same words, minus an "and" or a "because". */
export function splitRunOn(text: string, target: number): string[] {
  const clauses = clausesOf(text);
  const breaks = breaksIn(clauses);
  if (breaks.length === 0) return [text];
  const options = choices(breaks).map((chosen) => {
    const pieces = [joinClauses(clauses.slice(0, chosen[0]?.at ?? clauses.length))];
    chosen.forEach(({ at, start }, index) => {
      const until = chosen[index + 1]?.at ?? clauses.length;
      const whole = joinClauses([{ joint: "", text: clauses[at]!.text }, ...clauses.slice(at + 1)]);
      const own = joinClauses([{ joint: "", text: clauses[at]!.text }, ...clauses.slice(at + 1, until)]);
      pieces.push(start.slice(0, start.length - whole.length) + own);
    });
    return pieces;
  });
  const fair = options.filter((pieces) => pieces.every(isComplete) && pieces.every((piece) => countWords(piece) >= 3));
  const longest = (pieces: readonly string[]) => Math.max(...pieces.map(countWords));
  const inAll = (pieces: readonly string[]) => sum(pieces.map(countWords));
  const splices = (pieces: readonly string[]) => (pieces.length < 2 ? 0 : sum(pieces.map(countSplices)));
  // Fewest breaks first, then fewest words: a split at "because" says the same with one word less.
  const [best] = [...fair].sort(
    (a, b) =>
      Math.max(longest(a), target) - Math.max(longest(b), target) ||
      splices(a) - splices(b) ||
      a.length - b.length ||
      inAll(a) - inAll(b),
  );
  if (!best || best.length < 2) return [text];
  return best.map((piece) => tidy(capitalize(piece), true));
}
