import { capitalize } from "../text";
import { readPhrase, type Phrase } from "../brief";
import { isNumber } from "./shape";
import { baseOf, isVerb } from "./verbs";
import { ADJECTIVES, ADVERBS, CLAUSE_OPENERS, DETERMINERS, PREPOSITIONS, PRODUCTS, SUBJECT_PRONOUNS } from "./words";

/** What to call the thing a brief is about, first time and every time after. */

const MAX_NAME_WORDS = 5;

/** "the truth about protein powder" is about protein powder. */
const WRAPPER =
  /^(?:(?:the|my|a|an|some|\d+) )?(?:[\p{L}-]+ )?(?:truth|problem|trouble|case|guide|tips?|advice|thoughts|lessons?|basics|science|story|secrets?|everything|facts?|myths?|reality) (?:about|with|of|behind|to|on|for|against) (.+)$/iu;
/** Words that need the rest of the phrase to mean anything: "the best time to post". */
const HOLLOW_HEADS = new Set(
  (
    "time times way ways thing things stuff reason reasons truth problem part place kind type lot lots sort bit idea ideas " +
    "facts secret secrets people person someone something anything everything advice tip tips trick tricks hack hacks " +
    "mistake mistakes lesson lessons day days week weeks month months year years minute minutes hour hours sign signs"
  ).split(" "),
);
const BRANDS = /^(?:ChatGPT|Claude|Gemini|Midjourney|Canva|CapCut|Notion|Figma|Photoshop|Lightroom|Shopify|Etsy|Excel|Google \p{L}+)$/u;

/** "the AI planner" from "the AI planner that fills your whole content calendar". */
export function nameOf(phrase: Phrase): string | null {
  if (phrase.shape === "clause" && phrase.clause) {
    const { subject } = phrase.clause;
    return SUBJECT_PRONOUNS.has(subject.toLowerCase()) ? null : shorten(subject);
  }
  if (phrase.shape === "question") return askedAbout(phrase.text);
  if (phrase.shape !== "thing") return null;
  const inside = WRAPPER.exec(phrase.text)?.[1];
  return inside ? nameOf(readPhrase(inside)) : shorten(phrase.text);
}

/** "oat milk" from "Is oat milk bad for you?" */
function askedAbout(question: string): string | null {
  const all = (/^(?:is|are) ([^?]+)/i.exec(question)?.[1] ?? "").trim().split(" ");
  const end = all.findIndex((word, index) => index > 0 && (ADJECTIVES.has(word) || ADVERBS.has(word) || DETERMINERS.has(word) || word === "worth"));
  const subject = end > 0 ? all.slice(0, end) : [];
  return subject.length > 0 && subject.length <= 4 && !SUBJECT_PRONOUNS.has(subject[0]!.toLowerCase()) ? subject.join(" ") : null;
}

/** "protein powder" from "the truth about protein powder". Anything else stays as it is. */
export function subjectIn(topic: string): string {
  return WRAPPER.exec(topic)?.[1] ?? topic;
}

function shorten(text: string): string | null {
  const all = text.split(" ");
  const cut = all.findIndex((raw, index) => {
    const word = raw.toLowerCase();
    if (index === 0 || word === "of" || word === "and") return false;
    if (word === "from" && /^home$/i.test(all[index + 1] ?? "")) return false;
    if (/[,;:]$/.test(all[index - 1]!)) return true;
    // "a website built with one prompt": what follows says how, not what.
    const saysHow = index > 1 && isVerb(word, "participle") && PREPOSITIONS.has(all[index + 1]?.toLowerCase() ?? "");
    return saysHow || CLAUSE_OPENERS.has(word) || PREPOSITIONS.has(word) || SUBJECT_PRONOUNS.has(word);
  });
  const kept = (cut === -1 ? all : all.slice(0, cut)).join(" ").replace(/[,;:]?(?: (?:and|or|but))?$/i, "").split(" ");
  const counted = isNumber(kept[0]!.toLowerCase()) && kept[0]!.toLowerCase() !== "one";
  const onlyArticle = kept.length === 1 && DETERMINERS.has(kept[0]!.toLowerCase());
  // "the best time" is hollow, "screen time" is a thing.
  const before = kept.at(-2)?.toLowerCase() ?? "";
  const hollow = HOLLOW_HEADS.has(kept.at(-1)!.toLowerCase()) && (!before || DETERMINERS.has(before) || ADJECTIVES.has(before));
  return onlyArticle || hollow || counted || kept.length > MAX_NAME_WORDS ? null : kept.join(" ");
}

