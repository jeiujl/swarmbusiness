import { isNumber, readShape, type Clause, type Expect, type PhraseShape } from "./brief/shape";
import { readVerb } from "./brief/verbs";
import { CLAUSE_OPENERS, restoreCase } from "./brief/words";
import { capitalize, normalize, sentences as splitSentences } from "./text";
import type { ContentBrief } from "./types";

/**
 * Reads what a creator typed into a brief and fits it into sentences.
 *
 * People type a noun phrase, half a sentence, an order or a whole paragraph into
 * the same box. `readBrief()` works out which one it is. The `as…()` helpers put
 * it into a sentence properly, or return null so the writer can choose another
 * line or leave a [slot].
 *
 *   const { topic, claim } = readBrief(brief);
 *   const name = nameOf(topic);          // "the AI planner"
 *   const promise = asClaim(claim);      // "one click gives you a month of posts"
 *   if (name && promise) line = `${capitalize(thisOne(name))} says ${promise}.`;
 */

export interface Phrase {
  /** As typed, tidied: no stray stop, capitals only where a name needs one. First sentence only. */
  text: string;
  shape: PhraseShape;
  /** The creator talking about themselves: "I ran it for a week". */
  firstPerson: boolean;
  /** Takes "are", not "is". */
  plural: boolean;
  /** Subject, verb and the rest, when there is a whole clause to take apart. */
  clause: Clause | null;
  /** Everything typed, one tidied sentence at a time. */
  sentences: string[];
  /** The same, broken again at ", and", ", then" and dashes: "it wrote 30 posts" + "11 of them were the same". */
  parts: string[];
}

export type BriefField = keyof ContentBrief;
export type BriefPhrases = Record<BriefField, Phrase>;

/* ---------------------------- Tidying ---------------------------------- */

const LEAD_IN =
  /^(?:(?:i (?:want|need|would like)|i'd like|i'm going) to (?:make|do|film|talk|post|write)(?: (?:a|an|my))?(?: (?:short|quick|new))?(?: (?:reel|video|post|carousel))? (?:about|on|showing) |(?:(?:a|my|this|the|next|quick) )*(?:reel|video|post|clip|carousel|topic|idea)(?: is)? ?(?:about|on|:) |topic: ?|about )/i;

const FILLER = "(?:(?:so|ok|okay|well|basically|honestly|anyway|i guess),? )*";
/** What people say on the way to the point. "I thought" and "I felt" stay: they change what the sentence means. */
const RAMBLE: readonly RegExp[] = [
  new RegExp(`^${FILLER}i(?:'m| am| was|'ve been| have been| keep) (?:just |always |still )?(?:thinking|wondering) (?:about |of )?(?:the fact that |that |how (?!to\\b|much\\b|many\\b|long\\b|often\\b))?`, "i"),
  new RegExp(`^${FILLER}(?:i(?:'ve| have)? (?:just |really )?(?:realised|realized|noticed|learned|learnt|found out|found|reckon|believe|think|feel like) that |i (?:think|reckon) (?!about |of |it through)|i feel like |what i(?:'ve| have)? (?:learned|learnt|found|realised|realized|noticed) (?:is|was) (?:that )?)`, "i"),
  new RegExp(`^${FILLER}(?:nobody|no one) (?:ever )?(?:tells?|told|warns?|warned) (?:you|us|me)(?: about)?(?: this| that| it)?,? but `, "i"),
  new RegExp(`^${FILLER}(?:the thing|the truth|my point) is(?:, (?:that )?| that )`, "i"),
];

/** "so i was thinking about how the first draft is always bad" is about the first draft. */
function toThePoint(text: string): string {
  const short = RAMBLE.reduce((rest, pattern) => rest.replace(pattern, ""), text);
  return short.split(" ").length >= 2 ? short : text;
}

/** "I believe that…" and "I was thinking about how…" are always followed by a whole sentence. */
function introducesSentence(raw: string): boolean {
  const lead = RAMBLE.map((pattern) => pattern.exec(raw)?.[0] ?? "").find(Boolean) ?? "";
  return /\b(?:that|how|but|think|reckon|like|is|was),? $/i.test(lead);
}

const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D\u20E3]+/gu;

