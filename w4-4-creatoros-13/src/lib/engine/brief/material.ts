import { namesInBrief, readBrief, readPhrase, type BriefPhrases, type Phrase } from "../brief";
import { capitalize, countWords, decapitalize, fold, sentences, stop } from "../text";
import { readNumber } from "../lexicons/numbers";
import { FUNCTION_WORDS } from "../lexicons/words";
import type { ContentBrief, VoiceProfile } from "../types";
import { expand, inVoice, toneOf } from "../voice-kit";
import { asClaim, asFinding, asOrder, asStakes, asStory, trimTail } from "./place";
import { bareName, isPluralName, makesClaims, nameIt, nameOf } from "./name";
import { coreOf, neededIn, promiseIn, spellNumber } from "./quote";
import { readSpeaker, type Speaker } from "./speaker";
import { suitsTheirAudience } from "./subject";
import { baseOf } from "./verbs";
import { restoreCase } from "./words";

/**
 * Everything a writer has to work with: the brief, taken apart, and the way
 * this creator talks. Anything that isn't in here has to become a [gap].
 */
export interface Material extends BriefPhrases {
  voice: VoiceProfile;
  speaker: Speaker;
  /** The brief is about their own field, so their audience and their years in it belong here. */
  isTheirs: boolean;
  /** "people who run a small business". Null when this one isn't for them. */
  audience: string | null;
  /** "the AI planner" */
  name: string | null;
  /** The thing makes promises about itself, so "it says" is fair. */
  isProduct: boolean;
  /** "one click gives you a month of posts" */
  promise: string | null;
  /** The bit of it people quote: "one click". */
  core: string | null;
  /** "an oven", when the claim is that you can't do without one. */
  needed: string | null;
  /** "one click" and "a month of posts". */
  trade: { from: string; to: string } | null;
  /** "I ran it for a made-up bakery." */
  story: string | null;
  /** What happened, one sentence at a time. */
  findings: string[];
  risk: string | null;
  /** "use it for the ideas, then write the posts yourself" */
  advice: string | null;
  /** Ready to go in the middle of a sentence: no stop, and no capital unless it's a name. */
  inside: (text: string) => string;
  /** Finishes a line the way they'd say it. */
  say: (text: string) => string;
  /** The same with "do not" spelled out, for a blunt person leaning on it: "You do not need to boil gnocchi." */
  stress: (text: string) => string;
}

const isEmpty = (phrase: Phrase) => phrase.shape === "empty" || phrase.shape === "loose";

const BOXES = ["claim", "did", "found", "stakes", "takeaway"] as const;

const wordsOf = (phrase: Phrase) => fold(phrase.sentences.join(" "));

/** The same words pasted into two boxes say one thing, so only the first one keeps them. */
function dropRepeats(phrases: BriefPhrases): BriefPhrases {
  const seen = new Set([wordsOf(phrases.topic)]);
  const kept = { ...phrases };
  for (const box of BOXES) {
    const key = wordsOf(phrases[box]);
    if (key && seen.has(key)) kept[box] = readPhrase("");
    seen.add(key);
  }
  return kept;
}

/** A topic can be a claim, a story or an order in disguise. It goes where it belongs if that box is empty. */
function settle(phrases: BriefPhrases): BriefPhrases {
  const { topic, claim, did, takeaway } = phrases;
  // Nobody else says "I've been using it for three months". That's the story.
  if (claim.firstPerson) return settle({ ...phrases, claim: readPhrase(""), did: isEmpty(did) ? claim : did });
  if (topic.shape === "statement" && topic.firstPerson) return isEmpty(did) ? { ...phrases, did: topic } : phrases;
  if (topic.shape === "statement" || topic.shape === "action") return isEmpty(claim) ? { ...phrases, claim: topic } : phrases;
  if (topic.shape === "order") return isEmpty(takeaway) ? { ...phrases, takeaway: topic } : phrases;
  return phrases;
}

/** "taking more can leave you groggy" to "taking more melatonin gummies can leave you groggy". */
function sayMoreOfWhat(text: string, name: string | null): string {
  if (!name || (!isPluralName(name) && /^(?:the|a|an|my|your|this) /i.test(name))) return text;
  return text.replace(/\b(more|less|too much|too many) (?=(?:can|could|will|would|may|might|is|are|makes?|means?|leaves?|does|do)\b)/i, `$1 ${bareName(name)} `);
}

/** Sentences don't start with a figure when they're said out loud: "Eleven of them were the same." */
function spellFirst(text: string): string {
  return text.replace(/^(\d{1,2})(?= \p{L})/u, (number) => capitalize(spellNumber(number)));
}

