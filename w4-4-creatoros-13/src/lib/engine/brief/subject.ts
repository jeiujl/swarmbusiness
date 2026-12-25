import { NICHES, type Niche } from "../lexicons/niches";
import { fold } from "../text";
import type { ContentBrief, VoiceProfile } from "../types";

/** Whether a brief is about what this creator usually talks about. */

/** Enough of each box to tell what it's about, however much somebody pastes in. */
const MAX_CHARS = 600;

export function nicheNamed(label: string): Niche | undefined {
  return NICHES.find((niche) => niche.label === label || niche.angles.some((angle) => angle.label === label));
}

/** How many of a niche's words turn up, counting the telling ones twice. */
export function hits(niche: Niche, text: string): number {
  const count = (terms: ReadonlySet<string>) => [...terms].filter((term) => text.includes(` ${term} `)).length;
  return 2 * count(niche.strong) + count(niche.weak);
}

/** The niche a text sounds most like, and how sure that is. */
export function closestNiche(text: string): { niche: Niche; score: number } {
  return NICHES.map((niche) => ({ niche, score: hits(niche, text) })).sort((a, b) => b.score - a.score)[0]!;
}

export function textOf(brief: ContentBrief): string {
  return ` ${fold(Object.values(brief).map((text: string | undefined) => (text ?? "").slice(0, MAX_CHARS)).join(" "))} `;
}

/** "That's dinner" only lands on a reel about dinner. */
export function isTheirSubject(brief: ContentBrief, voice: VoiceProfile): boolean {
  const text = textOf(brief);
  const own = nicheNamed(voice.niche.label);
  return (!!own && hits(own, text) > 0) || voice.vocabulary.some((term) => term.kind === "topic" && text.includes(` ${term.word.toLowerCase()}`));
}

/**
 * Whether "if you have been sleeping badly" and "send this to a beginner" have a
 * place in it. When the lexicon doesn't know their field, they get the benefit
 * of the doubt.
 */
export function suitsTheirAudience(brief: ContentBrief, voice: VoiceProfile): boolean {
  return nicheNamed(voice.niche.label) === undefined || isTheirSubject(brief, voice);
}
