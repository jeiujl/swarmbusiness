import { readShape } from "../../brief/shape";
import { anyOne } from "../../brief/place";
import { RESULT_PHRASES, RESULT_VERBS } from "../../lexicons/retention";
import { COMMON_WORDS, FUNCTION_WORDS } from "../../lexicons/words";
import { capitalize, countWords } from "../../text";
import { clausesOf } from "./clauses";
import { bare, figuresOf, keysOf } from "./script";

const PERSON = /^(?:mum|mom|dad|sister|brother|son|daughter|friend|client|boss|wife|husband|partner|neighbour|neighbor|teacher|doctor|man|woman|guy|girl|boy|patient|student|customer|nan|gran|grandma|grandad|toddler|baby)$/;

const STILL_SETTING_UP = /\b(?:wanted|want to|decided|signed up|going to|about to|thought i'd|a lot of people|so many people|i've got|i have got|we've got|asked me|told me to)\b/;

/** Who or what it happened to, right in front of the verb: "it gave", "the client paid", "11 of them were". */
const SUBJECT = /^(?:(?:so|and|but|then|now|because|in the end|by \S+|after that|this time|eventually|finally|when \S+(?: \S+){1,3}) )*(?:i|we|it|they|he|she|that|this|(?:the|my|our|their|his|her|this|that) (?:\S+ ){0,2}\S+|\S+ of (?:them|us|these|those|the \S+)) (?:also |only |just |then |even |already |actually )?(\S+)/;

/** Something happened: "It gave me 30 posts." A number and a verb that says it came of something. */
export function isResult(text: string): boolean {
  const said = bare(text);
  if (/\?\s*$/.test(text) || STILL_SETTING_UP.test(said)) return false;
  if (RESULT_PHRASES.test(said)) return true;
  if (figuresOf(text).length === 0) return false;
  return clausesOf(text).some(({ text: clause }) => RESULT_VERBS.has(SUBJECT.exec(bare(clause))?.[1] ?? ""));
}

/** "In ten seconds." and "Nine." finish the line before them, so they travel together. */
export function completesThought(text: string): boolean {
  const said = bare(text);
  if (/\b(?:i|we|you|it|they|he|she)\b/.test(said) || /\?/.test(text)) return false;
  const size = countWords(said);
  return size <= 3 || (size <= 5 && /^(?:in|for|on|from|with|without|every|all|and|just|only|not)\b/.test(said));
}

/** Words that need something said before them, and what would do. */
const POINTS_BACK: readonly (readonly [RegExp, RegExp])[] = [
  [/^(?:he|she|him|his|her|hers|he's|she's|he'd|she'd|he'll|she'll)$/, PERSON],
  [/^(?:they|them|their|theirs|they're|they'd|they've|these|those)$/, /[^su']s$|^(?:people|men|women|children|kids|family|team|everyone|somebody|someone)$/],
  [/^(?:it|it's|it'd|it'll|its|this|that|that's|one|ones|there|mine)$/, /./],
];

/** True when a stranger could follow the line with nothing before it. */
export function isSelfContained(line: string): boolean {
  const keys = keysOf(line);
  return keys.every((key, at) => {
    const needed = POINTS_BACK.find(([pointer]) => pointer.test(key))?.[1];
    if (!needed) return true;
    const before = keys.slice(0, at).filter((word) => !FUNCTION_WORDS.has(word) && !COMMON_WORDS.has(word) && !/^\d/.test(word));
    return before.some((word) => needed.test(word));
  });
}

/* ---------------------------- Saying what "it" is ---------------------- */

function singular(word: string): string {
  if (/(?:s|x|z|ch|sh)es$/i.test(word)) return word.slice(0, -2);
  if (/[^aeiou]ies$/i.test(word)) return `${word.slice(0, -3)}y`;
  return /[^su']s$/i.test(word) ? word.slice(0, -1) : word;
}

/** The subject as one of them or all of them: "an AI content planner", "AI content planners". */
function nameFor(topic: string, isMany: boolean): string | null {
  const { shape } = readShape(topic);
  if (shape === "doing" && !isMany) return topic;
  if (shape !== "thing" || countWords(topic) > 9) return null;
  const parts = topic.split(" ");
  const until = parts.findIndex((part, at) => at > 0 && /^(?:that|which|who|for|in|on|with|of|to|from|you|i|we|your)$/i.test(part));
  const head = until === -1 ? parts : parts.slice(0, until);
  const noun = head.at(-1)!;
  const isPlural = singular(noun) !== noun;
  if (isMany) return isPlural ? topic : null;
  if (/^(?:this|that|the|my|our|a|an)$/i.test(parts[0]!)) return isPlural ? null : topic;
  if (!isPlural) return topic;
  const one = [...head.slice(0, -1).filter((part) => !/^(?:these|those|all|some)$/i.test(part)), singular(noun)].join(" ");
  return [anyOne(`the ${one}`), ...parts.slice(head.length)].join(" ");
}

/** "It took me three weeks" and "it's raining" aren't about anything named before. */
const EMPTY_IT = /^it(?:'s| is| was| has been| took| takes| turned out| turns out| feels like| felt like| looks like| seems)\b/i;
const POINTING = /^(it|they|this|that|these|those)(?= \p{Ll})/iu;
const POINTED_AT = /\b(it|them|one of them|one)\b/i;

/** Puts the subject in where the line only points at it, so the line can open the video. Null when it still makes no sense. */
export function nameSubject(line: string, topic: string | null): string | null {
  const pointing = EMPTY_IT.test(line) ? null : POINTING.exec(line);
  if (pointing) {
    const name = topic && nameFor(topic, /^(?:they|these|those)$/i.test(pointing[1]!));
    return name ? capitalize(name) + line.slice(pointing[1]!.length) : null;
  }
  const inside = /^(?:I|We|My|Our)\b/.test(line) ? POINTED_AT.exec(line) : null;
  if (!inside || !topic) return line;
  const name = nameFor(topic, /^them$/i.test(inside[1]!));
  return name ? line.slice(0, inside.index) + name + line.slice(inside.index + inside[0].length) : line;
}