/** A line that ends on a sentence that is all [gap] gets its stop from whatever the creator puts there. */
const isAllGap = (text: string) => /^\[[^[\]]+\][.\s]*$/.test(text);

function finish(text: string): string {
  return sentences(text)
    .map((item, index, all) => (index === all.length - 1 && isAllGap(item.text) ? item.text.replace(/[.\s]+$/, "") : stop(capitalize(spellFirst(item.text)))))
    .join(" ")
    .replace(/"([.,])/g, '$1"');
}

export function readMaterial(brief: ContentBrief, voice: VoiceProfile): Material {
  const phrases = settle(dropRepeats(readBrief(brief)));
  const { topic, claim, did, found, stakes, takeaway } = phrases;
  const name = nameOf(topic);
  const names = namesInBrief(brief);
  const risk = asStakes(stakes);
  const speaker = readSpeaker(voice);
  const isTheirs = suitsTheirAudience(brief, voice);
  return {
    ...phrases,
    voice,
    speaker: isTheirs ? speaker : { ...speaker, callout: null },
    isTheirs,
    audience: isTheirs ? voice.niche.audience : null,
    name,
    isProduct: name !== null && makesClaims(name),
    promise: asClaim(claim),
    core: coreOf(claim),
    needed: neededIn(claim),
    trade: promiseIn(claim),
    story: asStory(did),
    findings: asFinding(found) ? found.parts.map((part) => stop(capitalize(part))) : [],
    risk: risk && sayMoreOfWhat(risk, name),
    advice: asOrder(takeaway),
    inside: (text) => insideWith(text, names),
    say: (text) => finish(inVoice(text, voice)),
    stress: (text) => finish(toneOf(voice, "blunt") >= 65 ? expand(text) : inVoice(text, voice)),
  };
}

/** "potatoes in a bag", to say up front when the sentence after it only says "it". */
export function labelFor({ topic, name }: Material): string | null {
  if (name) return name;
  if (topic.shape !== "doing") return null;
  const thing = /^(?:growing|making|cooking|baking|building|keeping|using|wearing|eating) (.+)$/i.exec(topic.text)?.[1] ?? topic.text;
  const short = trimTail(thing, 5) ?? thing;
  return countWords(short) <= 6 ? short : null;
}

/** A sentence that stands alone: the thing is named in it, or said just before it. */
export function standAlone(sentence: string, material: Material, naming: (name: string) => string): string {
  const { name } = material;
  const named = name ? nameIt(sentence, naming(name)) : sentence;
  const needsLabel = named === sentence && /^(?:it|they|this|that)\b/i.test(sentence);
  const label = needsLabel ? labelFor(material) : null;
  return label ? `${capitalize(label)}. ${sentence}` : named;
}

function insideWith(text: string, names: ReadonlySet<string>): string {
  const bare = text.replace(/[.?!\s]+$/, "");
  const first = /^\p{L}+/u.exec(bare)?.[0] ?? "";
  const isName = names.has(first) || (first !== "" && restoreCase(first) === first);
  return isName ? bare : decapitalize(bare);
}

/** The words that carry a sentence, so two can be compared: "posted" and "posts" are the same one. */
export function gist(text: string): Set<string> {
  const all = fold(text).split(" ").filter((word) => word.length > 1 && !FUNCTION_WORDS.has(word));
  return new Set(all.map((word) => String(readNumber([word])?.value ?? baseOf(word) ?? word.replace(/'s$/, "").replace(/(?:es|s)$/, ""))));
}

/** True when most of what matters in `part` is already there. */
export function sharesGist(part: string, there: ReadonlySet<string>): boolean {
  const found = [...gist(part)];
  return found.length > 0 && found.filter((word) => there.has(word)).length >= Math.max(1, found.length * 0.55);
}

/** The first thing that happened in a story, short enough for a hook, with the thing named. */
export function shortStory({ story, name }: Material, maxWords: number, naming: (name: string) => string): string | null {
  if (!story) return null;
  const first = sentences(story)[0]!.text.split(/, (?:and |but |so )?then |, (?:and|but|so) /)[0]!;
  const named = name ? nameIt(first, naming(name)) : first;
  // "I gave it a week" means nothing before anyone knows what "it" is.
  if (named === first && /\b(?:it|them|this)\b/i.test(first)) return null;
  const fits = countWords(named) <= maxWords ? named.replace(/[.\s]+$/, "") : trimTail(named, maxWords, true);
  return fits && stop(fits);
}
