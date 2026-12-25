import type { Phrase } from "../brief";
import { capitalize } from "../text";
import { isNumber, type Clause } from "./shape";
import { baseOf, guessBase, isVerb, readVerb, verbForm } from "./verbs";
import { ADJECTIVES, ADVERBS, BE, DETERMINERS, HAVE, MODALS, NOUN_OR_VERB, PREPOSITIONS, SUBJECT_PRONOUNS } from "./words";

/** Turns what somebody typed into a question, or turns a belief round. */

export type Doubt = "" | "really" | "actually";

function helperFor(verb: string): { helper: string; base: string } | null {
  const reading = readVerb(verb)[0];
  const guessed = guessBase(verb);
  if (!reading) return guessed ? { helper: "does", base: guessed } : null;
  if (isVerb(verb, "base")) return { helper: "do", base: verb };
  return { helper: reading.form === "s" ? "does" : "did", base: reading.base };
}

/** True when the verb can simply swap places with the subject: "is", "can", "has been". */
function swaps({ verb, rest, negative }: Clause): boolean {
  const next = rest.split(" ")[0] ?? "";
  if (BE.has(verb) || MODALS.has(verb)) return true;
  // "It doesn't work" has a helper. "It does all the work" doesn't.
  if (/^(?:do|does|did)$/.test(verb)) return negative || isVerb(next, "base");
  return HAVE.has(verb) && (isVerb(next, "participle") || /^(?:been|never|always)$/.test(next));
}

function haveHelper(clause: Clause): { helper: string; base: string } | null {
  const helpers: Record<string, string> = { have: "do", has: "does", had: "did", do: "do", does: "does", did: "did" };
  const helper = helpers[clause.verb];
  return helper ? { helper, base: /^d/.test(clause.verb) ? "do" : "have" } : null;
}

function invert(clause: Clause, doubt = ""): string | null {
  const put = (...words: string[]) => words.filter(Boolean).join(" ");
  if (swaps(clause)) return put(clause.verb, clause.subject, doubt, clause.rest);
  const support = haveHelper(clause) ?? helperFor(clause.verb);
  return support ? put(support.helper, clause.subject, doubt, support.base, clause.rest) : null;
}

/** Keeps the "not" and the "never". "Why do the numbers add up?" would ask the opposite. */
function invertWhole(clause: Clause): string | null {
  const isNot = clause.negative && !/\bnever\b/.test(`${clause.adverb} ${clause.rest}`);
  if (!isNot) return invert(clause, clause.adverb);
  const short = { can: "can't", will: "won't" }[clause.verb] ?? `${clause.verb}n't`;
  return clause.verb === "am" ? null : [short, clause.subject, clause.adverb, clause.rest].filter(Boolean).join(" ");
}

function ask(text: string): string {
  return `${capitalize(text.replace(/[.?!\s]+$/, ""))}?`;
}

/**
 * "Do melatonin gummies help you sleep?" Null when there is no question to be had.
 * `doubt` goes where a sceptic would lean on it: "Do you really need an oven?"
 */
export function asQuestion(phrase: Phrase, doubt: Doubt = ""): string | null {
  const { shape, text, clause } = phrase;
  if (shape === "question") return ask(text);
  const either = /^(.+?) (?:vs|versus|or) (.+)$/i.exec(text);
  if (either && (shape === "thing" || shape === "doing")) return ask(`${either[1]} or ${either[2]}`);
  if (shape === "statement") return clause && !phrase.firstPerson ? askFrom(clause, doubt) : null;
  if (shape === "doing") return askHow(text, doubt);
  if (shape === "clause") return clauseQuestion(phrase, doubt);
  if (shape === "thing" && /^the (?:best|worst|right|easiest|cheapest|fastest|truth) /i.test(text)) return ask(`what's ${text}`);
  return null;
}

function askFrom(clause: Clause, doubt: string): string | null {
  if (/^(?:nobody|nothing|none|no)\b/i.test(clause.subject)) return null;
  // "Your hair isn't dry, it's dehydrated": the question stops at the first half.
  const rest = clause.rest.split(/,? (?:and|but|so) (?=\S+ \S+)|, (?=(?:it|they|you|that|he|she)(?:'s|'re| is| are) )/)[0]!;
  if (clause.adverb === "never" || /^never\b/.test(rest)) {
    return ask(["is it true that", clause.subject, clause.adverb, clause.verb, rest].filter(Boolean).join(" "));
  }
  // "Do you really only need sunscreen in summer?" Without "only" it's a different question.
  const inverted = invert({ ...clause, rest }, [doubt, clause.adverb].filter(Boolean).join(" "));
  return inverted ? ask(inverted) : null;
}

/** Things that go wrong are asked about differently: "What do you do about getting paid late?" */
const TROUBLE = /\b(?:late|losing|failing|falling|wasting|breaking|arguing|struggling|worrying|forgetting|overthinking|burning out)\b/i;
/** A limit makes people doubt it can be done: "in a bag", "at 40", "without a gym", "your own hair". */
const LIMIT = /\b(?:in (?:a|an|one|under)|on (?:a|an|your|one)|with (?:a|one|no|just)|without|at \d|for (?:under|less)|your own|alone|by yourself)\b/i;

