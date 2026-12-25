import type { Phrase } from "../brief";
import { capitalize, stop } from "../text";
import { isTailStart } from "./ask";
import { baseOf, isVerb, verbForm } from "./verbs";
import { BE, HAVE, MODALS } from "./words";

export { anyOne } from "./name";
export { figuresIn } from "./quote";

/**
 * Fits a phrase into a sentence. Every helper returns null when the phrase
 * can't go there without breaking the grammar, so the writer can pick another
 * line instead of printing a broken one.
 */

/** "trying a $300 blender" already says it. "I tried trying" would say it twice. */
const withoutTrying = (doing: string) => doing.replace(/^trying (?!to\b)/i, "");

/* ---------------------------- Inside a sentence ------------------------ */

/** After "about": "growing potatoes in a bag", "whether melatonin helps you sleep", "the best budget mics". */
export function asTopic({ shape, text }: Phrase): string | null {
  if (shape === "thing" && /^(?:best|worst|easiest|cheapest|fastest|biggest) /i.test(text)) return `the ${text}`;
  return shape === "thing" || shape === "doing" || shape === "clause" ? text : null;
}

/** After "says" or "believes that": "one click gives you a month of posts". */
export function asClaim(phrase: Phrase): string | null {
  const { shape, text } = phrase;
  if (shape === "statement") return text;
  if (shape === "order") return /^(?:don't|do not|never|please|let's|be|always|just)\b/i.test(text) ? null : `you can ${text}`;
  if (shape === "action") return `it ${text}`;
  if (shape === "thing") return `${phrase.plural ? "they're" : "it's"} ${text}`;
  if (shape === "quality") return `it's ${text}`;
  return null;
}

