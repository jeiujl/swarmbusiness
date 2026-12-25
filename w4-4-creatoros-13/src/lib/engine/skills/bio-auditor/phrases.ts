import { wordSpans, words } from "../../text";
import type { Span } from "../../types";

/** A word with its place in the text, plus a plain form to compare with. */
export interface Token extends Span {
  text: string;
  /** Lower case, straight apostrophe, no invisible characters. */
  low: string;
}

export interface Phrase<Group extends string> extends Span {
  /** As listed: "wedding photographer". */
  phrase: string;
  group: Group;
  /** Position of the first and last word among the tokens, both inclusive. */
  first: number;
  last: number;
}

interface Entry<Group extends string> {
  words: readonly string[];
  phrase: string;
  group: Group;
}

/** Listed phrases by their first word, longest first. */
export type PhraseIndex<Group extends string> = ReadonlyMap<string, readonly Entry<Group>[]>;

const plainWord = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010\u2011]/g, "-");

export function tokenize(text: string): Token[] {
  return wordSpans(text).map((span) => ({ ...span, low: plainWord(span.text) }));
}

export function indexPhrases<Group extends string>(groups: Readonly<Record<Group, readonly string[]>>): PhraseIndex<Group> {
  const index = new Map<string, Entry<Group>[]>();
  for (const [group, phrases] of Object.entries(groups) as [Group, readonly string[]][]) {
    for (const phrase of phrases) {
      const parts = words(phrase).map(plainWord);
      const head = parts[0];
      if (!head) continue;
      const entries = index.get(head) ?? [];
      entries.push({ words: parts, phrase, group });
      index.set(head, entries);
    }
  }
  for (const entries of index.values()) entries.sort((a, b) => b.words.length - a.words.length);
  return index;
}

/** "tools" matches "tool", "boxes" matches "box", and "bird" matches "birds". */
function isForm(token: string, listed: string): boolean {
  return token === listed || token === `${listed}s` || token === `${listed}es` || token === `${listed}'s` || (token.length > 3 && `${token}s` === listed);
}

/** Words of one phrase sit side by side, with nothing but a space, a hyphen or an ampersand between them. */
function areNeighbours(text: string, a: Token, b: Token): boolean {
  return /^[ \-&.']{0,3}$/.test(text.slice(a.end, b.start));
}

function matchAt<Group extends string>(
  text: string,
  tokens: readonly Token[],
  at: number,
  index: PhraseIndex<Group>,
): Phrase<Group> | null {
  const low = tokens[at]!.low;
  const heads = [low, low.replace(/'s$/, ""), low.replace(/s$/, ""), low.replace(/es$/, ""), `${low}s`];
  for (const head of new Set(heads)) {
    for (const entry of index.get(head) ?? []) {
      const size = entry.words.length;
      const last = tokens[at + size - 1];
      if (!last) continue;
      const fits = entry.words.every((word, step) => {
        const token = tokens[at + step]!;
        if (step > 0 && !areNeighbours(text, tokens[at + step - 1]!, token)) return false;
        return step === size - 1 ? isForm(token.low, word) : token.low === word;
      });
      if (fits) {
        return {
          start: tokens[at]!.start,
          end: last.end,
          phrase: entry.phrase,
          group: entry.group,
          first: at,
          last: at + size - 1,
        };
      }
    }
  }
  return null;
}

/** Every listed phrase in the text, longest first, never overlapping. */
export function findPhrases<Group extends string>(
  text: string,
  tokens: readonly Token[],
  index: PhraseIndex<Group>,
): Phrase<Group>[] {
  const found: Phrase<Group>[] = [];
  for (let at = 0; at < tokens.length; at++) {
    const match = matchAt(text, tokens, at, index);
    if (!match) continue;
    found.push(match);
    at = match.last;
  }
  return found;
}

export function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

export function isInside(inner: Span, outers: readonly Span[]): boolean {
  return outers.some((outer) => overlaps(inner, outer));
}

/** Drops spans that overlap a longer one, and puts the rest in reading order. */
export function withoutOverlaps<T extends Span>(spans: readonly T[]): T[] {
  const kept: T[] = [];
  const longestFirst = [...spans].sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  for (const span of longestFirst) {
    if (!isInside(span, kept)) kept.push(span);
  }
  return kept.sort((a, b) => a.start - b.start);
}
