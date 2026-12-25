import { AMBIGUOUS_COMMANDS, COMMAND_VERBS, FUNCTION_WORDS, LEAD_INS } from "../../lexicons/words";
import { sentences, wordSpans } from "../../text";
import type { CreatorIdentity, Span, Transcript } from "../../types";

/**
 * Transcripts cut into words and lines. Every offset points into the text
 * exactly as it was pasted, so a pencil mark always lands on the right words.
 */
export interface SpokenWord extends Span {
  /** Lower case, straight apostrophe, nothing invisible. */
  key: string;
  /** Index of its line. */
  line: number;
}

export interface SpokenLine extends Span {
  text: string;
  words: readonly SpokenWord[];
  /** Position of its first word in the transcript. */
  from: number;
  question: boolean;
}

export interface SpokenDoc {
  id: string;
  title: string;
  /** How a reason refers to it: `"Free stock"`, or "transcript 2" when it has no title. */
  name: string;
  text: string;
  words: readonly SpokenWord[];
  lines: readonly SpokenLine[];
  /** False for auto-captions with no full stops: line breaks are then a guess. */
  punctuated: boolean;
}

export interface Corpus {
  docs: readonly SpokenDoc[];
  words: number;
  lines: readonly SpokenLine[];
  /** Share of words that are everyday English, 0 to 1. */
  english: number;
  isEnglish: boolean;
  punctuated: boolean;
}

/* ---------------------------- Things nobody said ----------------------- */

const NOT_SPOKEN: readonly RegExp[] = [
  /^WEBVTT.*$/gm,
  /^[ \t]*\d{1,5}[ \t]*\r?\n(?=[ \t]*\d{1,2}:\d{2})/gm,
  /^[ \t]*\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?[ \t]*-->.*$/gm,
  /[[(]\d{1,2}:\d{2}(?::\d{2})?[\])]/g,
  /^[ \t]*\d{1,2}:\d{2}(?::\d{2})?[ \t]*$/gm,
  /[[(](?:music|applause|laughter|laughs?|laughing|inaudible|foreign|silence|crosstalk|sighs?|cheering|pause|beat|background[^\])\n]{0,20})[\])]/gi,
  /^[ \t]*(?:speaker(?: ?\d+)?|host|guest|interviewer)[ \t]*:/gim,
  /https?:\/\/\S+|www\.\S+/gi,
  /<\/?[a-z][^<>\n]{0,80}>/gi,
  /[@#][\p{L}\p{N}_.]+/gu,
  />>+/g,
];
const LINE_TIMESTAMP = /^[ \t]*\d{1,2}:\d{2}(?::\d{2})?(?=[ \t]+\S)/gm;

const blank = (match: string) => match.replace(/[^\n\r]/g, " ");

