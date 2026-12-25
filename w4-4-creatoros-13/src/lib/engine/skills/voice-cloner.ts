import type { VoiceInput, VoiceProfile } from "../types";
import { findAudience } from "./voice-cloner/audience";
import { buildAvoidList, findMocked } from "./voice-cloner/avoid";
import { judgeConfidence } from "./voice-cloner/confidence";
import { readCorpus } from "./voice-cloner/corpus";
import { findFacts } from "./voice-cloner/facts";
import { findHabits } from "./voice-cloner/habits";
import { describeHumor, findJokes } from "./voice-cloner/humor";
import { drawMarks } from "./voice-cloner/marks";
import { describeNiche, matchNiche } from "./voice-cloner/niche";
import { findPhrases, foldPhrase } from "./voice-cloner/phrases";
import { measurePointOfView, measureRhythm } from "./voice-cloner/rhythm";
import { sayLines } from "./voice-cloner/said";
import { measureTone } from "./voice-cloner/tone";
import { findVocabulary } from "./voice-cloner/vocabulary";

/**
 * Reads transcripts and writes down how the person talks. Everything in the
 * profile is counted or quoted from their words, and `marks` points back to
 * where each finding came from.
 */
export function cloneVoice({ creator, transcripts, overrides = {} }: VoiceInput): VoiceProfile {
  const corpus = readCorpus(transcripts, creator);
  const lines = sayLines(corpus);

  const phrases = findPhrases(corpus, new Set((overrides.phrasesRemoved ?? []).map(foldPhrase)));
  const jokes = findJokes(corpus);
  const habits = findHabits(corpus, jokes);
  const match = matchNiche(corpus);
  const vocabulary = findVocabulary(corpus, match.words, phrases, creator.name);
  const audience = findAudience(corpus, lines);
  const niche = describeNiche(corpus, match, vocabulary, audience, overrides);
  const facts = findFacts(corpus, lines, niche.label);
  const mocked = findMocked(corpus);

  return {
    creator,
    sources: { transcripts: corpus.docs.length, words: corpus.words, sentences: corpus.lines.length },
    confidence: judgeConfidence(corpus, phrases),
    tone: measureTone(corpus, jokes, habits, overrides.tone),
    rhythm: measureRhythm(corpus),
    vocabulary,
    phrases: phrases.map(({ text, role, transcripts: heardIn, count, example }) => ({ text, role, transcripts: heardIn, count, example })),
    habits,
    humor: describeHumor(jokes),
    pov: measurePointOfView(corpus),
    avoid: buildAvoidList(corpus, mocked, creator.name, overrides),
    niche,
    facts: facts.map(({ text, number, kind, transcriptId, quote }) => ({ text, number, kind, transcriptId, quote })),
    marks: drawMarks(corpus, { phrases, facts, mocked, jokes, audience }),
  };
}