function stripMarkup(raw: string): string {
  return normalize(raw)
    .replace(/<[^>\n]*>/g, " ")
    .replace(/\[([^\]\n]+)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, "$1")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/^[ \t]*(?:[-*\u2022>]+|#+|\d{1,2}[.)])[ \t]+/gm, "")
    .replace(/(^|\s)#(?=\p{L})/gu, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/[ \t]*(?:\|[ \t]*)+/g, ", ")
    .replace(EMOJI, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

type Casing = "normal" | "title" | "shouted";

function casingOf(text: string): Casing {
  const letters = text.replace(/[^\p{L}]/gu, "");
  const capitals = text.replace(/[^\p{Lu}]/gu, "").length;
  if (letters.length > 6 && capitals > letters.length * 0.8) return "shouted";
  const long = text.split(/\s+/).filter((word) => /^\p{L}{4,}/u.test(word));
  const capitalized = long.filter((word) => /^\p{Lu}\p{Ll}/u.test(word));
  return long.length >= 3 && capitalized.length >= long.length * 0.8 ? "title" : "normal";
}

/** A capital on the first word only counts as a name if the word isn't an ordinary one. */
function lowerFirst(text: string, names: ReadonlySet<string>): string {
  const first = text.split(" ")[0]!;
  if (/^.+\p{Lu}/u.test(first) || names.has(first.replace(/'s$/, ""))) return text;
  const ownerIsName = /^\p{Lu}\p{Ll}+'s$/u.test(first) && !/^(?:it|that|today|tomorrow|women|men|children|people|baby|dog|cat|here|there|what|who|he|she|let|everyone|everybody|everything|nobody|nothing|someone|somebody|something)'s$/i.test(first);
  return ownerIsName ? text : restoreCase(first) + text.slice(first.length);
}

/** "may" and "march" are left alone. They're usually something else. */
const DATES = /\b(?:january|february|april|june|july|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|christmas|easter)s?\b/g;

function fixCase(text: string, casing: Casing, names: ReadonlySet<string>): string {
  if (casing === "normal") return lowerFirst(text, names).replace(/(^|\s)i(?=\s|'(?:m|ve|ll|d)\b)/g, "$1I").replace(DATES, capitalize);
  return text
    .split(" ")
    .map((word) => (casing === "title" && /^.+\p{Lu}/u.test(word) ? word : word.replace(/[\p{L}\p{N}'\u2019]+/gu, restoreCase)))
    .join(" ");
}

function tidySentence(text: string, casing: Casing, names: ReadonlySet<string>): string {
  const bare = toThePoint(text.replace(LEAD_IN, ""))
    .replace(/^,\s*/, "")
    // Nobody says a bracket out loud, and it's an aside by the writer's own marking.
    .replace(/(\S) \([^()]*\)/g, "$1")
    .replace(/^["'\s(]+(?=[^"']*$)|^"([^"]*)"$/, "$1")
    .replace(/[\s.,;:!\u2026]+$/, "")
    .trim();
  return bare ? fixCase(bare, casing, names) : "";
}

/** Longer than this and it is a paragraph, not an answer in a form field. */
const MAX_CHARS = 1200;
/** And nobody gets further than this through one box in a single reel. */
const MAX_SENTENCES = 8;

/** Capitals in the middle of a sentence are names: "Rightmove" in "I put it on Rightmove". */
function namesIn(texts: readonly string[]): ReadonlySet<string> {
  const found = new Set<string>();
  for (const text of texts) {
    if (casingOf(text) !== "normal") continue;
    for (const match of text.matchAll(/[\p{Ll},] (\p{Lu}\p{Ll}+)/gu)) found.add(match[1]!);
  }
  return found;
}

/* ---------------------------- Reading ---------------------------------- */

const JOINT = /(?:,? (?:and then|but then|and|but|so|then)|;| [\u2013\u2014-]) /g;

/** Breaks a sentence where a new clause starts, and nowhere else: lists stay whole. */
function breakAtJoints(text: string): string[] {
  const parts: string[] = [];
  let from = 0;
  for (const match of text.matchAll(JOINT)) {
    const right = text.slice(match.index + match[0].length);
    const { shape } = readShape(right);
    const standsAlone = shape === "statement" || shape === "order" || (shape === "action" && !/^(?:and|or)$/.test(match[0].trim()));
    if (!standsAlone || match.index <= from) continue;
    parts.push(text.slice(from, match.index).replace(/,$/, ""));
    from = match.index + match[0].length;
  }
  return [...parts, text.slice(from)];
}

function endsPlural(text: string, shape: PhraseShape): boolean {
  if (shape !== "thing") return false;
  const words = text.toLowerCase().split(" ");
  const cut = words.findIndex((word, index) => index > 0 && CLAUSE_OPENERS.has(word));
  const head = (cut === -1 ? words : words.slice(0, cut)).filter(Boolean);
  const stopAt = head.findIndex((word, index) => index > 0 && /^(?:in|on|for|with|of|from|to|at|by)$/.test(word));
  const noun = (stopAt === -1 ? head : head.slice(0, stopAt)).at(-1) ?? "";
  const counted = isNumber(words[0]!) && words[0] !== "one";
  return counted || /[^su']s$/.test(noun) || /^(?:people|men|women|children|kids)$/.test(noun);
}

function empty(): Phrase {
  return { text: "", shape: "empty", firstPerson: false, plural: false, clause: null, sentences: [], parts: [] };
}

interface ReadOptions {
  /** "past" for the boxes that ask what happened, "statement" for the one that asks what people claim. */
  expect?: Expect;
  /** Words known to be names, so they keep their capital at the start. */
  names?: ReadonlySet<string>;
}

export function readPhrase(raw: string | undefined, { expect = "anything", names = new Set() }: ReadOptions = {}): Phrase {
  const plain = stripMarkup((raw ?? "").slice(0, MAX_CHARS)).replace(/\s[\u2013\u2014]\s?|\u2014/g, ", ");
  if (!/[\p{L}\p{N}]/u.test(plain)) return empty();
  const casing = casingOf(plain);
  const all = splitSentences(plain)
    .map((item) => tidySentence(item.text, casing, names))
    .filter(Boolean)
    .slice(0, MAX_SENTENCES);
  const text = all[0]?.replace(/^(?:(?:that|because|so|and|but|well|basically|honestly),? (?=\S+ ))+/i, "") ?? "";
  if (!text) return empty();

  const { shape, clause } = readShape(text, expect === "anything" && introducesSentence(plain) ? "statement" : expect);
  const said = shape === "order" ? text.replace(/^to /i, "") : text;
  return {
    text: said,
    shape,
    firstPerson: /^(?:i|we|my|our|i'm|i've|we've|we're)\b/i.test(said),
    plural: endsPlural(said, shape),
    clause: clause ?? clauseInside(said, shape),
    sentences: [said, ...all.slice(1)],
    parts: [said, ...all.slice(1)].flatMap(breakAtJoints),
  };
}

/** The sentence inside "whether a stronger gummy works better". */
function clauseInside(text: string, shape: PhraseShape): Clause | null {
  if (shape !== "clause") return null;
  const inner = text.split(" ").slice(1).join(" ");
  return readVerb(inner.split(" ")[0] ?? "").length > 0 && /^(?:what|who|which)\b/i.test(text) ? null : readShape(inner, "statement").clause;
}

const ATTRIBUTION =
  /^\s*["']?(?:everyone|everybody|people|they|some people|most people|the internet|experts?|doctors?|the (?:label|packet|box|ad|website)|it) (?:always |all |just )?(?:says?|thinks?|believes?|claims?|promises?|tells? (?:you|us|me)|swears?)(?: that)?,? /i;

/** Words the creator capitalised mid-sentence: "Rightmove" in "I put it on Rightmove". */
export function namesInBrief({ topic, claim, did, found, stakes, takeaway }: ContentBrief): ReadonlySet<string> {
  return namesIn([topic, claim, did, found, stakes, takeaway].flatMap((text) => (text ? [text.slice(0, MAX_CHARS)] : [])));
}

export function readBrief(brief: ContentBrief): BriefPhrases {
  const { topic, claim, did, found, stakes, takeaway } = brief;
  const names = namesInBrief(brief);
  return {
    topic: readPhrase(topic, { names }),
    // "Everyone says cardio burns fat" is the claim plus who says it. The writers say who.
    claim: readPhrase(claim?.replace(ATTRIBUTION, ""), { names, expect: "statement" }),
    did: readPhrase(did, { names, expect: "past" }),
    found: readPhrase(found, { names, expect: "past" }),
    stakes: readPhrase(stakes, { names }),
    takeaway: readPhrase(takeaway, { names }),
  };
}

export { asQuestion, assumedIn, deny, toBase, type Doubt } from "./brief/ask";
export { anyOne, bareName, isPluralName, makesClaims, nameIt, nameOf, purposeOf, subjectIn, thisOne } from "./brief/name";
export {
  asClaim,
  asFinding,
  asFirstPerson,
  asInstruction,
  asOrder,
  asStakes,
  asStory,
  asTopic,
  asYouDo,
  fullSentence,
  trimTail,
} from "./brief/place";
export { coreOf, figuresIn, fromFigure, neededIn, promiseIn, spellNumber, type Figure } from "./brief/quote";
export type { Clause, PhraseShape } from "./brief/shape";
