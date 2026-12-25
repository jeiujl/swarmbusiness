import { capitalize, countWords, fold, sentences, stop } from "../text";
import type { SignaturePhrase, VoiceProfile } from "../types";
import { toneOf } from "../voice-kit";
import { readShape } from "./shape";
import { DETERMINERS, SUBJECT_PRONOUNS } from "./words";

/**
 * How a creator opens, turns, lands and signs off, ready to build sentences
 * with. A set phrase is only useful to a writer who knows what has to come
 * after it: "Here's the thing" stands alone, "Okay, so" needs a sentence, and
 * "What I would encourage you to do is" needs "to" and a verb.
 */
export type Follows =
  /** Its own sentence: "Here's the thing." */
  | "nothing"
  /** A whole clause: "Okay, so" + "this app says…" */
  | "clause"
  /** What the reel is about: "Can we talk about" + "your overdraft" */
  | "topic"
  /** An order with "to": "What I would encourage you to do is" + "to stop looking at the clock" */
  | "to-order"
  /** What the creator does: "So what I do is" + "I water every other morning" */
  | "i-clause"
  /** When or who for: "Save this" + "before your next call" */
  | "moment"
  /** The end of a question: "Tell me what" + "you'd throw in" */
  | "question";

export interface SetPhrase {
  text: string;
  follows: Follows;
  example: string;
}

/** "Fact or hype?" and its two answers, for landing a verdict in the creator's own words. */
export interface EitherOr {
  text: string;
  yes: string;
  no: string;
}

/**
 * - `punchy`: short lines, one thought each
 * - `flowing`: long finished sentences
 * - `run-on`: one thought running into the next with "and" and "so"
 * - `plain`: not enough to go on, so nothing is imitated
 */
export type SpeakingStyle = "punchy" | "flowing" | "run-on" | "plain";

export interface Speaker {
  style: SpeakingStyle;
  /** Spells words out: "do not", never "don't". */
  formal: boolean;
  /** Says the key word again on its own: "One prompt. One." */
  echoes: boolean;
  opener: SetPhrase | null;
  /** Leads into the point: "Here's the thing". */
  turn: SetPhrase | null;
  /** Leads into what they found: "Let's see what she's hiding", "Let's do the maths". */
  reveal: SetPhrase | null;
  /** Leads into what to do: "Here's what we're doing". */
  method: SetPhrase | null;
  eitherOr: EitherOr | null;
  /** Short lines that finish a thought: "Done", "That's dinner", "And there it is". */
  landings: SetPhrase[];
  /** Who they talk to, as they say it: "if you run a small business". */
  callout: string | null;
  /** The ask at the end: "Save this", "Tell me what". */
  ask: SetPhrase | null;
  /** The last thing they say, when it asks for nothing: "Be patient with yourself". */
  signOff: SetPhrase | null;
}