/** After "to", "I'd" or "let's": "use it for the ideas, then write the posts yourself". */
export function asOrder(phrase: Phrase): string | null {
  const { shape, text } = phrase;
  if (shape === "order") return text.replace(/^(?:please|to|just) /i, "");
  if (shape === "doing") return `try ${withoutTrying(text)}`;
  const advice = /^you (?:should|need to|have to|can|could|must|want to|'d better) (.+)$/i.exec(text);
  if (shape === "statement" && advice && !/^not\b/i.test(advice[1]!)) return advice[1]!;
  return null;
}

/* ---------------------------- On its own ------------------------------- */

function sentence(text: string): string {
  return stop(capitalize(text));
}

/** What the creator did, as a sentence they would say: "I ran it for a week." */
export function asStory(phrase: Phrase): string | null {
  const { shape, text } = phrase;
  if (shape === "statement") return fullSentence(phrase);
  if (shape === "action") return isVerb(text.split(" ")[0]!, "past") ? sentence(`I ${text}`) : null;
  if (shape === "doing") return sentence(`I tried ${withoutTrying(text)}`);
  const past = shape === "order" ? toPast(text) : null;
  return past ? sentence(`I ${asFirstPerson(past)}`) : null;
}

/** "I" got these, "it" did the rest: "lost three kilos", but "cut my editing in half". */
const PERSONAL = new Set("lose get sleep feel gain earn learn find realise realize spend eat quit give go wake".split(" "));

/** What happened, as a sentence: "It wrote 30 posts.", "Crispy skin all over." */
export function asFinding(phrase: Phrase): string | null {
  const { shape, text } = phrase;
  if (shape === "statement") return fullSentence(phrase);
  if (shape === "action") {
    const base = baseOf(text.split(" ")[0]!) ?? "";
    return sentence(`${PERSONAL.has(base) || / it\b/.test(text) ? "I" : "it"} ${text}`);
  }
  if (shape === "thing" || shape === "quality" || shape === "doing") return fullSentence(phrase);
  return null;
}

/** Why it matters to the viewer, as a sentence: "You could lose your deposit." */
export function asStakes(phrase: Phrase): string | null {
  const { shape, text } = phrase;
  if (shape === "statement") return fullSentence(phrase);
  if (shape === "doing") return sentence(`you could be ${text}`);
  if (shape === "action") return sentence(`it ${text}`);
  if (shape === "order") return /^(?:don't|do not|never)\b/i.test(text) ? sentence(text) : sentence(`you could ${text}`);
  return null;
}

/** The whole phrase, capital and stop included. Null for anything that isn't a sentence or a clean fragment. */
export function fullSentence(phrase: Phrase): string | null {
  if (phrase.shape === "empty" || phrase.shape === "loose") return null;
  return phrase.sentences.map(sentence).join(" ");
}

/* ---------------------------- Turned round ----------------------------- */

/** Later verbs in the same run: "…, then wrote the posts". */
const NEXT_VERB = /(^|, (?:and |then |and then )?|\band |\bthen )(\p{L}+)/gu;

/** "use it, then write the posts" to "used it, then wrote the posts". */
function toPast(order: string): string | null {
  if (!isVerb(order.split(" ")[0]!, "base")) return null;
  return order.replace(NEXT_VERB, (whole, lead: string, verb: string) => {
    const past = isVerb(verb, "base") ? verbForm(verb.toLowerCase(), "past") : null;
    return past ? lead + past : whole;
  });
}

/** Happened to them, so nobody can be told to do it. */
const NOT_AN_ORDER = new Set("find lose feel get go be have think notice see learn realise realize know want need hear forget quit wake fall win".split(" "));
const TO_YOU: Record<string, string> = { my: "your", mine: "yours", myself: "yourself", me: "you", our: "your", us: "you" };

/** What they did, put to the viewer: "I quit sugar for 30 days" to "quit sugar for 30 days", for after "would you". */
export function asYouDo(phrase: Phrase): string | null {
  const bare = phrase.shape === "statement" ? /^(?:i|we) (.+)$/i.exec(phrase.text)?.[1] : phrase.shape === "action" ? phrase.text : undefined;
  if (!bare || !isVerb(bare.split(" ")[0]!, "past")) return null;
  const turned = bare
    .replace(NEXT_VERB, (whole, lead: string, verb: string) => (isVerb(verb, "past") ? lead + baseOf(verb) : whole))
    .replace(/\b(?:my|mine|myself|me|our|us)\b/gi, (word) => TO_YOU[word.toLowerCase()] ?? word);
  // Anything still in the past, or still about "I", means the sentence was a story and not a method.
  return /\b(?:i|we|was|were|had|didn't|it was)\b/i.test(turned) ? null : turned;
}

/** The same as something to do: "put it in upside down, then flip it". Null for what only happened to them. */
export function asInstruction(phrase: Phrase): string | null {
  const turned = asYouDo(phrase);
  return turned && !NOT_AN_ORDER.has(turned.split(" ")[0]!) ? turned : null;
}

const TO_ME: Record<string, string> = { your: "my", yours: "mine", yourself: "myself", you: "me" };

/** "help you sleep" is done to you. "think you need" is something you do. */
const DONE_TO = new Set("help make let watch see hear get leave give keep send tell show teach save cost wake put stop want need ask remind warn".split(" "));

function isSubject(before: string, after: string): boolean {
  if (DONE_TO.has(baseOf(before) ?? "")) return false;
  return MODALS.has(after) || isVerb(after, "base") || BE.has(after) || HAVE.has(after);
}

/** Your advice as your own habit: "write the posts yourself" to "write the posts myself". */
export function asFirstPerson(order: string): string {
  const words = order.split(" ");
  return words
    .map((word, index) => (/^you$/i.test(word) && isSubject((words[index - 1] ?? "").toLowerCase(), (words[index + 1] ?? "").toLowerCase()) ? "I" : word))
    .join(" ")
    .replace(/\bI are\b/g, "I am")
    .replace(/\b(?:your|yours|yourself|you)\b/gi, (word) => TO_ME[word.toLowerCase()] ?? word);
}

/** These need to say where: "I put a whole chicken" is only half a sentence. */
const NEEDS_PLACE = /\b(?:put|place|placed|stuck|set|left|kept|laid|lives?|lived|went|go)\b/i;

/**
 * Drops the end of a sentence at a natural break until it fits: "11 of them were
 * the same tip in a different hat" to "11 of them were the same tip". Null when
 * it can't be done without leaving half a thought. `keepsDetail` holds on to the
 * first detail, for stories: "I ran it" says nothing without "for a bakery".
 */
export function trimTail(text: string, maxWords: number, keepsDetail = false): string | null {
  let words = text.replace(/[.\s]+$/, "").split(" ");
  while (words.length > maxWords) {
    const cut = words.findLastIndex((word, index) => index > 2 && isTailStart(word));
    if (cut === -1) return null;
    const kept = words.slice(0, cut);
    const placed = kept.some((word, index) => index > 1 && isTailStart(word));
    if (!placed && (keepsDetail || NEEDS_PLACE.test(kept.slice(0, 3).join(" ")))) return null;
    if (/^(?:the|a|an|my|your|is|are|was|were|and|or|but|it|them|this|that|one)$/i.test(kept.at(-1)!)) return null;
    words = kept;
  }
  return words.join(" ").replace(/,$/, "");
}
