import { TONE_AXES } from "../rubrics";
import { countWords, sentences } from "../text";
import type { VoiceInput, VoiceProfile } from "../types";

// STUB: replaced by the Voice & Writing Engine.
export function cloneVoice({ creator, transcripts }: VoiceInput): VoiceProfile {
  const text = transcripts.map((item) => item.text).join("\n");
  return {
    creator,
    sources: { transcripts: transcripts.length, words: countWords(text), sentences: sentences(text).length },
    confidence: { level: "low", reason: "" },
    tone: TONE_AXES.map((axis) => ({ ...axis, measured: 50, value: 50, overridden: false, evidence: "" })),
    rhythm: { avgWords: 0, medianWords: 0, shortShare: 0, longShare: 0, questionShare: 0, lengths: [], pattern: "" },
    vocabulary: [],
    phrases: [],
    habits: [],
    humor: { present: false, style: "", examples: [] },
    pov: { person: "mixed", firstShare: 0, secondShare: 0, summary: "" },
    avoid: [],
    niche: { label: "", keywords: [], audience: null, audienceEvidence: null },
    facts: [],
    marks: [],
  };
}
