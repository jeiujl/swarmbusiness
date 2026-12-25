import type { ASK_VERBS } from "../../lexicons/bio";
import type { BioInput, Span } from "../../types";
import type { Token } from "./phrases";

/** Something found in the bio, with its exact place. */
export interface Found extends Span {
  text: string;
}

export interface TopicFound extends Found {
  lane: string;
  /** `listed`: a word people search for. `broad`: fits any bio. `rare`: a word we don't know, so probably a specific one. */
  kind: "listed" | "broad" | "rare";
  /** True when the word stands alone, as in "Travel | Food | #coffee". */
  isLabel: boolean;
}

export interface RoleFound extends Found {
  lane: string;
  /** True when a word in front narrows it: "indie folk band". */
  narrowed: boolean;
}

export interface FillerFound extends Found {
  /** `stock`: could be anyone. `label`: a trait. `liking`: a fondness. `generic`: a job title everyone has. */
  kind: "stock" | "label" | "liking" | "generic";
}

export interface NumberFound extends Found {
  /**
   * `done`: work behind you. `made`: something you make, with what it costs or who it feeds.
   * `life`: true, but about home. `promise`: what a visitor gets. `loose`: attached to nothing.
   */
  kind: "done" | "made" | "life" | "promise" | "loose";
}

export interface AudienceFound extends Found {
  /** `named`: a group you'd recognise. `big`: "women". `hint`: "family dentist". `you`: only "you". `wide`: everyone. */
  kind: "named" | "big" | "hint" | "you" | "wide";
}

export interface GainFound extends Found {
  /** `clear`: you could picture it. `offer`: a thing on the shelf. `vague`: "grow", "level up". */
  kind: "clear" | "offer" | "vague";
}

export type AskWay = keyof typeof ASK_VERBS;

export interface AskFound extends Found {
  way: AskWay | "pointer" | "contact";
  /** What's on the other side, as written, or "" when the bio doesn't say. */
  promise: string;
  brandsOnly: boolean;
}

export interface ProofFound extends Found {
  /** `streak`: a result with a date on it: "No split tomato since June". */
  kind: "credential" | "streak" | "praise" | "work";
}

export interface BioRead {
  input: BioInput;
  /** The bio as typed. Every span points into it. */
  text: string;
  /** Same length as `text`, with emoji, gaps, links and handles blanked out. */
  plain: string;
  tokens: Token[];
  segments: Found[];
  emoji: Found[];
  slots: Span[];
  contacts: Found[];
  hashtags: Found[];
  /** Typed in lookalike letters that search and screen readers can't read. */
  isFancy: boolean;
  /** Mostly not in English, so the checks are guessing. */
  isForeign: boolean;
  filler: FillerFound[];
  topics: TopicFound[];
  roles: RoleFound[];
  /** "I test AI tools", "Teaching beginners to knit". */
  work: Found[];
  personal: Found[];
  numbers: NumberFound[];
  proofs: ProofFound[];
  places: Found[];
  audience: AudienceFound[];
  gains: GainFound[];
  asks: AskFound[];
  /** Topics and jobs named in the bold name field. */
  nameField: Found[];
}

export const spanOf = (text: string, { start, end }: Span): Found => ({ start, end, text: text.slice(start, end) });

/** Like `spanOf`, without the spaces at either end. */
export function trimmedSpan(text: string, start: number, end: number): Found {
  const raw = text.slice(start, end);
  const from = start + (raw.length - raw.trimStart().length);
  return spanOf(text, { start: from, end: from + raw.trim().length });
}

export function matches(text: string, pattern: RegExp): Found[] {
  return Array.from(text.matchAll(pattern), (match) => spanOf(text, { start: match.index, end: match.index + match[0].length }));
}

/** Matches of a pattern whose first group is the character in front of it, which isn't part of the find. */
export function matchesAfter(plain: string, text: string, pattern: RegExp): Found[] {
  return Array.from(plain.matchAll(pattern), (match) => {
    const start = match.index + match[1]!.length;
    return spanOf(text, { start, end: start + match[2]!.length });
  });
}

export function segmentAt(segments: readonly Found[], at: number): Found | undefined {
  return segments.find((segment) => at >= segment.start && at < segment.end);
}

/** Index of the last word before the thought ends or the limit is reached. */
export function endOfClause(plain: string, tokens: readonly Token[], from: number, limit: number): number {
  let at = from;
  while (at + 1 < tokens.length && at - from < limit) {
    if (!/^[+%]?[ '&/-]{1,3}$/.test(plain.slice(tokens[at]!.end, tokens[at + 1]!.start))) break;
    at++;
  }
  return at;
}
