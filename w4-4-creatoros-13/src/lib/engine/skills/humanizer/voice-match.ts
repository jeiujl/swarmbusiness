import type { VoiceProfile } from "../../types";
import { inVoice } from "../../voice-kit";
import { change, type Draft, type NotedEdit } from "./draft";
import { TIDY } from "./mend";
import { readDraft, touches, type Reading } from "./read";

/** "It is" for someone who never shortens, "it's" for someone who always does. */

const CONTRACTED = /[\p{L}]+['\u2019][\p{L}]+|\bcannot\b/gu;
/** Two or three words that could be one. */
const LONG_FORM =
  /\b(?:(?:do|does|did|is|are|was|were|has|have|had|could|would|should|will|can) not|(?:it|that|there|here|what|who|he|she) is|I am|(?:you|we|they) are|(?:I|you|we|they|it|that|he|she) will|(?:I|you|we|they|he|she) would|(?:I|you|we|they) have)(?= )/giu;

/**
 * Tries each spot inside its sentence, because whether "it is" can shorten
 * depends on what comes next.
 */
function spotsIn(reading: Reading, pattern: RegExp, voice: VoiceProfile): NotedEdit[] {
  return reading.sentences.flatMap((sentence) => {
    const text = reading.text.slice(sentence.start, sentence.end);
    return [...text.matchAll(pattern)].flatMap((match): NotedEdit[] => {
      const start = sentence.start + match.index;
      const end = start + match[0].length;
      if (touches(reading.held, start, end)) return [];
      const before = text.slice(0, match.index);
      const after = text.slice(match.index + match[0].length);
      // Everything but the spot is hidden, so only the spot can change.
      const [left = "", right = ""] = [before.replace(/['\u2019]/g, "\u0001"), after.replace(/['\u2019]/g, "\u0001")];
      const whole = inVoice(left + match[0] + right, voice);
      if (!whole.startsWith(left) || !whole.endsWith(right)) return [];
      return [{ start, end, text: whole.slice(left.length, whole.length - right.length), flagIds: [], ...TIDY }];
    });
  });
}

export function matchContractions(draft: Draft, voice: VoiceProfile | undefined): Draft {
  if (!voice) return draft;
  const reading = readDraft(draft.text);
  return change(draft, [...spotsIn(reading, CONTRACTED, voice), ...spotsIn(reading, LONG_FORM, voice)]);
}
