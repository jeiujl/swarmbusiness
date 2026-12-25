import { CRYING_EMOJI, DOUBLED, LANGUAGES, LAUGHING_EMOJI, SCRIPTS, SLANG, WARM_EMOJI, type Cue } from "../../lexicons/inbox";
import { normalize } from "../../text";

/** Comments stop at 2,200 characters on Instagram. Anything past this is a paste accident. */
const READ_LIMIT = 4000;

/** A comment or a direct message, tidied for reading but still able to quote what was typed. */
export interface Message {
  /** As typed, with straight quotes and single spaces. */
  typed: string;
  /** Lower case, slang spelled out, quoted lines and handles blanked. The word lists run on this. */
  tidy: string;
  /** The words as typed for a stretch of `tidy`. */
  typedAt(start: number, end: number): string;
  handles: string[];
  /** The longest thing they put in quote marks. */
  quoted: string | null;
  emoji: { warm: boolean; laughing: boolean; crying: boolean; only: boolean };
  /** Null for English and for anything too short to tell. */
  language: string | null;
}

const HANDLE = /@[\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?/gu;
const PICTOGRAPH = /\p{Extended_Pictographic}/u;

/** Hides words from the lists without moving anything after them. */
export function blank(text: string): string {
  return text.replace(/\S/g, "\u00B7");
}

function squeeze(word: string): string {
  if (!/(\p{L})\1\1/u.test(word)) return word;
  const double = word.replace(/(\p{L})\1{2,}/gu, "$1$1");
  return DOUBLED.has(double) ? double : word.replace(/(\p{L})\1{2,}/gu, "$1");
}

/** "Plsss," becomes "please,". Punctuation and emoji around the word stay where they are. */
function tidyToken(token: string): string {
  const core = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su.exec(token);
  if (!core) return token;
  const [, before = "", word = "", after = ""] = core;
  const plain = squeeze(word);
  return `${before}${Object.hasOwn(SLANG, plain) ? SLANG[plain] : plain}${after}`;
}

function languageOf(text: string): string | null {
  const script = SCRIPTS.find((item) => item.pattern.test(text));
  if (script) return script.name;
  const total = text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;
  let best: { name: string; hits: number } | null = null;
  for (const language of LANGUAGES) {
    const hits = new Set(Array.from(text.toLowerCase().matchAll(language.words), (match) => match[0].trim())).size;
    if (hits > (best?.hits ?? 0)) best = { name: language.name, hits };
  }
  if (!best) return null;
  const marks = /[\u00BF\u00A1\u00E3\u00F5\u00DF\u00E7\u00EA\u00F1]/.test(text) ? 1 : 0;
  return best.hits + marks >= 2 && (best.hits + marks) / Math.max(total, 1) >= 0.3 ? best.name : null;
}

export function readMessage(text: string): Message {
  const typed = normalize(text).slice(0, READ_LIMIT);
  const quotes = Array.from(typed.matchAll(/"([^"\n]{2,120})"/g), (match) => match[1]!.trim());
  const masked = typed.replace(/"[^"\n]{2,120}"/g, blank).replace(HANDLE, blank);

  // One entry per word: where it sits in `tidy`, and where it sat in `typed`.
  const spots: { tidyStart: number; tidyEnd: number; typedStart: number; typedEnd: number }[] = [];
  let tidy = "";
  for (const match of masked.matchAll(/\S+/g)) {
    const word = tidyToken(match[0].toLowerCase());
    if (tidy) tidy += /\n/.test(masked.slice(spots.at(-1)!.typedEnd, match.index)) ? "\n" : " ";
    spots.push({
      tidyStart: tidy.length,
      tidyEnd: tidy.length + word.length,
      typedStart: match.index,
      typedEnd: match.index + match[0].length,
    });
    tidy += word;
  }

  const letters = typed.replace(HANDLE, "");
  return {
    typed,
    tidy,
    typedAt(start, end) {
      const inside = spots.filter((spot) => spot.tidyEnd > start && spot.tidyStart < end);
      if (inside.length === 0) return "";
      return typed
        .slice(inside[0]!.typedStart, inside.at(-1)!.typedEnd)
        .replace(/^[\s,.;:!)\]"-]+|[\s,.;:!([\]"-]+$/g, "");
    },
    handles: Array.from(typed.matchAll(HANDLE), (match) => match[0].slice(1)),
    quoted: quotes.sort((a, b) => b.length - a.length)[0] ?? null,
    emoji: {
      warm: WARM_EMOJI.test(typed),
      laughing: LAUGHING_EMOJI.test(typed),
      crying: CRYING_EMOJI.test(typed),
      only: PICTOGRAPH.test(letters) && !/[\p{L}\p{N}]/u.test(letters),
    },
    language: languageOf(letters),
  };
}

/** The strongest cues that match, with the words as they were typed. */
export interface Evidence {
  score: number;
  words: string[];
}

export function weigh(message: Message, cues: readonly Cue[]): Evidence {
  let score = 0;
  const words: string[] = [];
  for (const [weight, pattern] of cues) {
    const match = pattern.exec(message.tidy);
    if (!match) continue;
    score += weight;
    words.push(quoteMatch(message, match));
  }
  return { score, words: words.filter(Boolean) };
}

export function quoteMatch(message: Message, match: RegExpExecArray): string {
  return shorten(message.typedAt(match.index, match.index + match[0].length));
}

/** Signals are shown as small quotes, so a long match keeps its first few words. */
function shorten(text: string): string {
  const parts = text.split(/\s+/);
  return parts.length > 7 ? parts.slice(0, 7).join(" ") : text;
}

/** Up to four different signals, longest first match wins when one sits inside another. */
export function signalsFrom(...groups: string[][]): string[] {
  const kept: string[] = [];
  for (const words of groups.flat()) {
    const inside = kept.findIndex((item) => item.toLowerCase().includes(words.toLowerCase()));
    if (inside >= 0) continue;
    const around = kept.findIndex((item) => words.toLowerCase().includes(item.toLowerCase()));
    if (around >= 0) kept[around] = words;
    else kept.push(words);
  }
  return kept.slice(0, 4);
}
