/** Ranking for Cmd+K, free of React so it can be tested. */
import { fold } from "@/lib/query";
import type { Lead } from "@/lib/types";

/** How a word can fit a piece of text, best first. */
const EXACT = 100;
const STARTS = 80;
const WORD_STARTS = 60;
const INSIDE = 25;
/** Letters in order with some left out: "pipline", "whitlok". */
const LOOSE = 10;

const LETTER = /[\p{L}\p{N}]/u;

function startsWord(text: string, at: number): boolean {
  return at === 0 || !LETTER.test(text[at - 1]);
}

function isLooseFit(word: string, text: string): boolean {
  if (word.length < 4) return false;
  return text.split(/[^\p{L}\p{N}]+/u).some((candidate) => {
    if (candidate[0] !== word[0] || candidate.length > word.length + 2) return false;
    let next = 0;
    for (const letter of candidate) if (letter === word[next]) next += 1;
    return next === word.length;
  });
}

/** 0 when the word is not in the text at all. Both have to be folded already. */
function fitOf(word: string, text: string, loose: boolean): number {
  if (text === word) return EXACT;
  if (text.startsWith(word)) return STARTS;
  let at = text.indexOf(word);
  const inside = at !== -1;
  while (at !== -1) {
    if (startsWord(text, at)) return WORD_STARTS;
    at = text.indexOf(word, at + 1);
  }
  if (inside) return word.length > 1 ? INSIDE : 0;
  return loose && isLooseFit(word, text) ? LOOSE : 0;
}

/** "555-0134" and "(214)" are phone numbers in the making; "3-tab" is not. */
function phoneDigits(word: string): string {
  const digits = word.replace(/\D/g, "");
  return digits.length >= 3 && /^[\d()+.-]+$/.test(word) ? digits : "";
}

function phoneFit(digits: string, phone: string): number {
  if (!digits) return 0;
  if (phone.endsWith(digits)) return EXACT;
  if (phone.startsWith(digits)) return STARTS;
  return phone.includes(digits) ? WORD_STARTS : 0;
}

function wordsOf(query: string): string[] {
  return fold(query).split(/\s+/).filter(Boolean);
}

interface Field<Name extends string> {
  name: Name;
  fit: (word: string) => number;
  weight: number;
}

/** Every word has to fit somewhere. Returns the total and the field that fitted best. */
function scoreFields<Name extends string>(
  words: string[],
  fields: Field<Name>[],
): { score: number; field: Name } | null {
  let score = 0;
  let best = 0;
  let field = fields[0].name;
  for (const word of words) {
    let top = 0;
    for (const candidate of fields) {
      const value = candidate.fit(word) * candidate.weight;
      top = Math.max(top, value);
      if (value > best) {
        best = value;
        field = candidate.name;
      }
    }
    if (top === 0) return null;
    score += top;
  }
  return { score: score / words.length, field };
}

const textField = <Name extends string>(
  name: Name,
  text: string,
  weight: number,
  loose = false,
): Field<Name> => {
  const folded = fold(text);
  return { name, weight, fit: (word) => fitOf(word, folded, loose) };
};

interface Searchable {
  title: string;
  group?: string;
  keywords?: string[];
}

export interface Match<T> {
  item: T;
  score: number;
}

/** Commands that fit, best first. Equal ones keep the order they came in. */
export function searchCommands<T extends Searchable>(commands: T[], query: string): Match<T>[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  return commands
    .flatMap((item) => {
      const result = scoreFields(words, [
        textField("title", item.title, 1, true),
        ...(item.keywords ?? []).map((keyword) => textField("keyword", keyword, 0.7)),
        textField("group", item.group ?? "", 0.3),
      ]);
      return result ? [{ item, score: result.score }] : [];
    })
    .sort((a, b) => b.score - a.score);
}

export type ContactField = "name" | "company" | "phone" | "need" | "city";

interface ContactMatch extends Match<Lead> {
  /** What fitted, so the row can show it. */
  field: ContactField;
}

/** Contacts that fit, best first. A tie goes to whoever was active last. */
export function searchContacts(leads: Lead[], query: string): ContactMatch[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  return leads
    .flatMap((lead) => {
      const phone = lead.phone.replace(/\D/g, "");
      const result = scoreFields<ContactField>(words, [
        textField("name", lead.name, 1, true),
        textField("company", lead.company ?? "", 0.9, true),
        { name: "phone", weight: 0.95, fit: (word) => phoneFit(phoneDigits(word), phone) },
        textField("city", lead.city, 0.55),
        textField("need", lead.need, 0.5),
      ]);
      return result ? [{ item: lead, ...result }] : [];
    })
    .sort((a, b) => b.score - a.score || b.item.lastActivityAt - a.item.lastActivityAt);
}

/** Splits text into plain and matching runs. Matching runs are the odd ones. */
export function splitMatches(text: string, query: string): string[] {
  const folded = fold(text);
  const words = wordsOf(query).filter((word) => folded.includes(word));
  if (words.length === 0 || folded.length !== text.length) return [text];
  const pattern = words
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const runs: string[] = [];
  let from = 0;
  for (const match of folded.matchAll(new RegExp(pattern, "g"))) {
    runs.push(
      text.slice(from, match.index),
      text.slice(match.index, match.index + match[0].length),
    );
    from = match.index + match[0].length;
  }
  return [...runs, text.slice(from)];
}