const ARTICLE = /^(?:the|a|an|this|that|these|those) /i;
/** There is only one of these, so "this best CRM" and "a best CRM" are both wrong. */
const ONLY_ONE = /^the (?:best|worst|only|first|last|next|right|same|most|\p{L}+(?:i?est)) /iu;

export function isPluralName(name: string): boolean {
  const last = name.split(" ").pop()!.toLowerCase();
  return /[^su']s$/.test(last) || /^(?:people|men|women|children|leaves|knives|teeth|feet)$/.test(last);
}

/** "the AI planner" to "this AI planner". Names, bare nouns and "my" things stay as they are. */
export function thisOne(name: string): string {
  if (!ARTICLE.test(name) || ONLY_ONE.test(name)) return name;
  return name.replace(ARTICLE, isPluralName(name) ? "these " : "this ");
}

/** Said with a vowel first: "an hour", "an SEO tool", "a unicorn". */
function startsWithVowelSound(word: string): boolean {
  if (/^(?:hour|honest|heir)/i.test(word)) return true;
  if (/^(?:uni(?!m|n)|use|usu|eu|one\b|once\b|ubiq)/i.test(word)) return false;
  if (/^[A-Z]{2,}/.test(word)) return /^[AEFHILMNORSX]/.test(word);
  return /^[aeiou]/i.test(word) || /^8|^11\b|^18\b/.test(word);
}

/** "the AI planner" to "an AI planner". */
export function anyOne(name: string): string {
  if (!ARTICLE.test(name) || ONLY_ONE.test(name)) return name;
  const bare = name.replace(ARTICLE, "");
  if (isPluralName(name)) return bare;
  return `${startsWithVowelSound(bare) ? "an" : "a"} ${bare}`;
}

/** Without its article: "AI planner", for a headline or a hashtag. */
export function bareName(name: string): string {
  return name.replace(/^(?:the|a|an|this|that|these|those|my|our|your) /i, "");
}

/** This "it" isn't the thing: "it took three weeks", "it was easy to miss". */
const DUMMY_IT =
  /\bit(?:'s| is| was)? (?:took|takes|turns|turned|seems|seemed|rained|been|feels? like|felt like|time|worth|like|clear|obvious|(?:so |very |really |much )?(?:hard|harder|easy|easier|impossible|better|cheaper|quicker|faster) to)\b/i;

/** "The frame was split and somebody had fixed it": with a noun in front of it, "it" is already spoken for. */
function refersBack(before: string): boolean {
  const words = before.toLowerCase().split(/\s+/).filter(Boolean);
  return words.some((word, index) => index < words.length - 1 && DETERMINERS.has(word) && !SUBJECT_PRONOUNS.has(words[index + 1]!));
}

/** Says the name where the brief says "it" or "them": "I ran it" to "I ran this AI planner". */
export function nameIt(text: string, name: string): string {
  if (DUMMY_IT.test(text)) return text;
  const isPlural = isPluralName(name);
  const match = isPlural ? /\b(of them|they|them)\b/i.exec(text) : /\b(it)('s)?\b/i.exec(text);
  if (!match || refersBack(text.slice(0, match.index))) return text;
  const after = text.slice(match.index + match[0].length);
  const plain = isPlural ? bareName(name) : name;
  const named = `${plain}${!isPlural && match[2] ? " is" : ""}`;
  return text.slice(0, match.index) + (match.index === 0 ? capitalize(named) : named) + after;
}

/** What a product is meant to do, from its own description: "fill your whole content calendar". */
export function purposeOf(phrase: Phrase): string | null {
  const [, verb = "", rest = ""] = /^.+? (?:that|which) (\p{L}+) (.+)$/u.exec(phrase.text) ?? [];
  const base = phrase.shape === "thing" && isVerb(verb, "s") ? baseOf(verb) : null;
  return base && rest.split(" ").length <= 8 ? `${base} ${rest}` : null;
}

/** True for one particular product, so "this planner says…" works. "Gummies" in general don't say anything. */
export function makesClaims(name: string): boolean {
  if (!ARTICLE.test(name) && !BRANDS.test(name)) return false;
  const last = bareName(name).split(" ").at(-1)!.toLowerCase();
  return PRODUCTS.has(last) || PRODUCTS.has(last.replace(/s$/, "")) || BRANDS.test(name);
}