const ASKS = /^(?:so |and |now |please )*(?:save|send|share|tell|show|let (?:me|us) know|drop|comment|follow|tag|message|dm)\b/;
const HOW_TO = /\b(?:what (?:i|we|you)(?:'re| are|'m| am)? (?:do|doing|make|making|use|using)|here's how|this is how|what i would|what i'd|the way i)\b/;
const REVEALS = /\b(?:let's (?:see|look|find out|open|check|do the|run the|count)|watch (?:this|what)|look (?:at|what)|here's what (?:happened|i found|came out)|guess what|and then this)\b/;
/** Finishes the job wherever the profile filed it, because it turns up just before the goodbye as often as at the end. */
const LANDS = /^(?:and )?(?:there (?:it is|you go|we go|you have it|we have it)|that's (?:it|that|all|the lot)|job done|done|sorted)$/;
/** Left hanging: nothing a writer adds will reliably finish it. */
const HALF_SAID = /\b(?:a|an|the|my|your|our|of|to|in|on|at|for|with|from|by|i|we|you|it's|i'm|very|really|not)$/;

/** What came straight after the phrase, the time it was quoted: "about your overdraft for a second". */
function restAfter(said: string, example: string): string {
  const sentence = fold(example);
  const at = sentence.indexOf(said);
  return at === -1 ? "" : sentence.slice(at + said.length).trim();
}

function whatFollows({ text, role, example }: SignaturePhrase): Follows | null {
  const said = fold(text);
  if (/\?\s*$/.test(text)) return "nothing";
  const rest = restAfter(said, example);
  const [next = ""] = rest.split(" ");
  if (rest === "" && fold(example) === said) return "nothing";
  if (role === "opener" && (next === "about" || /\babout$/.test(said) || (/\btoday$/.test(said) && !SUBJECT_PRONOUNS.has(next)))) return "topic";
  if (/\b(?:is|was)$/.test(said)) {
    if (next === "to") return "to-order";
    return /^(?:i|we)$/.test(next) ? "i-clause" : "clause";
  }
  if (/\b(?:so|and|but|because|that)$/.test(said)) return "clause";
  if (/\b(?:what|how|why|which|who|where|if|whether)$/.test(said)) return "question";
  if (ASKS.test(said) && /\b(?:this|that|it)$/.test(said)) return "moment";
  return HALF_SAID.test(said) || DETERMINERS.has(next) ? null : "nothing";
}

interface Placed extends SetPhrase {
  role: SignaturePhrase["role"];
  said: string;
}

function readEitherOr(phrases: readonly SignaturePhrase[]): EitherOr | null {
  for (const { text } of phrases) {
    const [, yes = "", no = ""] = /^(?:so,? )?(.{2,24}?),? or (.{2,24}?)\?$/i.exec(text.trim()) ?? [];
    if (yes && no) return { text: capitalize(text.trim()), yes: yes.toLowerCase(), no: no.toLowerCase() };
  }
  return null;
}

/** "if you're feeding a family", from the profile's own quote so it stays in their words. */
function readCallout({ niche }: VoiceProfile): string | null {
  const quote = (niche.audienceEvidence ?? "").trim().replace(/[.,;:!?]+$/, "");
  if (/^if you\b/i.test(quote) && countWords(quote) <= 10) return `i${quote.slice(1)}`;
  const doing = /^(?:people|anyone|everyone) who (?:are |is )?(.+)$/i.exec(niche.audience ?? "")?.[1];
  if (!doing || countWords(doing) > 8) return null;
  return /^\p{L}+ing\b/u.test(doing) ? `if you're ${doing}` : `if you ${doing}`;
}

/** Captions with no capitals and no stops come from somebody who doesn't pause. */
function runsOn(voice: VoiceProfile): boolean {
  const quotes = [...voice.phrases, ...voice.habits].map((item) => item.example.trim()).filter(Boolean);
  const loose = quotes.filter((quote) => /^\p{Ll}/u.test(quote) && !/[.!?]["'\u201D]?$/.test(quote));
  return quotes.length > 0 && loose.length > quotes.length / 2;
}

function styleOf(voice: VoiceProfile): SpeakingStyle {
  if (voice.phrases.length === 0 && voice.sources.words < 90) return "plain";
  if (runsOn(voice)) return "run-on";
  if (voice.rhythm.avgWords >= 13 || toneOf(voice, "punchy") < 35) return "flowing";
  return "punchy";
}

/** "See you tomorrow" and "Sit down carefully" send people off. "And there it is" finishes the job first. */
function sendsOff({ text, said }: Placed): boolean {
  return /\b(?:see you|bye|take care|until next|thank you|thanks|next time)\b/.test(said) || readShape(text).shape === "order";
}

export function readSpeaker(voice: VoiceProfile): Speaker {
  const sayable = voice.phrases.flatMap((phrase): Placed[] => {
    const follows = whatFollows(phrase);
    return follows ? [{ text: capitalize(phrase.text.trim()), follows, example: phrase.example, role: phrase.role, said: fold(phrase.text) }] : [];
  });
  const isMethod = (phrase: Placed) => phrase.follows === "to-order" || phrase.follows === "i-clause" || HOW_TO.test(phrase.said);
  const turns = sayable.filter((phrase) => phrase.role === "turn");
  const alone = turns.filter((phrase) => phrase.follows === "nothing" && !isMethod(phrase) && !LANDS.test(phrase.said));
  const closers = sayable.filter((phrase) => phrase.role === "closer" && phrase.follows === "nothing" && !ASKS.test(phrase.said));
  const goodbyes = closers.filter(sendsOff);
  const signOff = goodbyes.find((phrase) => /\bsee you|bye\b/.test(phrase.said)) ?? goodbyes[0] ?? closers.at(-1) ?? null;
  const finishes = sayable.filter((phrase) => (phrase.role === "verdict" || LANDS.test(phrase.said)) && phrase.follows === "nothing" && !/\?$/.test(phrase.text));

  return {
    style: styleOf(voice),
    formal: toneOf(voice, "casual") < 35,
    echoes: voice.habits.some((habit) => habit.id === "echo" && (habit.transcripts > 1 || voice.sources.transcripts < 3)),
    opener: sayable.find((phrase) => phrase.role === "opener" && /^(?:nothing|clause|topic)$/.test(phrase.follows)) ?? null,
    turn: alone.find((phrase) => !REVEALS.test(phrase.said)) ?? null,
    reveal: alone.find((phrase) => REVEALS.test(phrase.said)) ?? null,
    method: turns.find(isMethod) ?? null,
    eitherOr: readEitherOr(voice.phrases),
    landings: [...finishes, ...closers.filter((phrase) => phrase !== signOff && !sendsOff(phrase) && !finishes.includes(phrase))].filter((phrase) => countWords(phrase.text) <= 6),
    callout: readCallout(voice),
    ask: sayable.find((phrase) => ASKS.test(phrase.said) && phrase.follows !== "clause") ?? null,
    signOff,
  };
}

/**
 * Puts the creator's opening words in front of a line that starts in lower
 * case. `about` is the subject, for openers that name it: "Can we talk about
 * your overdraft?" Null when the opener needs a subject and there isn't one.
 */
export function openWith(phrase: SetPhrase, line: string, about: string | null = null): string | null {
  if (phrase.follows === "nothing") return `${stop(phrase.text)} ${capitalize(line)}`;
  if (phrase.follows === "topic") {
    if (!about) return null;
    const joint = /\b(?:about|today)$/i.test(phrase.text) ? "" : " about";
    const asks = /^(?:can|could|shall|should|do|did|have|are)\b/i.test(phrase.text);
    return `${phrase.text}${joint} ${about}${asks ? "?" : "."} ${capitalize(line)}`;
  }
  const joined = /\b(?:so|and|but|because|that)$/i.test(phrase.text) ? phrase.text : `${phrase.text},`;
  return `${joined} ${line}`;
}

/** True when a hook already starts the way this creator starts. */
export function alreadyOpens(text: string, opener: SetPhrase | null): boolean {
  return opener !== null && fold(sentences(text)[0]?.text ?? text).startsWith(fold(opener.text));
}
