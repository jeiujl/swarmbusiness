import { countWords, draftId } from "../text";
import type { HumanizeInput, HumanizeReport } from "../types";
import { findTells } from "./humanizer/detect";
import { changesIn } from "./humanizer/draft";
import { editDraft } from "./humanizer/edit";
import { naturalness, summarize, whatIsMissing } from "./humanizer/score";

export { findTells };

/**
 * Takes the machine out of a draft and leaves the person in. Facts, names,
 * numbers, links, quotes and line breaks stay as they were typed. A text with
 * no tells comes back untouched.
 */
export function humanize({ text, voice }: HumanizeInput): HumanizeReport {
  const { draft, flags } = editDraft(text, voice);
  const words = { before: countWords(text), after: countWords(draft.text) };
  return {
    id: draftId("humanize", draft.text),
    before: { text, words: words.before, flags },
    after: { text: draft.text, words: words.after, changes: changesIn(draft) },
    naturalness: { before: naturalness(text, flags), after: naturalness(draft.text, findTells(draft.text, voice)) },
    summary: summarize(flags, words.before, words.after),
    needsYou: whatIsMissing(text, draft.text, flags),
  };
}
