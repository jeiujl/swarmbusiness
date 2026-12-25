import type { Phrase } from "../brief";
import { isNumber, type Clause } from "./shape";
import { baseOf, isVerb, verbForm } from "./verbs";
import { ADVERBS, CLAUSE_OPENERS, DETERMINERS, NOUN_OR_VERB, PREPOSITIONS } from "./words";

/** The short pieces of a brief worth quoting. */

const MAX_CORE_WORDS = 5;

export interface Figure {
  /** "30 posts" */
  text: string;
  /** "30" */
  number: string;
}

/** Every number with the thing it counts: "30 posts", "fifty minutes", "11 of them". */
export function figuresIn(text: string): Figure[] {
  const all = text.split(/\s+/);
  const plain = all.map((raw) => raw.replace(/^["'(]+|[.,;:!?"')]+$/g, ""));
  const out: Figure[] = [];
  for (let i = 0; i < all.length; i++) {
    const number = plain[i]!;
    if (!number || !isNumber(number.toLowerCase())) continue;
    const last = out.at(-1);
    if (last && i > 0 && isNumber(plain[i - 1]!.toLowerCase()) && !/[.,;:]$/.test(all[i - 1]!)) continue;
    let end = i + 1;
    while (end < all.length && isNumber(plain[end]!.toLowerCase()) && !/[.,;:]$/.test(all[end - 1]!)) end++;
    const counted = countedAfter(plain, all, end);
    out.push({ text: [...plain.slice(i, end), ...counted].join(" "), number: plain.slice(i, end).join(" ") });
  }
  return out;
}

function countedAfter(plain: readonly string[], all: readonly string[], from: number): string[] {
  if (/[.,;:!?]$/.test(all[from - 1] ?? "")) return [];
  const next = plain[from]?.toLowerCase() ?? "";
  const second = plain[from + 1]?.toLowerCase() ?? "";
  if (next === "of") return plain.slice(from, from + (DETERMINERS.has(second) ? 3 : 2));
  if (!next || PREPOSITIONS.has(next) || CLAUSE_OPENERS.has(next) || ADVERBS.has(next) || /^(?:and|or|but|is|are|was|were)$/.test(next)) return [];
  const isPluralNoun = /[^su]s$/.test(second) && (!isVerb(second, "s") || NOUN_OR_VERB.has(baseOf(second) ?? ""));
  const describes = /^(?:whole|single|big|small|little|simple|full|extra|more)$/.test(next) || (!/s$/.test(next) && isPluralNoun);
  return plain.slice(from, from + (describes && !/[.,;:!?]$/.test(all[from]!) ? 2 : 1));
}

/** Belong to the verb in front of them: "burn out", "wake up". */
const PARTICLE = /^(?:up|out|off|down|away|back|over|apart|together|alone|better|worse)$/;

/** "will run your meetings" to "runs your meetings", the way people quote an advert. */
function quoteVerb({ verb, rest, negative }: Clause): string[] {
  const [next = "", ...more] = rest.split(" ");
  if (negative) return [verb === "can" ? "cannot" : `${verb} not`, ...rest.split(" ")];
  const does = /^(?:will|can)$/.test(verb) ? verbForm(next, "s") : null;
  return does ? [does, ...more] : [verb, ...rest.split(" ")];
}

/** The short piece of a claim worth quoting: "one click", "runs your meetings". Null when there isn't one. */
export function coreOf(phrase: Phrase): string | null {
  const { shape, text, clause } = phrase;
  if (shape === "quality" && text.split(" ").length <= MAX_CORE_WORDS) return text;
  if (shape !== "statement" && shape !== "action") return null;
  const figure = figuresIn(text)[0];
  if (figure && !/^\d+x\b/i.test(figure.text) && /[ $£€%]|\d\p{L}/u.test(figure.text)) return figure.text;
  if (!clause || text.split(" ").length <= MAX_CORE_WORDS) return text.split(" ").length <= MAX_CORE_WORDS ? text : null;

  const said = quoteVerb(clause);
  const cut = said.findIndex((word, index) => index > 0 && PREPOSITIONS.has(word.toLowerCase()) && !PARTICLE.test(word));
  const act = cut === -1 ? said : said.slice(0, cut);
  const isPronoun = /^(?:it|this|that|they|you)$/i.test(clause.subject);
  const whole = isPronoun ? act : [clause.subject, clause.adverb, ...act];
  const core = whole.filter(Boolean).join(" ");
  // "you need an oven" cut from its "you" reads as an order, so it keeps it.
  const kept = clause.subject.toLowerCase() === "you" ? `you ${core}` : core;
  return kept.split(" ").length <= MAX_CORE_WORDS && act.length > 1 ? kept : null;
}

/** "an oven" from "you need an oven for a proper roast": the thing the claim says you can't do without. */
export function neededIn(claim: Phrase): string | null {
  const { clause } = claim;
  if (!clause || clause.negative || !/^(?:need|needs|have|has)$/.test(clause.verb)) return null;
  if (/^(?:you|people|everyone|we|i)$/i.test(clause.subject) === false || /^to\b/i.test(clause.rest)) return null;
  const words = clause.rest.split(" ");
  const cut = words.findIndex((word, index) => index > 0 && (PREPOSITIONS.has(word.toLowerCase()) || CLAUSE_OPENERS.has(word.toLowerCase())));
  const thing = (cut === -1 ? words : words.slice(0, cut)).join(" ");
  return DETERMINERS.has(words[0]!.toLowerCase()) && words.length > 1 && thing.split(" ").length <= 4 ? thing : null;
}

/** "one click" and "a month of posts" from "one click gives you a month of posts". */
export function promiseIn(claim: Phrase): { from: string; to: string } | null {
  const { clause } = claim;
  if (!clause || clause.negative || !/^(?:gives?|gets?|makes?|means?|brings?|saves?|buys?|earns?)$/.test(clause.verb)) return null;
  const to = clause.rest.replace(/^(?:you|me|us|people) /i, "");
  const isThing = DETERMINERS.has(to.split(" ")[0]!.toLowerCase()) || isNumber(to.split(" ")[0]!.toLowerCase());
  const fits = clause.subject.split(" ").length <= 4 && to.split(" ").length <= 6;
  return isThing && fits && !/^(?:it|this|that|they|you|i)$/i.test(clause.subject) ? { from: clause.subject, to } : null;
}

/** From the number to the end of the thought: "£214 more a month", "eight in a row". Null when the number says nothing alone. */
export function fromFigure(text: string, maxWords = 5): string | null {
  const words = text.replace(/[.!?\s]+$/, "").split(/\s+/);
  // "Day three" is a name, not a count.
  const isName = (index: number) => /^(?:day|week|month|year|step|number|page|part|chapter|clause|episode|room|level|season)$/i.test(words[index - 1] ?? "");
  const at = words.findIndex((word, index) => isNumber(word.toLowerCase().replace(/[.,;:!?"')]+$/, "")) && !isName(index));
  if (at === -1 || /^one$/i.test(words[at]!)) return null;
  const rest = words.slice(at);
  const stopAt = rest.findIndex((word, index) => index > 0 && (/[,;:]$/.test(rest[index - 1]!) || CLAUSE_OPENERS.has(word.toLowerCase()) || /^(?:and|but|or|so)$/i.test(word)));
  let kept = (stopAt === -1 ? rest : rest.slice(0, stopAt)).join(" ").replace(/[,;:]$/, "").split(" ");
  while (kept.length > maxWords) {
    const cut = kept.findLastIndex((word, index) => index > 0 && PREPOSITIONS.has(word.toLowerCase()));
    if (cut === -1) return null;
    kept = kept.slice(0, cut);
  }
  return kept.length > 1 || /[£$€%]/.test(kept[0]!) ? kept.join(" ") : null;
}

const SPELLED =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");

/** "11" to "eleven", up to twenty. Bigger ones stay as figures. */
export function spellNumber(number: string): string {
  return /^\d{1,2}$/.test(number) ? (SPELLED[Number(number)] ?? number) : number;
}
