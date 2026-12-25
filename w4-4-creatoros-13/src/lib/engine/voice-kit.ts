import { clamp } from "./text";
import type { PhraseRole, ToneAxisId, VoiceProfile } from "./types";

/**
 * How the writers borrow a creator's voice. Every skill that writes copy goes
 * through here, so "sounds like them" means the same thing everywhere.
 */

/** The creator's setting for one tone axis, 0 to 100. 50 when there is no profile. */
export function toneOf(voice: VoiceProfile | undefined, axis: ToneAxisId): number {
  const found = voice?.tone.find((item) => item.id === axis);
  return found ? clamp(found.value) : 50;
}

/**
 * The creator's own words for a moment in a script: how they open, how they
 * turn, how they land it. Null when they have no habit there. Never substitute
 * someone else's catchphrase for a null.
 */
export function phraseFor(voice: VoiceProfile | undefined, role: PhraseRole, index = 0): string | null {
  const matches = voice?.phrases.filter((phrase) => phrase.role === role) ?? [];
  return matches.length > 0 ? matches[index % matches.length]!.text : null;
}

const NEGATIVES: readonly (readonly [RegExp, string])[] = [
  [/\bcan ?not\b/gi, "can't"],
  [/\bwill not\b/gi, "won't"],
  [/\b(do|does|did|is|are|was|were|has|have|had|could|would|should) not\b/gi, "$1n't"],
];

// "It is" only shortens when more of the sentence follows: "because it is." stays.
const PRONOUNS: readonly (readonly [RegExp, string])[] = [
  [/\b(it|that|there|here|what|who|he|she) is(?= [a-z\d])/gi, "$1's"],
  [/\bI am(?= [a-z\d])/g, "I'm"],
  [/\b(you|we|they) are(?= [a-z\d])/gi, "$1're"],
  [/\b(I|you|we|they|it|that) will(?= [a-z])/gi, "$1'll"],
];

/** "do not" becomes "don't". */
export function contract(text: string): string {
  return [...NEGATIVES, ...PRONOUNS].reduce((result, [pattern, short]) => result.replace(pattern, short), text);
}

const EXPANSIONS: readonly (readonly [RegExp, string])[] = [
  [/\bcan't\b/gi, "cannot"],
  [/\bwon't\b/gi, "will not"],
  [/\b(do|does|did|is|are|was|were|has|have|had|could|would|should)n't\b/gi, "$1 not"],
  [/\b(it|that|there|here|what)'s\b(?! (?:been|got|had)\b)/gi, "$1 is"],
  [/\bI'm\b/g, "I am"],
  [/\b(you|we|they)'re\b/gi, "$1 are"],
  [/\b(I|you|we|they|it)'ll\b/gi, "$1 will"],
  [/\b(I|you|we|they)'ve\b/gi, "$1 have"],
];

/** "don't" becomes "do not". */
export function expand(text: string): string {
  return EXPANSIONS.reduce((result, [pattern, long]) => result.replace(pattern, long), text);
}

/** Matches contractions to the creator: on for most people, off for formal ones. */
export function inVoice(text: string, voice: VoiceProfile | undefined): string {
  return toneOf(voice, "casual") >= 35 ? contract(text) : expand(text);
}
