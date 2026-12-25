import { BIG_PROMISE, FEAR, FOR_SOMEBODY, GATED, NAMELESS_THING, NOT_FOR_SOMEBODY, PRICE, SCARCITY, SECRET, TESTED, WENT_WRONG } from "../../lexicons/teardown";
import { figuresOf } from "../retention/script";
import { askKind } from "../retention/clauses";
import { countSteps, firstWith, hidesItems, namesIn, type PostRead } from "./read";

/** Something a post does, with the line that shows it. Null when it doesn't. */
type Spot = (post: PostRead) => string | null;

const onAsk = (post: PostRead, pattern: RegExp) => post.asks.find((line) => pattern.test(line)) ?? null;

export const isTested: Spot = (post) => firstWith(post, TESTED);
export const wentWrong: Spot = (post) => firstWith(post, WENT_WRONG);
export const saysWho: Spot = (post) => firstWith(post, FOR_SOMEBODY);
export const saysWhoNot: Spot = (post) => firstWith(post, NOT_FOR_SOMEBODY);
export const saysPrice: Spot = (post) => firstWith(post, PRICE);
export const showsHow: Spot = (post) => (countSteps(post) > 0 ? (post.items[0] ?? post.lines[1] ?? post.hook) : null);
export const namesIt: Spot = (post) => (namesIn(post).length > 0 ? namesIn(post)[0]! : null);
/** Asks the viewer for an answer: "Which one are you using?", "Tell me yours." */
export const asksSomething: Spot = (post) => post.asks.find((line) => /\?["')]*$|^tell me\b/i.test(line)) ?? null;

/** Talks about a thing and leaves the reader guessing which. */
export const hidesName: Spot = (post) => (namesIt(post) ? null : (hidesItems(post) ? post.items[0]! : firstWith(post, NAMELESS_THING)));

export const promisesBig: Spot = (post) => {
  const line = firstWith(post, BIG_PROMISE);
  return line && !isTested(post) && !wentWrong(post) ? line : null;
};

export const isGated: Spot = (post) => onAsk(post, GATED);
export const usesFear: Spot = (post) => firstWith(post, FEAR);
export const usesScarcity: Spot = (post) => firstWith(post, SCARCITY);
export const sharesSecret: Spot = (post) => firstWith(post, SECRET);
const hurries: Spot = (post) => usesFear(post) ?? usesScarcity(post);
const countsFirst: Spot = (post) => (figuresOf(post.hook).length > 0 ? post.hook : null);
const asksTwice: Spot = (post) => (new Set(post.asks.map(askKind)).size > 1 ? post.asks.slice(0, 2).join(" ") : null);
const isList: Spot = (post) => (post.items.length >= 3 ? post.items[0]! : null);
const aboutThem: Spot = (post) => post.lines.find((line) => /^(?:i|my|we)\b/i.test(line)) ?? null;

export interface Pattern {
  id: string;
  label: (posts: readonly PostRead[]) => string;
  spot: Spot;
}

/** Moves worth counting, the most telling first. */
export const PATTERNS: readonly Pattern[] = [
  { id: "nameless", label: (posts) => `Never says which ${commonThing(posts)}`, spot: hidesName },
  { id: "promise", label: () => "A big promise, and nothing to back it up", spot: promisesBig },
  { id: "gated", label: () => "You have to do something to get the answer", spot: isGated },
  { id: "hurry", label: () => "Worries or hurries you", spot: hurries },
  { id: "secret", label: () => "Promises a secret", spot: sharesSecret },
  { id: "list", label: () => "Counts through a list", spot: isList },
  { id: "number", label: () => "A number in the first line", spot: countsFirst },
  { id: "two-asks", label: () => "Asks for two things at the end", spot: asksTwice },
  { id: "who", label: () => "Says who it's for", spot: saysWho },
  { id: "tested", label: () => "Shows a test", spot: isTested },
  { id: "first-person", label: () => "Tells it from their own side", spot: aboutThem },
];

/** What most of the posts are about, in one word: "tool", "recipe". */
export function commonThing(posts: readonly PostRead[]): string {
  const counts = new Map<string, number>();
  for (const post of posts) {
    const things = new Set(post.lines.flatMap((line) => Array.from(line.matchAll(new RegExp(NAMELESS_THING.source, "gi")), (match) => match[1]!.toLowerCase())));
    for (const thing of things) counts.set(thing === "ai" ? "tool" : thing, (counts.get(thing === "ai" ? "tool" : thing) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "one";
}