/** Blanks out timestamps, sound tags, links and speaker labels without moving anything. */
function spokenPart(text: string, creator: CreatorIdentity): string {
  let out = NOT_SPOKEN.reduce((result, pattern) => result.replace(pattern, blank), text);
  if ((out.match(LINE_TIMESTAMP) ?? []).length >= 3) out = out.replace(LINE_TIMESTAMP, blank);
  const first = creator.name.trim().split(/\s+/)[0] ?? "";
  if (/^[\p{L}'-]{2,}$/u.test(first)) {
    out = out.replace(new RegExp(`^[ \\t]*${first}(?: [\\p{L}'-]+)?[ \\t]*:`, "gimu"), blank);
  }
  return out;
}

/* ---------------------------- Captions with no full stops -------------- */

const set = (text: string) => new Set(text.split(" "));

const SUBJECTS = set(
  "i we they he she i'm we're they're he's she's it's that's there's you're i've you've we've they've i'll you'll we'll they'll i'd you'd we'd they'd here's what's",
);
/** "You" and "it" can also be on the receiving end, so they need a verb behind them. */
const AFTER_YOU_OR_IT = set(
  "is was has had does did will would can could should might may must do have don't doesn't didn't can't won't isn't wasn't never always just get gets got need want know see think take takes took go goes went come comes came make makes made put forget look looks feel feels work works worked cost costs start starts still really actually",
);
/** A subject right after one of these belongs to the same thought. */
const LEADS_INTO_SUBJECT = set(
  "and or but so because cause cuz if when while as than that what which who whom whose how why where whether until till unless since before after once though although except " +
    "do does did don't doesn't didn't are is was were am have has had haven't can can't could couldn't will won't would wouldn't should shouldn't " +
    "think thought know knew knows say said says mean means guess hope wish believe swear promise bet feel felt find found see saw realise realised realize realized remember tell told sure glad happy sorry " +
    "of to for with on in at from about by into onto over under through without like around between against near then maybe just honestly actually basically ok okay well now",
);
const BEFORE_CLAUSE = set("then honestly actually basically if when so what now this maybe don't just also");
const SO_AFTER = set("what if when the this that then now basically my your our everyone everybody how why don't yeah anyway today first");
const SO_IS_AN_ADVERB_AFTER = set(
  "is are was were be been am i'm you're he's she's it's they're we're that's not or and but ok okay just even do think thought hope say said ever get got getting feel felt feels looks look looked looking why how tastes smells",
);
const IF_BELONGS_TO = set("and but so even as only what see know ask asked wonder or not because like that then check sure matter matters care tell cares");
const LIKE_IS_A_VERB_AFTER = set(
  "feel feels felt look looks looked sound sounds sounded just be is was are were i'm it's not something anything nothing things stuff really more exactly much i you we they would don't didn't do",
);
const SOFT_BREAKS = set("because when which unless although though while until and or with where");
/** A spoken line longer than this has two thoughts in it. */
const LONG_LINE = 24;

function startsNewThought(words: readonly SpokenWord[], at: number): boolean {
  const word = words[at]!.key;
  const previous = words[at - 1]?.key ?? "";
  const next = words[at + 1]?.key ?? "";
  const nextStartsClause = SUBJECTS.has(next) || ((next === "you" || next === "it") && AFTER_YOU_OR_IT.has(words[at + 2]?.key ?? ""));

  if (word === "so") return !SO_IS_AN_ADVERB_AFTER.has(previous) && (nextStartsClause || SO_AFTER.has(next));
  if (word === "and") return nextStartsClause || BEFORE_CLAUSE.has(next);
  if (word === "but") return previous !== "nothing" && previous !== "all" && previous !== "anything";
  if (word === "if") return !IF_BELONGS_TO.has(previous);
  if (word === "like") return nextStartsClause && !LIKE_IS_A_VERB_AFTER.has(previous);
  if (word === "you" || word === "it") return AFTER_YOU_OR_IT.has(next) && !LEADS_INTO_SUBJECT.has(previous);
  return SUBJECTS.has(word) && !LEADS_INTO_SUBJECT.has(previous);
}

/** Word positions where a spoken line starts. A guess, but a useful one. */
function guessLineStarts(words: readonly SpokenWord[]): number[] {
  const starts = [0];
  for (let at = 1; at < words.length; at++) {
    if (startsNewThought(words, at)) starts.push(at);
  }
  return starts.flatMap((start, index) => {
    const end = starts[index + 1] ?? words.length;
    if (end - start <= LONG_LINE) return [start];
    const middle = (start + end) / 2;
    const breaks = [];
    for (let at = start + 4; at < end - 3; at++) if (SOFT_BREAKS.has(words[at]!.key)) breaks.push(at);
    const best = breaks.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
    return best === undefined ? [start] : [start, best];
  });
}

/* ---------------------------- Reading a transcript --------------------- */

const key = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010\u2011]/g, "-");

