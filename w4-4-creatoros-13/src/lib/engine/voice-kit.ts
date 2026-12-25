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

/* ---------------------------- Contractions ----------------------------- */

const AUXILIARY = "do|does|did|is|are|was|were|has|have|had|could|would|should|must|might|need";
/** Forms that follow "have" or "had", so "I have been" shortens and "I have mixed feelings" doesn't. */
const PARTICIPLE =
  "been|done|gone|got|had|made|seen|taken|given|heard|found|kept|left|lost|learned|learnt|read|written|built|spent|bought|brought|thought|told|tried|tested|used|started|stopped|worked|become|come|begun|grown|happened|never|always|already";

/** After these words the verb carries the stress: "better than it is on Tuesday" can't shorten. */
const STRESSED_BEFORE = /\b(?:than|as|where|wherever|what|whatever|who|whoever|how(?: \w+)?)\s$/i;

/** "DO NOT" and "do NOT" are shouted on purpose. */
function isShouted(text: string): boolean {
  return /\b[A-Z]{2,}\b/.test(text) || (text.length > 2 && text === text.toUpperCase());
}

/** Uses the apostrophe the text already uses. */
function apostropheOf(text: string): string {
  return text.includes("\u2019") && !text.includes("'") ? "\u2019" : "'";
}

/** "do not" becomes "don't". */
export function contract(text: string): string {
  const mark = apostropheOf(text);
  const shorten = (pattern: RegExp, ending: string) => (input: string) =>
    input.replace(pattern, (whole: string, subject: string, offset: number) => {
      if (isShouted(whole) || STRESSED_BEFORE.test(input.slice(0, offset))) return whole;
      return `${subject}${mark}${ending}`;
    });
  const negative = (input: string) =>
    input
      .replace(/\b(c)an ?not\b/gi, (whole, c: string) => (isShouted(whole) ? whole : `${c}an${mark}t`))
      .replace(/\b(w)ill not\b/gi, (whole, w: string) => (isShouted(whole) ? whole : `${w}on${mark}t`))
      .replace(new RegExp(`\\b(${AUXILIARY.replace("|might|need", "")}) not\\b`, "gi"), (whole, verb: string) =>
        isShouted(whole) ? whole : `${verb}n${mark}t`,
      );

  // "It is" only shortens when more of the sentence follows: "because it is." stays.
  const steps = [
    negative,
    shorten(/\b(it|that|there|here|what|who|he|she) is(?= [a-z\d"\u201C])/gi, "s"),
    shorten(/\b(I) am(?= [a-z\d"\u201C])/gi, "m"),
    shorten(/\b(you|we|they) are(?= [a-z\d"\u201C])/gi, "re"),
    shorten(/\b(I|you|we|they|it|that|he|she) will(?= [a-z])/gi, "ll"),
    shorten(/\b(I|you|we|they|he|she) would(?= [a-z])/gi, "d"),
    shorten(new RegExp(`\\b(I|you|we|they) have(?= (?:${PARTICIPLE})\\b)`, "gi"), "ve"),
  ];
  return steps.reduce((result, step) => step(result), text);
}

const PRONOUN = "I|you|we|they|he|she|it|this|that|there";
/** Where a question or a tag starts, so the subject comes after the verb. */
const INVERTED = new RegExp(
  `(^|[.!?,\\n]\\s*|["\\u201C(]|\\b(?:why|how|what|who|where|when|and|but|so|or)\\s+)(${AUXILIARY}|can|will)n['\\u2019]t\\s+(${PRONOUN})\\b`,
  "gi",
);

const EXPANSIONS: readonly (readonly [RegExp, string])[] = [
  [/\b(c)an['\u2019]t\b/gi, "$1annot"],
  [/\b(w)on['\u2019]t\b/gi, "$1ill not"],
  [new RegExp(`\\b(${AUXILIARY})n['\\u2019]t\\b`, "gi"), "$1 not"],
  [/\b(let)['\u2019]s\b/gi, "$1 us"],
  [/\b(it|that|there|what|who|he|she)['\u2019]s got\b/gi, "$1 has"],
  [/\b(it|that|there|what|who|he|she)['\u2019]s(?= (?:been|had|taken|happened|become|come|begun|grown|given|cost|gone (?:wrong|well|badly|up|down|off|back|cold|quiet|from|to))\b)/gi, "$1 has"],
  [/\b(it|that|there|here|what|who|he|she)['\u2019]s\b/gi, "$1 is"],
  // "This one's for you", and not "this one's colour".
  [/\b(this one|that one|how|where|when|why)['\u2019]s(?= (?:for|a|an|the|not|my|your|it|that|this|on|in|about|easy|hard|free|best|better|worth|going|so|just|really|very)\b)/gi, "$1 is"],
  [/\b(I)['\u2019]m\b/gi, "$1 am"],
  [/\b(you|we|they)['\u2019]re\b/gi, "$1 are"],
  [/\b(I|you|we|they|it|that|there|he|she)['\u2019]ll\b/gi, "$1 will"],
  [/\b(I|you|we|they)['\u2019]ve\b/gi, "$1 have"],
  [new RegExp(`\\b(I|you|we|they|he|she|it)['\\u2019]d(?= (?:better|${PARTICIPLE.replace("|never|always|already", "")})\\b)`, "gi"), "$1 had"],
  [/\b(I|you|we|they|he|she|it|that|there)['\u2019]d\b/gi, "$1 would"],
];

/** "don't" becomes "do not", and "Isn't it?" becomes "Is it not?". */
export function expand(text: string): string {
  const uninverted = text
    .replace(/\b(c)an['\u2019]t(?=\s)/gi, "$1ann't")
    .replace(/\b(w)on['\u2019]t(?=\s)/gi, "$1illn't")
    .replace(INVERTED, "$1$2 $3 not")
    .replace(/\b(c)ann't/gi, "$1an't")
    .replace(/\b(w)illn't/gi, "$1on't");
  return EXPANSIONS.reduce((result, [pattern, long]) => result.replace(pattern, long), uninverted);
}

/** Matches contractions to the creator: on for most people, off for formal ones. */
export function inVoice(text: string, voice: VoiceProfile | undefined): string {
  return toneOf(voice, "casual") >= 35 ? contract(text) : expand(text);
}
