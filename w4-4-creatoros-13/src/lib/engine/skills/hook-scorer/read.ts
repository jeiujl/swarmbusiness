import { figuresIn, readPhrase, type Phrase } from "../../brief";
import { isNumber } from "../../brief/shape";
import { isVerb, readVerb } from "../../brief/verbs";
import { ADJECTIVES, ADVERBS, DETERMINERS, PREPOSITIONS } from "../../brief/words";
import { COMMON_WORDS, FLAVOR_WORDS, FUNCTION_WORDS, HEDGES, PEOPLE_WORDS } from "../../lexicons/words";
import { countWords, findSlots, normalize, sentences, speakingSeconds, words } from "../../text";
import { ANNOUNCING, ATTRIBUTION, GENERIC, GREETING, HOLLOW_QUESTION, TESTED, VAGUE } from "./words";

/** One opening line, taken apart once so every check looks at the same evidence. */
export interface HookLine {
  text: string;
  /** Without the [gaps], which score nothing. */
  bare: string;
  sentences: HookSentence[];
  words: number;
  /** Not counting what is still in [brackets]. */
  realWords: number;
  seconds: number;
  gaps: string[];
  /** Things a viewer could picture: "air fryer", "bakery". */
  things: string[];
  /** Kinds of things, any one of a thousand: "AI tool". */
  kinds: string[];
  vague: string[];
}

export interface HookSentence {
  text: string;
  /** With a stand-in word for each gap, because the kind of sentence doesn't depend on what fills it. */
  whole: string;
  phrase: Phrase;
  question: boolean;
  /** Somebody is quoted as saying it: "This app says…". */
  attributed: boolean;
  /** The creator did something: "I gave it five of my calls". */
  tested: boolean;
  /** Has a [gap] in it, so it can't be said yet. */
  unfinished: boolean;
}

/** Nobody says more than this before the first cut. The rest still counts towards the length. */
const MAX_READ = 700;
/** Stand in for a [gap] while the line is split into sentences. */
const GAP = "\uE000";
const NUMBER_GAP = "\uE001";
const ANY_GAP = /[\uE000\uE001]/g;

