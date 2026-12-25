import { MIN_TRANSCRIPTS } from "../../rubrics";
import { plural } from "../../text";
import type { VoiceProfile } from "../../types";
import type { Corpus } from "./corpus";
import type { FoundPhrase } from "./phrases";

const VERY_FEW_WORDS = 90;
const PLENTY_OF_WORDS = 220;

const NAMES = ["none", "one", "two", "three", "four", "five"];
const say = (count: number) => NAMES[count] ?? String(count);

/** How far to trust the profile, and the one thing that would help most. Always one sentence. */
export function judgeConfidence(corpus: Corpus, phrases: readonly FoundPhrase[]): VoiceProfile["confidence"] {
  const given = corpus.docs.length;
  const missing = MIN_TRANSCRIPTS - given;
  if (given === 0) return { level: "low", reason: `There is nothing to read yet, so paste ${say(MIN_TRANSCRIPTS)} transcripts of you talking.` };
  // One or two words in Latin letters could be any language, so the length is the problem to mention.
  const tooShortToTell = corpus.words < 8 * given && corpus.docs.every((doc) => /^[\p{Script=Latin}\P{L}]*$/u.test(doc.text));
  if (!corpus.isEnglish && !tooShortToTell) {
    return {
      level: "low",
      reason: "These transcripts don't read as English and the word lists only know English, so paste one in English or treat this as a placeholder.",
    };
  }
  if (corpus.words < VERY_FEW_WORDS) {
    const more = missing > 0 ? `add ${say(missing)} more transcript${missing === 1 ? "" : "s"} of a minute or so` : "paste longer ones, a minute of talking each";
    return { level: "low", reason: `There ${corpus.words === 1 ? "is" : "are"} only ${plural(corpus.words, "word")} to go on, so ${more}.` };
  }
  if (missing > 0) {
    return { level: "low", reason: `With ${say(given)} transcript${given === 1 ? "" : "s"}, a habit and a one-off look the same, so add ${say(missing)} more.` };
  }
  if (phrases.length === 0) {
    return { level: "medium", reason: "No wording repeats across these transcripts yet, so add one or two more to show what you say every time." };
  }
  if (!corpus.punctuated) {
    return { level: "medium", reason: "The captions have no full stops, so sentence length is a guess until you add the stops to one transcript." };
  }
  if (corpus.words < PLENTY_OF_WORDS) {
    return { level: "medium", reason: `${plural(corpus.words, "word")} is a fair start, and one longer transcript would settle the tone.` };
  }
  const everywhere = phrases.filter((phrase) => phrase.transcripts === given).length;
  if (everywhere === 0) {
    return { level: "medium", reason: `No phrase turns up in all ${given} transcripts, so add one more to see which ones are habits.` };
  }
  const shaky = phrases.find((phrase) => phrase.transcripts < given && phrase.role !== "other");
  const found = `${plural(everywhere, "phrase")} ${everywhere === 1 ? "turns" : "turn"} up in all ${given} transcripts`;
  return { level: "high", reason: shaky ? `${found}, and one more transcript would confirm "${shaky.text}".` : `${found}, so the habits are clear.` };
}