function askHow(doing: string, doubt: string): string | null {
  if (TROUBLE.test(doing)) return ask(`what do you do about ${doing}`);
  const base = toBase(doing);
  if (!base) return null;
  const doubtful = LIMIT.test(doing) || doing.split(" ").some((word) => isNumber(word.toLowerCase()));
  return ask(doubtful ? ["can you", doubt, base].filter(Boolean).join(" ") : `how do you ${base}`);
}

function clauseQuestion({ text, clause }: Phrase, doubt: string): string | null {
  const [opener = "", ...rest] = text.split(" ");
  const word = opener.toLowerCase();
  if (rest[0] === "to") return ask(`${word} ${word === "how" ? "do" : "should"} you ${rest.slice(1).join(" ")}`);
  const amount = howMuch(text);
  if (amount) return amount;
  if (!clause) return /^(?:what|who|which)$/.test(word) && !SUBJECT_PRONOUNS.has(rest[0]?.toLowerCase() ?? "") ? ask(text) : null;
  if (word === "whether" || word === "if") return askFrom(clause, doubt);
  const inverted = invertWhole(clause);
  if (!inverted) return null;
  // "how I edit my videos" is a title already. "How do I edit my videos?" is somebody else's question.
  const aboutThem = /^(?:i|we|my|our)\b/i.test(clause.subject);
  if (/^(?:why|how|when|where)$/.test(word) && !aboutThem) return ask(`${word} ${inverted}`);
  return null;
}

/** "how much protein you need" to "How much protein do you need?" */
function howMuch(text: string): string | null {
  const [, amount = "", subject = "", verb = "", rest = ""] = /^(how (?:much|many|long|often)(?: [\p{L}-]+){0,2}?) (you|we|they|people) (\p{L}+)\b(.*)$/iu.exec(text) ?? [];
  if (!amount) return null;
  if (MODALS.has(verb)) return ask(`${amount} ${verb} ${subject}${rest}`);
  return isVerb(verb, "base") ? ask(`${amount} do ${subject} ${verb}${rest}`) : null;
}

/**
 * "why do cats knead" to "cats knead", and "why is my bread so dense" to "my
 * bread is so dense". Null when the subject can't be told from what follows it.
 */
export function assumedIn({ text, shape }: Phrase): string | null {
  const [, helper = "", rest = ""] = /^why (do|does|is|are) ([^?]+)/i.exec(shape === "question" ? text : "") ?? [];
  if (!rest || helper.toLowerCase() === "do") return rest || null;
  const words = rest.trim().split(" ");
  const acts = (word: string) => isVerb(word, "base") && !NOUN_OR_VERB.has(word);
  const describes = (word: string) => ADJECTIVES.has(word) || ADVERBS.has(word) || DETERMINERS.has(word) || isVerb(word, "ing");
  const at = words.findIndex((word, index) => index > 0 && (helper.toLowerCase() === "does" ? acts(word) : describes(word)));
  if (at === -1) return null;
  const [subject, tail] = [words.slice(0, at), words.slice(at)];
  return [...subject, ...(helper.toLowerCase() === "does" ? [verbForm(tail[0]!, "s"), ...tail.slice(1)] : [helper, ...tail])].join(" ");
}

/** "You do not need an oven for a proper roast". Null when it already says no, or when "not" would twist it. */
export function deny(phrase: Phrase): string | null {
  const { clause } = phrase;
  if (phrase.shape !== "statement" || !clause || clause.negative || phrase.firstPerson) return null;
  if (/^(?:every|all|most|no|some|any|only|both|nothing|never)/i.test(clause.subject)) return null;
  if (clause.verb === "can") return `${clause.subject} cannot ${clause.rest}`.trim();
  if (swaps(clause)) return `${clause.subject} ${clause.verb} not ${clause.rest}`.trim();
  const support = haveHelper(clause) ?? helperFor(clause.verb);
  return support ? `${clause.subject} ${support.helper} not ${support.base} ${clause.rest}`.trim() : null;
}

/** "growing potatoes" to "grow potatoes", "potty training a toddler" to "potty train a toddler". */
export function toBase(doing: string): string | null {
  const words = doing.split(" ");
  const at = isVerb(words[0] ?? "", "ing") ? 0 : 1;
  const base = isVerb(words[at] ?? "", "ing") ? baseOf(words[at]!) : null;
  return base ? words.map((word, index) => (index === at ? base : word)).join(" ") : null;
}

/** Where a sentence can lose its tail and still stand: before "in", "for", "with" and the like. */
export function isTailStart(word: string): boolean {
  return PREPOSITIONS.has(word.toLowerCase()) && !/^(?:of|to|up|down|out|off|than|as|like)$/i.test(word);
}