export function readHook(raw: string): HookLine {
  const text = normalize(raw);
  const gaps = findSlots(text).map((slot) => slot.token);
  const marked = gaps.reduce((rest, token) => rest.replace(token, /^\[(?:how many|number)\b/i.test(token) ? NUMBER_GAP : GAP), text.slice(0, MAX_READ));
  const bare = withoutGaps(marked);
  return {
    text,
    bare,
    sentences: sentences(marked).filter((item) => countWords(item.text) > 0).map((item) => readSentence(item.text)),
    words: countWords(text),
    realWords: countWords(bare),
    seconds: speakingSeconds(text),
    gaps,
    ...namedIn(bare),
  };
}

function withoutGaps(marked: string): string {
  return marked.replace(ANY_GAP, " ").replace(/ {2,}/g, " ").replace(/ (?=[.,!?])/g, "").trim();
}

function readSentence(marked: string): HookSentence {
  const text = withoutGaps(marked);
  const whole = marked.replaceAll(NUMBER_GAP, "7").replaceAll(GAP, "something");
  return {
    text,
    whole,
    unfinished: whole !== marked,
    phrase: readPhrase(whole),
    question: /\?["'\u201D)]*$/.test(text),
    attributed: ATTRIBUTION.test(text),
    tested: TESTED.test(text),
  };
}

function isPlainGlue(word: string): boolean {
  return [FUNCTION_WORDS, COMMON_WORDS, FLAVOR_WORDS, HEDGES, ADVERBS, ADJECTIVES].some((known) => known.has(word)) || isNumber(word);
}

const DESCRIBES = /(?:ful|ous|ive|able|ible|less|ical|gal|\p{L}{4}ed|ly)$/u;
const STILL_A_THING = /^(?:tables?|cables?|vegetables?|olives?|archives?|jelly|belly|family|supply|seabed|flatbed|newlywed)$/;

/** "fills" acts in "it fills your month" and names in "two fills". The word before it decides. */
function actsHere(word: string, before: string): boolean {
  if (readVerb(word).length === 0) return false;
  const namesAfter = DETERMINERS.has(before) || ADJECTIVES.has(before) || (PREPOSITIONS.has(before) && before !== "to") || isNumber(before);
  return !namesAfter || isVerb(word, "past");
}

function namedIn(bare: string): Pick<HookLine, "things" | "kinds" | "vague"> {
  const things: string[] = [];
  const kinds: string[] = [];
  const vague: string[] = [];
  const all = words(bare);
  let lastThing = -2;
  let lastKind = -2;

  all.forEach((raw, at) => {
    const word = raw.toLowerCase().replace(/'s$/, "");
    const before = all[at - 1]?.toLowerCase() ?? "";
    if (VAGUE.has(word)) {
      if (!vague.includes(word)) vague.push(word);
      return;
    }
    if (PEOPLE_WORDS.has(word)) return;
    if (GENERIC.has(word)) {
      if (lastKind === at - 1) kinds[kinds.length - 1] += ` ${raw}`;
      else kinds.push(raw);
      lastKind = at;
      return;
    }
    const isShort = word.length < 3 && !/^\p{Lu}{2}$/u.test(raw);
    const describes = DESCRIBES.test(word) && !STILL_A_THING.test(word);
    if (isShort || describes || isPlainGlue(word) || actsHere(word, before)) return;
    if (lastThing === at - 1 && things.length > 0) things[things.length - 1] += ` ${raw}`;
    else things.push(before === "ai" ? `AI ${raw}` : raw);
    lastThing = at;
  });
  return { things, kinds, vague };
}

/* ---------------------------- Numbers ---------------------------------- */

const YEAR = /^(?:19|20)\d\d$/;
const SALES_NUMBER = /^(?:\d+x|\d{1,3}%|24\/7|[\d.]+k)$/i;

export interface CountedThing {
  text: string;
  /** `counted` by somebody, `listed` as a promise, or `borrowed` from an advert. */
  source: "counted" | "listed" | "borrowed";
}

const LIST_OPENING =
  /^(?:(?:these|the|my|our|here are|here's|top|stop scrolling\.?)\s)*(?:the |my )?([\w-]+) (?:[\p{L}'-]+ ){0,3}?(?:things|tools|apps|ways|tips|tricks|hacks|reasons|mistakes|signs|steps|ideas|habits|lessons|rules|books|places|foods|products|exercises|recipes|dinners|meals|plants|questions|websites|prompts|phrases|words|jobs|myths|lies|facts|items|swaps|stretches|moves)\b/iu;

/** The numbers in a hook, and whose they are. "One" on its own is a word, not a count. */
export function countsIn(line: HookLine): CountedThing[] {
  return line.sentences.flatMap(({ text, attributed }) => {
    const listed = LIST_OPENING.exec(text)?.[1]?.toLowerCase() ?? "";
    return figuresIn(text)
      .filter(({ number }) => !YEAR.test(number) && !/^one$/i.test(number) && !/^of\b/.test(number))
      .map(({ text: figure, number }): CountedThing => {
        if (attributed || SALES_NUMBER.test(number)) return { text: figure, source: "borrowed" };
        return { text: figure, source: number.toLowerCase() === listed ? "listed" : "counted" };
      });
  });
}

/* ---------------------------- What sort of line it is ------------------ */

export function isGreeting(line: HookLine): boolean {
  return GREETING.test(line.bare);
}

export function isAnnouncement(line: HookLine): boolean {
  return ANNOUNCING.test(line.bare);
}

export function isHollowQuestion({ text }: HookSentence): boolean {
  return HOLLOW_QUESTION.test(text.replace(/^(?:so|okay|ok|and|but|hey),? /i, ""));
}

/** The first few words, for quoting in a note. */
export function quote(text: string, maxWords = 9): string {
  const all = text.trim().replace(/[\s.,;:!]+$/, "").split(/\s+/);
  const kept = all.length > maxWords ? `${all.slice(0, maxWords).join(" ")}\u2026` : all.join(" ");
  return `"${kept.replace(/"/g, "'")}"`;
}

export function quoteAll(items: readonly string[], max = 3): string {
  const quoted = [...new Set(items)].slice(0, max).map((item) => quote(item));
  return quoted.length < 2 ? quoted.join("") : `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}`;
}
