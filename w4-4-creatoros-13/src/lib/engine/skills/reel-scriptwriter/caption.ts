import { asQuestion, asTopic, bareName, nameIt, thisOne } from "../../brief";
import { gist, labelFor, sharesGist, type Material } from "../../brief/material";
import { closestNiche } from "../../brief/subject";
import { countWords, fold, words } from "../../text";
import { isVerb } from "../../brief/verbs";
import { ADJECTIVES, ADVERBS, NOUN_OR_VERB } from "../../brief/words";
import { COMMON_WORDS, FUNCTION_WORDS, PEOPLE_WORDS } from "../../lexicons/words";
import type { VoiceProfile } from "../../types";
import { askLines, type Scene } from "./lines";
import { isSayable } from "./opening";

/** The words under the reel: one line that stands alone, a little substance, and the same ask. */

const MAX_TAGS = 5;

const resultLine = ({ found, findings }: Material) => (findings.length > 0 ? found.sentences.join(". ") : null);

function promiseLine({ promise, isProduct, name, speaker }: Material): string | null {
  if (!promise) return null;
  if (isProduct) return `${promise}, says ${thisOne(name!)}`;
  if (speaker.formal) return /^(?:it|this|that)\b/i.test(promise) ? `You might think that ${promise}` : `Many people believe that ${promise}`;
  return /^(?:it|they|this|that)\b/i.test(promise) ? `You'd think ${promise}` : `Everyone says ${promise}`;
}

/** Same facts, a different way in each time. The first line has to make sense to someone who hasn't pressed play. */
export function writeCaption(scene: Scene): string {
  const { m, take } = scene;
  const { story, risk, advice, speaker, topic, claim } = m;
  const result = resultLine(m);
  const promise = promiseLine(m);
  const question = asQuestion(topic) ?? asQuestion(claim);
  const says = advice && speaker.method?.follows === "to-order" ? `${speaker.method.text} to ${advice}` : advice;
  const told = story && result ? [story, risk] : [story, promise, risk];
  // "Slept better." says nothing on its own, so the story goes first when there's no subject to put in front of it.
  const needsStory = !!story && !asTopic(topic) && !!result && countWords(result) <= 4;

  const ways: (string | null | undefined)[][] = [
    needsStory ? [story, result, risk, says] : [result ?? question, ...told, says],
    [promise ?? question, story, result ?? risk, says ?? risk],
    [risk ?? question, story, result ?? question, says],
  ];
  const lines = ways[take]!.filter((line, index, all): line is string => !!line && all.findIndex((other) => !!other && fold(other) === fold(line)) === index);
  // The thing gets named once, the first time a line would only say "it".
  let isNamed = false;
  const [first = "[your take on it]", ...body] = lines.map((line) => {
    const named = m.name && !isNamed ? nameIt(line, thisOne(m.name)) : line;
    isNamed ||= !!m.name && sharesGist(bareName(m.name), gist(named));
    return named;
  });
  // "She got eight in a row" needs to say eight what, for whoever only reads the caption.
  const label = countWords(topic.text) <= 9 ? asTopic(topic) : labelFor(m);
  const opening = label && !isNamed && !sharesGist(labelFor(m) ?? label, gist(first)) && !/\?$/.test(first) ? `${label}. ${first}` : first;
  const open = ["[what you did, and what happened]", "[the step people skip, and why it matters]", "[what surprised you]"];
  const substance = body.length > 0 ? body.slice(0, 3) : [open[take]!];
  return [m.say(opening), substance.map(m.say).join("\n"), m.say(askLines(scene)[0]!)].join("\n\n");
}

const tag = (text: string) => fold(text).replace(/[^\p{L}\p{N}]/gu, "");

