import type { PlainText, Span } from "./text";

/**
 * A rule is a regular expression over plain text (see `text.ts`) that only ever
 * matches whole words. " .. " stands for up to six words in the same sentence:
 *
 *   "smells? .. gas"   matches "smell a little gas" but not "smell it . gas is off"
 */
export type Rule = string;

const GAP = "(?: [^ .?]+){0,6}? ";
const compiled = new Map<Rule, RegExp>();

function compile(rule: Rule): RegExp {
  let regex = compiled.get(rule);
  if (!regex) {
    regex = new RegExp(`(?<![^ ])(?:${rule.replaceAll(" .. ", GAP)})(?![^ ])`, "g");
    compiled.set(rule, regex);
  }
  regex.lastIndex = 0;
  return regex;
}

export interface Match {
  span: Span;
  /** The capture groups, as plain text. */
  groups: (string | undefined)[];
}

function toMatch(text: PlainText, match: RegExpExecArray): Match {
  return {
    span: text.spanOf(match.index, match.index + match[0].length),
    groups: match.slice(1),
  };
}

export function findFirst(text: PlainText, rules: readonly Rule[]): Match | undefined {
  for (const rule of rules) {
    const match = compile(rule).exec(text.plain);
    if (match) return toMatch(text, match);
  }
  return undefined;
}

export function findAll(text: PlainText, rule: Rule): Match[] {
  return [...text.plain.matchAll(compile(rule))].map((match) => toMatch(text, match));
}

/** Joins the words of a list into one alternative: anyOf("roof shingles") -> "(?:roof|shingles)". */
export function anyOf(words: string): Rule {
  return `(?:${words.trim().split(/\s+/).join("|")})`;
}

const NUMBER_WORDS =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );
const SPANISH_NUMBER_WORDS = "cero una dos tres cuatro cinco seis siete ocho nueve diez".split(" ");

/** Reads digits, English up to twenty and Spanish up to ten. */
export function toNumber(word: string): number {
  const at = Math.max(NUMBER_WORDS.indexOf(word), SPANISH_NUMBER_WORDS.indexOf(word));
  return at === -1 ? Number(word) : at;
}