function hasPunctuation(spoken: string, wordCount: number): boolean {
  if (wordCount < 15) return true;
  const stops = (spoken.match(/[.!?\u2026\u3002\uFF01\uFF1F\u061F\u0964](?=["'\u2019\u201D)\]]*(?:\s|$))/g) ?? []).length;
  const pauses = (spoken.match(/[,;:\u2014\u2013]/g) ?? []).length;
  return stops > 0 && stops + pauses / 2 >= wordCount / 40;
}

/** One thought per line, each starting with a capital, is as good as full stops. */
function hasTypedLines(spoken: string): boolean {
  const lines = spoken.split("\n").map((line) => line.trim()).filter(Boolean);
  const capitals = lines.filter((line) => /^["'\u201C(]*[\p{Lu}\p{N}]/u.test(line)).length;
  return lines.length >= 3 && capitals / lines.length >= 0.6;
}

function readTranscript(transcript: Transcript, index: number, creator: CreatorIdentity): SpokenDoc {
  const { text } = transcript;
  const spoken = spokenPart(text, creator);
  const flat = wordSpans(spoken);
  const punctuated = hasPunctuation(spoken, flat.length);

  const spans: Span[] = [];
  if (punctuated || hasTypedLines(spoken)) {
    spans.push(...sentences(spoken));
  } else {
    const loose = flat.map((word) => ({ key: key(word.text), start: word.start, end: word.end, line: 0 }));
    const starts = guessLineStarts(loose);
    starts.forEach((from, at) => {
      const last = loose[(starts[at + 1] ?? loose.length) - 1];
      if (loose[from] && last) spans.push({ start: loose[from].start, end: last.end });
    });
  }

  const words: SpokenWord[] = [];
  const lines: SpokenLine[] = [];
  let cursor = 0;
  for (const span of spans) {
    while (cursor < flat.length && flat[cursor]!.start < span.start) cursor++;
    const inside: SpokenWord[] = [];
    while (cursor < flat.length && flat[cursor]!.start < span.end) {
      const word = flat[cursor++]!;
      inside.push({ key: key(word.text), start: word.start, end: word.end, line: lines.length });
    }
    if (inside.length === 0) continue;
    lines.push({
      text: text.slice(span.start, span.end),
      start: span.start,
      end: span.end,
      words: inside,
      from: words.length,
      question: /[?\u061F\uFF1F]["'\u2019\u201D)\]]*$/.test(text.slice(span.start, span.end)),
    });
    words.push(...inside);
  }

  const title = transcript.title.trim();
  return { id: transcript.id, title, name: title ? `"${title}"` : `transcript ${index + 1}`, text, words, lines, punctuated };
}

/** Below this share of everyday English words, the word lists have nothing to say. */
const ENGLISH_SHARE = 0.28;

export function readCorpus(transcripts: readonly Transcript[], creator: CreatorIdentity): Corpus {
  const docs = transcripts
    .map((transcript, index) => readTranscript(transcript, index, creator))
    .filter((doc) => doc.words.length > 0);
  const all = docs.flatMap((doc) => doc.words);
  const known = all.filter((word) => FUNCTION_WORDS.has(word.key)).length;
  const english = all.length === 0 ? 0 : known / all.length;
  return {
    docs,
    words: all.length,
    lines: docs.flatMap((doc) => doc.lines),
    english,
    isEnglish: english >= (all.length < 25 ? ENGLISH_SHARE / 2 : ENGLISH_SHARE),
    punctuated: docs.every((doc) => doc.punctuated),
  };
}

/* ---------------------------- Questions about a line ------------------- */

/** Words after any "so", "and", "okay" in front. */
export function withoutLeadIns(line: SpokenLine): readonly SpokenWord[] {
  let from = 0;
  while (from < Math.min(3, line.words.length - 1) && LEAD_INS.has(line.words[from]!.key)) from++;
  return line.words.slice(from);
}

const VERB_AFTER = set("is are was were has have had will would can could should does did goes went came gets got isn't wasn't");

const CONDITION = /^(?:if|when|before|after|once|unless)$/;
/** In front of a verb, these make it part of the sentence and not an order: "if I can do it". */
const NOT_AN_ORDER_AFTER = set(
  "i you we they he she it to not can can't could will won't would should must might may do don't does did and or who that the a an your my our their this its never always just really",
);

/** "If you cringe, cut it": what comes after the condition. Without commas, the first verb that isn't anybody's. */
function afterCondition(line: SpokenLine): readonly SpokenWord[] {
  const words = withoutLeadIns(line);
  if (!words[0] || !CONDITION.test(words[0].key)) return words;
  const comma = words.findIndex((word, at) => at > 0 && line.text[words[at - 1]!.end - line.start] === ",");
  if (comma > 0) return words.slice(comma);
  const verb = words.findIndex((word, at) => at > 2 && COMMAND_VERBS.has(word.key) && !NOT_AN_ORDER_AFTER.has(words[at - 1]!.key));
  return verb > 0 ? words.slice(verb) : [];
}

/** True when the line tells the viewer to do something: "Get a freezer bag." */
export function isCommand(line: SpokenLine): boolean {
  if (line.question) return false;
  const [first, second] = afterCondition(line);
  if (!first || !COMMAND_VERBS.has(first.key)) return false;
  if (second && VERB_AFTER.has(second.key)) return false;
  if (!AMBIGUOUS_COMMANDS.has(first.key)) return true;
  return second !== undefined && FUNCTION_WORDS.has(second.key) && !/^(?:of|and|or|by)$/.test(second.key);
}
