import { readNumber } from "../../lexicons/numbers";
import { thousands } from "../../text";
import type { Corpus, SpokenDoc, SpokenLine } from "./corpus";

/**
 * A line laid out for pattern matching: one space between words, numbers as
 * digits, straight apostrophes, and punctuation as its own token so a pattern
 * can't run across a comma. `span()` maps a match back to the pasted text.
 */
export interface SaidLine {
  doc: number;
  line: SpokenLine;
  text: string;
  /** Where a match over `text` sits in the original transcript. */
  span(from: number, length: number): { start: number; end: number };
}

interface Token {
  text: string;
  start: number;
  end: number;
}

/** "A two pound pot" and "in 2019": here the number isn't a count, so it stays as it was said. */
const ONE_UNIT = /^(?:pound|dollar|euro|minute|hour|day|week|month|year|metre|meter|litre|liter|foot|inch|kilo|gram|mile|step|part|bedroom|person)$/;
const isYear = (raw: string) => /^(?:19|20)\d{2}$/.test(raw);

function tokensOf(doc: SpokenDoc, line: SpokenLine): Token[] {
  const keys = line.words.map((word) => word.key);
  const tokens: Token[] = [];
  let at = 0;
  while (at < line.words.length) {
    const word = line.words[at]!;
    const gap = at === 0 ? doc.text.slice(line.start, word.start) : doc.text.slice(line.words[at - 1]!.end, word.start);
    const mark = /["\u201C\u201D]/.test(gap) ? '"' : /[,;:()\u2013\u2014]/.test(gap) ? "," : "";
    if (mark) tokens.push({ text: mark, start: word.start, end: word.start });

    // "One" on its own is a pronoun more often than a count.
    const spoken = /^(?:one|a)$/.test(word.key) ? null : readNumber(keys, at);
    const number = spoken && !isYear(word.key) && !ONE_UNIT.test(keys[at + spoken.length] ?? "") ? spoken : null;
    const last = line.words[at + (number?.length ?? 1) - 1]!;
    const raw = doc.text.slice(word.start, last.end);
    const sign = /[\u00A3$\u20AC\u20B9\u00A5]/.test(doc.text[word.start - 1] ?? "") ? doc.text[word.start - 1]! : "";
    const percent = number && doc.text[last.end] === "%" ? "%" : "";
    tokens.push({
      text: number ? `${sign}${thousands(number.value)}${percent}` : raw.replace(/[\u2018\u2019]/g, "'").replace(/[\u200B-\u200D\u2060\uFEFF]/g, ""),
      start: word.start - sign.length,
      end: last.end + percent.length,
    });
    at += number?.length ?? 1;
  }
  return tokens;
}

export function sayLines(corpus: Corpus): SaidLine[] {
  return corpus.docs.flatMap((doc, index) =>
    doc.lines.map((line) => {
      const tokens = tokensOf(doc, line);
      const text = tokens.map((token) => token.text).join(" ");
      return {
        doc: index,
        line,
        text,
        span(from: number, length: number) {
          const before = (part: string) => (part.match(/ /g) ?? []).length;
          const first = tokens[before(text.slice(0, from))]!;
          const last = tokens[before(text.slice(0, from + length))] ?? tokens.at(-1)!;
          return { start: first.start, end: last.end };
        },
      };
    }),
  );
}

/** "tool" to "tools", "company" to "companies". */
export function pluralOf(noun: string): string {
  if (/(?:s|x|z|ch|sh)$/i.test(noun)) return /[^s]s$/i.test(noun) ? noun : `${noun}es`;
  if (/[^aeiou]y$/i.test(noun)) return `${noun.slice(0, -1)}ies`;
  const odd: Record<string, string> = { person: "people", child: "children", woman: "women", man: "men", loaf: "loaves", shelf: "shelves" };
  return odd[noun.toLowerCase()] ?? `${noun}s`;
}
