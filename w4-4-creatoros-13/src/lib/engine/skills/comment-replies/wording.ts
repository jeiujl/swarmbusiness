import { baseOf, isVerb, verbForm } from "../../brief/verbs";
import {
  restoreCase,
  ADJECTIVES,
  ADVERBS,
  BE,
  CLAUSE_OPENERS,
  DETERMINERS,
  HAVE,
  NOUN_OR_VERB,
  PREPOSITIONS,
  SUBJECT_PRONOUNS,
} from "../../brief/words";
import { HOSTILE, SWEARING } from "../../lexicons/inbox";
import { decapitalize } from "../../text";
import type { Message } from "./message";

/** Repeating someone's words back to them, and turning their question into a label for a gap. */

/* ---------------------------- Repeating words -------------------------- */

const PLAIN = /^[\p{L}\p{N}\u00A3$\u20AC][\p{L}\p{M}\p{N}' \u00A3$\u20AC%&.-]*$/u;

/**
 * Their words, if a reply can safely say them: short, no links, no swearing, no
 * symbols. Null otherwise, and the writer picks a line that doesn't need them.
 */
export function echo(text: string, maxWords = 6): string | null {
  const bare = text.trim().replace(/^[\s,.;:!?'"-]+|[\s,.;:!?"-]+$/g, "");
  const calm = bare.length > 3 && bare === bare.toUpperCase() ? bare.toLowerCase() : bare;
  const size = calm.split(/\s+/).length;
  if (!calm || size > maxWords || calm.length > 48 || !PLAIN.test(calm)) return null;
  if (/\w\.\w/.test(calm) || SWEARING.test(calm.toLowerCase()) || HOSTILE.test(calm.toLowerCase())) return null;
  return decapitalize(calm.split(" ").map(nameCase).join(" "));
}

/** "ikea" is "IKEA" whoever types it. Words that aren't a known name stay as they are. */
function nameCase(word: string): string {
  const known = restoreCase(word);
  return known === word.toLowerCase() ? word : known;
}

/** The words as typed, or spelled out when they typed shorthand. */
export function said(message: Message, start: number, end: number): string {
  const tidy = message.tidy.slice(start, end).trim();
  const typed = message.typedAt(start, end);
  return typed.toLowerCase() === tidy.replace(/^[\s,.;:!)\]"-]+|[\s,.;:!([\]"-]+$/g, "") ? typed : tidy;
}

/* ---------------------------- Whose is it ------------------------------ */

const TO_YOU: Record<string, string> = {
  i: "you", "i'm": "you're", "i've": "you've", "i'd": "you'd", "i'll": "you'll", my: "your", mine: "yours", me: "you", myself: "yourself",
  we: "you", "we're": "you're", "we've": "you've", "we'd": "you'd", "we'll": "you'll", our: "your", ours: "yours", us: "you", ourselves: "yourselves",
};
const TO_THEM: Record<string, string> = {
  i: "they", "i'm": "they're", "i've": "they've", "i'd": "they'd", "i'll": "they'll", my: "their", mine: "theirs", me: "them", myself: "themselves",
  we: "they", "we're": "they're", "we've": "they've", "we'd": "they'd", "we'll": "they'll", our: "their", ours: "theirs", us: "them", ourselves: "themselves",
};

function swap(text: string, table: Record<string, string>): string {
  return text
    .replace(/[\p{L}']+/gu, (word) => {
      const other = Object.hasOwn(table, word.toLowerCase()) ? table[word.toLowerCase()]! : word;
      return other;
    })
    .replace(/\b(you|they) am\b/g, "$1 are")
    .replace(/\b(you|they) was\b/g, "$1 were");
}

/** "I paste my call into it" to "you paste your call into it". Null when it already says "you". */
export function toYou(text: string): string | null {
  return /\b(?:you|your|yours|you're|you've|yourself)\b/i.test(text) ? null : swap(text, TO_YOU);
}

/** The commenter becomes "they", so the label reads right to the creator: "whether they can freeze it". */
function toThem(text: string): string {
  return swap(text, TO_THEM);
}

/* ---------------------------- Labels ----------------------------------- */

const MAX_LABEL = 58;
const DANGLING = new Set(
  "a an the of in on at for with to from by and or but if when because that this my your their is are it's do does than as about into before after so then just really very also too again please though".split(" "),
);

/** Trims to a length a form label can hold, and never ends halfway through a phrase. */
export function label(text: string): string {
  const plain = toThem(text.toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}'\u00A3$\u20AC%&. -]+/gu, " ")
    .replace(/\.(?=\s|$)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  let kept = plain.split(" ");
  if (plain.length <= MAX_LABEL) return plain.replace(/ (?:please|though|too|then|so|just|the|a|an)$/, "");
  while (kept.join(" ").length > MAX_LABEL) {
    // Cut where a new phrase starts, so what is left still makes sense.
    let cut = kept.length - 1;
    while (cut > 3 && !PREPOSITIONS.has(kept[cut]!) && !CLAUSE_OPENERS.has(kept[cut]!) && !/^(?:and|or|but|so)$/.test(kept[cut]!)) cut--;
    kept = kept.slice(0, cut > 3 ? cut : kept.length - 1);
  }
  while (kept.length > 1 && DANGLING.has(kept.at(-1)!)) kept.pop();
  return kept.join(" ");
}

export function slot(text: string): string {
  return `[${label(text)}]`;
}

/* ---------------------------- Turning a question round ----------------- */

const STANDS_ALONE = /^(?:this|that|these|those|there|anyone|everyone|someone|people|mine|yours)$/;

/** Where the verb is after a subject that is a noun: "the 28 day thing | count". 0 when there is none. */
function verbAfterNoun(tokens: readonly string[], from: number): number {
  // "A beginner cope with the plan": no verb that far along belongs to "a beginner".
  const end = tokens.findIndex((word, index) => index > from && PREPOSITIONS.has(word));
  const limit = Math.min(tokens.length, 7, end === -1 ? 7 : end + 1);
  for (let at = from; at < limit; at++) {
    const word = tokens[at]!;
    const partOfName = NOUN_OR_VERB.has(word) && isVerb(tokens[at + 1] ?? "", "base");
    if (isVerb(word, "base") && !partOfName && !DETERMINERS.has(tokens[at - 1]!)) return at;
  }
  return end > from ? end - 1 : 0;
}

const DESCRIBES = /(?:able|ible|ful|less|ed|ing)$|^(?:ok|okay|live|online|free|vegan|vegetarian|real|open|worth|enough|part|safe|suitable|normal|waterproof|good|bad|better|worse|cheaper|different|hard|easy|true|available|ready)$/;

/** Where the describing starts after "is the": "the guided trip | suitable for my mum". 0 when it isn't clear. */
function describingFrom(tokens: readonly string[]): number {
  for (let at = 2; at < Math.min(tokens.length, 6); at++) {
    const word = tokens[at]!;
    if (/^(?:or|and)$/.test(word)) return 0;
    if (DESCRIBES.test(word) || ADJECTIVES.has(word) || PREPOSITIONS.has(word) || ADVERBS.has(word) || DETERMINERS.has(word)) return at;
  }
  return 0;
}

/** How many words the subject takes: "it", "the landlord", "a complete beginner", "tomatoes". */
function subjectLength(tokens: readonly string[], opener: string, verbFollows: boolean): number {
  const [first = "", second = ""] = tokens;
  if (SUBJECT_PRONOUNS.has(first)) return 1;
  if (verbFollows) {
    const isPointer = STANDS_ALONE.test(first) && (isVerb(second, "base") || ADVERBS.has(second) || PREPOSITIONS.has(second));
    return isPointer ? 1 : verbAfterNoun(tokens, DETERMINERS.has(first) ? 2 : 1);
  }
  if (STANDS_ALONE.test(first)) return 1;
  if (/^(?:when|where|who|whose|what|which|how)$/.test(opener)) {
    const end = tokens.findIndex((word, index) => index > 0 && word !== "of" && (PREPOSITIONS.has(word) || CLAUSE_OPENERS.has(word)));
    return end === -1 ? tokens.length : end;
  }
  if (!DETERMINERS.has(first)) return 1;
  const described = describingFrom(tokens);
  if (described > 0) return described;
  return ADJECTIVES.has(second) || /^(?:next|last|first|second|other|paid|same)$/.test(second) ? 3 : 2;
}

const AUXILIARY = /^(do|does|did|is|are|was|were|am|can|could|would|will|should|have|has|may|might|don't|doesn't|isn't|aren't|won't|wouldn't|can't)$/;

function inflect(verb: string, helper: string): string {
  const base = baseOf(verb) ?? verb;
  if (helper === "does") return verbForm(base, "s") ?? verb;
  if (helper === "did") return verbForm(base, "past") ?? verb;
  return verb;
}

/** "does the landlord have to give notice" to "the landlord has to give notice". */
function straighten(opener: string, helper: string, rest: readonly string[]): string | null {
  const isDo = /^(?:do|does|did)$/.test(helper);
  const negative = /n't$/.test(helper);
  const size = subjectLength(rest, opener, !BE.has(helper) && !HAVE.has(helper));
  if (size === 0 || size > rest.length) return null;
  const subject = rest.slice(0, size);
  const after = rest.slice(size);
  if (!isDo || negative) return [...subject, helper, ...after].join(" ");
  const at = after.findIndex((word) => !ADVERBS.has(word) && word !== "ever");
  if (at === -1) return null;
  return [...subject, ...after.slice(0, at), inflect(after[at]!, helper), ...after.slice(at + 1)].join(" ");
}

/**
 * A question as the label for its own answer: "How long do you leave it?" gives
 * "how long you leave it", "Can I freeze it?" gives "whether I can freeze it".
 */
export function embed(question: string): string | null {
  const text = question
    .toLowerCase()
    .replace(/[?!.]+$/, "")
    .replace(/\bwhat's\b/, "what is")
    .replace(/\bwhere's\b/, "where is")
    .replace(/\bhow's\b/, "how is")
    .replace(/\bwho's\b/, "who is")
    .replace(/\bwhen's\b/, "when is")
    .trim();
  if (/^(?:what|how) (?:if|about)\b/.test(text)) return text;
  const tokens = text.split(/\s+/);
  if (/^(?:if|whether)$/.test(tokens[0] ?? "")) return `whether ${tokens.slice(1).join(" ")}`;
  const opener = /^(?:how|what|which|when|where|who|whose|why)$/.test(tokens[0] ?? "");
  if (opener) {
    if (tokens[0] === "how" && /^(?:do|can|should|would|could)$/.test(tokens[1] ?? "") && /^(?:i|we)$/.test(tokens[2] ?? "")) {
      return `how to ${tokens.slice(3).join(" ")}`;
    }
    const at = tokens.findIndex((word, index) => index > 0 && AUXILIARY.test(word));
    if (at === -1 || at > 6) return text;
    const after = tokens.slice(at + 1);
    // "What was the thing you put in the soil?" asks for the thing you put in the soil.
    if (BE.has(tokens[at]!) && at === 1 && /^(?:the|that) \S+(?: \S+)? (?:you|that|we|i|they|he|she) /.test(after.join(" "))) return after.join(" ");
    const rest = straighten(tokens[0]!, tokens[at]!, after);
    return rest ? `${tokens.slice(0, at).join(" ")} ${rest}` : text;
  }
  // "So you just leave it overnight?" is a question by its mark alone.
  if (/^(?:you|it|that|this|they|we|he|she|there)$/.test(tokens[0] ?? "") && tokens.length > 2) return `whether ${text}`;
  if (!AUXILIARY.test(tokens[0] ?? "")) return null;
  const rest = straighten("", tokens[0]!, tokens.slice(1));
  return rest ? `whether ${rest}` : null;
}
