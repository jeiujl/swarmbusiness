import { bareName, isPluralName } from "../../brief";
import { labelFor, type Material } from "../../brief/material";
import { capitalize, countWords, findSlots, sentences } from "../../text";
import type { ContentBrief, SlideRole } from "../../types";
import type { Scene } from "../reel-scriptwriter/lines";

export const MAX_HEADLINE_WORDS = 8;
export const MAX_BODY_WORDS = 30;

/** What a slide is about. It decides the picture, and why somebody swipes to it. */
export type About =
  | "cover"
  /** Why you'd know: a count, or years of doing it. */
  | "record"
  | "claim"
  | "test"
  | "method"
  | "found"
  | "stakes"
  | "verdict"
  | "step"
  /** Something only the creator can fill in. */
  | "gap"
  | "recap"
  | "ask";

export interface Draft {
  about: About;
  role: SlideRole;
  headline: string;
  body: string;
  /** How it reads in the checklist, a line at a time. */
  keep?: string[];
  /** A picture that only suits this slide. */
  picture?: string;
}

export interface Deck extends Scene {
  m: Material;
  /** As typed, for the parts nobody could make a sentence of. */
  typed: ContentBrief;
}

export const bare = (text: string) => text.trim().replace(/[.\s]+$/, "");

export const fitsHeadline = (text: string) => countWords(text) > 0 && countWords(text) <= MAX_HEADLINE_WORDS;

export const hasGap = (text: string) => findSlots(text).length > 0;

/** Whole sentences only, as many as fit. */
export function fitBody(text: string): string {
  let kept = "";
  for (const { text: line } of sentences(text)) {
    const longer = `${kept} ${line}`.trim();
    if (countWords(longer) > MAX_BODY_WORDS) break;
    kept = longer;
  }
  return kept;
}

/** One of three ways of saying it, a different one each take. */
export function byTake<T>(options: readonly T[], take: number): T {
  return options[take % options.length]!;
}

/** What to call the subject on a slide: "Whole roast chicken". Null when it won't shorten. */
export function subjectOf(m: Material): string | null {
  const label = labelFor(m)?.replace(/ (?:everyone|everybody|people|nobody|someone|somebody)$/i, "");
  return label && countWords(label) <= 5 ? capitalize(bareName(label)) : null;
}

/** "What {it costs|they cost}" for one planner or a drawer full of glasses. */
export function countAs(text: string, name: string | null): string {
  const isPlural = name !== null && isPluralName(name);
  return text.replace(/\{([^|{}]+)\|([^|{}]+)\}/g, (_, one: string, many: string) => (isPlural ? many : one));
}

export const isFormal = ({ m }: Deck) => m.speaker.formal || m.speaker.style === "flowing";
