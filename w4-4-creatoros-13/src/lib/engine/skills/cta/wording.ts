import { anyOne } from "../../brief/place";
import { baseOf, isVerb, verbForm } from "../../brief/verbs";
import { capitalize } from "../../text";

/** Fits what the creator said into an ask: other people do it now, not them. */

const TO_YOU: Readonly<Record<string, string>> = {
  i: "you",
  me: "you",
  my: "your",
  mine: "yours",
  myself: "yourself",
  we: "you",
  us: "you",
  our: "your",
  "i'm": "you're",
  "i've": "you've",
  "i'll": "you'll",
  "i'd": "you'd",
  "we're": "you're",
  "we've": "you've",
};

/** "my feed" to "your feed". */
export const toYou = (text: string) =>
  text.replace(/[\p{L}]+(?:['\u2019][\p{L}]+)?/gu, (word) => TO_YOU[word.toLowerCase().replace("\u2019", "'")] ?? word);

const AFTERTHOUGHT = /(?:,? (?:yet|now|right now|any more|anymore|again|though|please|too|either|first|either way|at all|for you|then))+$/i;
/** What's left hanging when a phrase was cut short. */
const DANGLING = /(?: (?:and|or|but|so|because|to|the|a|an|of|with|for|in|on|at|your|just|before|after))+$/i;
const NEW_CLAUSE = /,| and (?:then )?(?=(?:you|the|it|i|we|they|your|that|there|he|she|let|see|look)\b)| (?:because|so that|so|but|until|unless|although|though|while|if|when|which|who|then) | just (?=\p{L}+ (?:outside|and|the|it|your|to|a)\b)/iu;
const GOOD_STOP = /^(?:before|after|at|in|on|for|with|within|to|by|from|and|or|without|until|every)$/i;

/** A phrase of up to `most` words, stopping where a new thought starts. Null when what's left can't stand without its sentence. */
export function shortAct(raw: string, most = 11): string | null {
  const clause = raw.split(/[.;:!?\n\u2013\u2014]/)[0]!.split(NEW_CLAUSE)[0]!.trim();
  const said = clause.split(/\s+/);
  let act = clause;
  if (said.length > most) {
    const stopAt = said.findLastIndex((word, at) => at >= 2 && at <= most && GOOD_STOP.test(word));
    if (stopAt < 0) return null;
    act = said.slice(0, stopAt).join(" ").replace(DANGLING, "");
  }
  act = toYou(act.replace(AFTERTHOUGHT, "")).replace(/["'\u201C\u201D]+$/, "");
  return act || null;
}

/** "it", "them" and "that" make sense in the middle of a script and nowhere else. */
export const leansOnContext = (text: string) =>
  /\b(?:it|them|him|her|they|he|she|this one|that one|these|those)\b/i.test(text) || /\b(?:this|that|ones?)$/i.test(text);

function changeFirstVerb(act: string, change: (verb: string) => string | null): string | null {
  const [first = "", ...rest] = act.split(" ");
  const changed = change(first.toLowerCase());
  return changed ? [changed, ...rest].join(" ") : null;
}

/** "throwing away your onion skins" to "throw away your onion skins". */
export const fromDoing = (act: string) => changeFirstVerb(act, (verb) => (isVerb(verb, "ing") ? baseOf(verb) : null));

const THEIRS: Readonly<Record<string, string>> = { "you're": "they're", yourself: "themselves", yours: "theirs", your: "their" };
/** Words that do something to "you": "helps you to sleep", "made for you". */
const ACTS_ON_YOU =
  /\b(?:(?:help|make|let|give|tell|get|keep|leave|send|show|cost|save|teach|wake|put|stop|find|offer|ask|take|drive|sell|charge|owe)(?:s|ing)?|gave|told|made|got|kept|left|sent|saved|taught|woke|found|took|drove|sold|for|with|to|at|of|from|about|around|behind|on|like) $/i;

/** The same thing said about a friend: "throw away your onion skins" to "throw away their onion skins". */
export const aboutThem = (text: string) =>
  text.replace(/\b(?:you're|yourself|yours|your|you)\b/gi, (word, at: number) => THEIRS[word.toLowerCase()] ?? (ACTS_ON_YOU.test(text.slice(0, at)) ? "them" : "they"));

/** "boil gnocchi" to "boiling gnocchi". */
export const toDoing = (act: string) => changeFirstVerb(act, (verb) => verbForm(verb, "ing"));

/** "forget for four days" to "forgot for four days". */
export const toPast = (act: string) => (/ and \p{L}+/u.test(act) ? null : changeFirstVerb(act, (verb) => verbForm(verb, "past")));

/** "run a small business" to "runs a small business". */
export const toThird = (act: string) => changeFirstVerb(act, (verb) => (verb === "are" ? "is" : verb === "have" ? "has" : verbForm(verb, "s")));

export const isAct = (act: string) => isVerb(act.split(" ")[0]?.toLowerCase() ?? "", "base");

function singular(word: string): string {
  if (/(?:s|x|z|ch|sh)es$/i.test(word)) return word.slice(0, -2);
  if (/[^aeiou]ies$/i.test(word)) return `${word.slice(0, -3)}y`;
  return /[^su']s$/i.test(word) ? word.slice(0, -1) : word;
}

/** One of whatever the script is about, short enough to say: "AI content planners" to "a planner", "this app" to "an app". */
export function oneOf(topic: string): string | null {
  const parts = topic.replace(/^(?:the|this|that|these|those|my|your|our|a|an|all|some) /i, "").split(" ");
  const until = parts.findIndex((part, at) => at > 0 && /^(?:that|which|who|for|in|on|with|of|to|from|you|i|we|your|when|and)$/i.test(part));
  const head = until === -1 ? parts : parts.slice(0, until);
  if (head.length === 0 || head.length > 4) return null;
  const noun = singular(head.at(-1)!);
  const isUncountable = noun === head.at(-1) && !/^(?:this|that|a|an|my) /i.test(topic);
  if (isUncountable) return null;
  return anyOne(`the ${[...(head.length > 2 ? [] : head.slice(0, -1)), noun].join(" ")}`);
}

export const sentence = (text: string) => {
  const said = capitalize(text.trim());
  return /[.!?]$/.test(said) ? said : `${said}.`;
};
