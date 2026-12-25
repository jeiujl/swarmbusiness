import { countWords, draftId } from "../text";
import type { HumanizeInput, HumanizeReport, TellFlag, VoiceProfile } from "../types";

// STUB: replaced by the Voice & Writing Engine.

/** Every AI tell in a text, in order, never overlapping. The whole product checks itself with this. */
export function findTells(_text: string, _voice?: VoiceProfile): TellFlag[] {
  return [];
}

export function humanize({ text }: HumanizeInput): HumanizeReport {
  return {
    id: draftId("humanize", text),
    before: { text, words: countWords(text), flags: [] },
    after: { text, words: countWords(text), changes: [] },
    naturalness: { before: 100, after: 100 },
    summary: "",
    needsYou: [],
  };
}