const isGlue = (word: string) => word.length < 3 || FUNCTION_WORDS.has(word.toLowerCase());
const isNoun = (word: string) => {
  const low = word.toLowerCase();
  return !isGlue(word) && !ADVERBS.has(low) && !ADJECTIVES.has(low) && (NOUN_OR_VERB.has(low) || (!isVerb(low, "base") && !isVerb(low, "participle"))) && !isVerb(low, "ing") && !isVerb(low, "s");
};

/** The two words a topic ends on, when both name something: "content calendar", "air fryer". */
function lastPair(text: string): string | null {
  const pair = words(text).slice(-2);
  return pair.length === 2 && pair.every(isNoun) ? pair.join(" ") : null;
}

/** "first-time buyers" from "5 mistakes first-time buyers make", "lose weight" from "how to lose weight fast". */
function insidePair(text: string): string | null {
  const joined = /\b(\p{L}+-\p{L}+) (\p{L}{3,}s)\b/u.exec(text);
  const act = /^how to (\p{L}+) (\p{L}{4,})/iu.exec(text);
  if (joined) return `${joined[1]} ${joined[2]}`;
  return act && isNoun(act[2]!) ? `${act[1]} ${act[2]}` : null;
}

/** "potty training" from "potty training a toddler", "armchair" from "a £20 armchair". */
function tagName(name: string): string {
  const all = words(bareName(name)).filter((word) => !/\d/.test(word) && word.toLowerCase() !== "whole");
  const cut = all.findIndex((word, index) => index > 0 && isGlue(word));
  const kept = cut === -1 ? all : all.slice(0, cut);
  // "client" on its own finds a million posts about nothing in particular.
  const isBroad = kept.length === 1 && (PEOPLE_WORDS.has(kept[0]!.toLowerCase()) || COMMON_WORDS.has(kept[0]!.toLowerCase()));
  return isBroad ? "" : kept.join(" ");
}

/** From the subject and the words people search for. Nothing made up, and nothing so broad it's noise. */
export function pickHashtags({ voice, name, topic, isTheirs }: Material): string[] {
  const isRead = topic.shape !== "loose" && topic.shape !== "empty";
  const about = isRead ? fold(topic.text) : "";
  const doing = topic.shape === "doing" && isVerb(words(topic.text)[1] ?? "", "ing") ? topic.text : null;
  const own = [name && tagName(name), doing && tagName(doing), isRead && insidePair(topic.text), isRead && lastPair(topic.text)];
  // "potatoes" is something people look up. "client" is only a word.
  const { strong } = closestNiche(` ${about} `).niche;
  const things = isRead ? words(topic.text).filter((word) => word.length > 5 && strong.has(word.toLowerCase())) : [];
  const tags = [...own, ...searchWords(voice, about, isTheirs || !isRead), ...things]
    .filter((item): item is string => !!item)
    .map(tag)
    .filter((text) => text.length > 3 && text.length <= 24);
  const fresh = tags.filter((text, index) => !tags.slice(0, index).some((earlier) => earlier.includes(text)));
  return fresh.slice(0, MAX_TAGS).map((text) => `#${text}`);
}

/** Their own search words on their own subject. On anything else, what people would search for that. */
function searchWords(voice: VoiceProfile, about: string, isTheirs: boolean): readonly string[] {
  if (!isTheirs) {
    const { niche, score } = closestNiche(` ${about} `);
    return score >= 2 ? niche.search.slice(0, 2) : [];
  }
  // Single words from old transcripts, like "basil", only belong here if this reel is about them.
  const isSearch = (word: string) => countWords(word) <= 3 && (countWords(word) > 1 || word === voice.niche.label || about.includes(fold(word)));
  return voice.niche.keywords.filter(isSearch).slice(0, 4);
}

/** What the reel is about, in a few words. */
export function titleFor({ topic }: Material): string {
  const fits = topic.text.length <= 70 ? topic.text : topic.text.slice(0, 70).replace(/\s+\S*$/, "");
  return /\p{L}{2}/u.test(fits) && isSayable(fits) ? fits : "Untitled reel";
}
