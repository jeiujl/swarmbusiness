import { ASK_VERBS, BRAND_ASKS, EMPTY_ASKS } from "../../lexicons/bio";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { countWords } from "../../text";
import type { Span } from "../../types";
import { findPhrases, indexPhrases, overlaps, tokenize, type Phrase, type Token } from "./phrases";
import { trimmedSpan, type AskFound, type AskWay, type Found } from "./reading";
import { isStock } from "./subject";

const ASK_INDEX = indexPhrases(ASK_VERBS);
const BRAND_INDEX = indexPhrases({ brand: BRAND_ASKS });
const EMPTY_ASK_WORDS = new Set(EMPTY_ASKS.flatMap((item) => tokenize(item).map((token) => token.low)));

const POINTER_WORDS = /\b(?:link|links)\b(?: (?:is |are )?(?:below|in (?:my |the )?bio|here|down there))?|\b(?:down )?below\b/i;
const POINTER_SIGNS = /[\u2193\u2B07\u{1F447}\u{1F517}\u2935]/u;

/** These read as nouns, or as talk about the work, unless what follows makes them an ask. */
const NEEDS_TAIL: Readonly<Record<string, RegExp>> = {
  shop: /^(?:$|now|below|online|the|our|my|here|open(?!s)|mugs|prints|new|[a-z]+(?:ing|s)?$)/,
  book: /^(?:$|now|online|a|an|your|below|in|here|via|me|us|direct|early|by|at|with|today|through|free|tickets|sessions|lessons|appointments|for (?:\d+|spring|summer|autumn|winter|next|january|february|march|april|may|june|july|august|september|october|november|december))\b|^$/,
  order: /^(?:now|online|below|by|here|from|your|a|via|before|today|for|yours|direct)\b|^$/,
  read: /^(?:the|my|our|it|a|more|on|today's|this)\b/,
  get: /^(?:the|my|our|a|an|yours|tickets|in touch|it|free|on the)\b/,
  start: /^(?:here|with|free|now|today|below)\b/,
  try: /^(?:it|the|my|our|a|one|free|this)\b/,
  take: /^(?:the|my|our|a)\b/,
  see: /^(?:the|my|our|more|dates|prices|menu|what's)\b/,
  find: /^(?:out|the|our|my|it|tickets|dates)\b/,
  learn: /^(?:with|more|here)\b/,
  play: /^(?:the|it|now)\b/,
  support: /^(?:us|me|the|my|our)\b/,
  discover: /^(?:the|our|my|more)\b/,
  choose: /^(?:your|a)\b/,
  view: /^(?:the|our|my|all)\b/,
  come: /^(?:in|by|and|say|find|for|along|see|to)\b/,
  visit: /^(?:us|the|our|my)\b|^$/,
  call: /^(?:us|me|now|today|to)\b|^$/,
  ask: /^(?:me|us|away|about|for)\b/,
  comment: /^(?:below\b|for\b|["'])/,
  text: /^(?:me\b|us\b|["'])/,
  follow: /^(?:for|along|me|us|if|to|and|before|so)\b|^$/,
  stream: /^(?:the|our|my|now|it|new)\b|^$/,
  watch: /^(?:the|my|our|now|it|new|on)\b|^$/,
  listen: /^(?:to|now|on|here|below|in)\b|^$/,
  apply: /^(?:now|here|below|for|to|online)\b|^$/,
  join: /^(?:the|my|our|us|me|now|here|free|a|over)\b|^$/,
  request: /^(?:a|your)\b/,
  explore: /^(?:the|our|my)\b/,
  meet: /^(?:the|our|my|us)\b/,
  hear: /^(?:the|our|my|it|more)\b/,
  pick: /^(?:a|your|one|the)\b/,
  taste: /^(?:the|our|my|it)\b/,
};
const ALWAYS_ASKS = /^(?:dm|dm me|dm us|message me|message us|say hi|say hello|email me|email us|send me|tell me)$/;
const OPENS_THOUGHT = /^(?:[\s"'(]*|.*[,:?&-]\s*|(?:.*\s)?(?:and|or|so|then|to|please|just)\s)$/i;

/** "Shop reopens Friday 6pm", "Books open 1 March": news, and a nudge at the same time. */
const OPENING_NEWS = /^(?:shop|shops|books|bookings|orders|pre-orders|doors|tickets|enrolment|enrollment|waitlist|commissions) (?:re)?opens?\b/i;

/** Something a visitor could send: "DM me the one you're not sure about", "Message me what you've already tried". */
const THING_TO_SEND = /^\s*(?:the (?!link|word|rest|full)|your |a (?:photo|picture|video|clip) of |what|which|where|when|how |who )/i;

/** The code word in "DM 'WALK' for my lead guide". */
const CODE_WORD = /^\s*(?:me |us |the word )?(?:["'][^"']{1,24}["']|\p{Lu}{2,}\b)/u;

function isForBrands(text: string): boolean {
  return findPhrases(text, tokenize(text), BRAND_INDEX).length > 0;
}

function findVerb(plain: string, inside: readonly Token[], segment: Found): Phrase<AskWay> | undefined {
  return findPhrases(plain, inside, ASK_INDEX).find((item) => {
    // "Views my own" isn't asking anybody to view anything.
    if (tokenize(plain.slice(item.start, item.end))[0]?.low !== item.phrase.split(/[ -]/)[0]?.toLowerCase() && !item.phrase.includes("-")) return false;
    if (!OPENS_THOUGHT.test(plain.slice(segment.start, item.start)) && !ALWAYS_ASKS.test(item.phrase)) return false;
    const tail = plain.slice(item.end, segment.end).replace(/^[\s:,.-]+/, "");
    if (item.group === "message" && CODE_WORD.test(tail)) return true;
    return NEEDS_TAIL[item.phrase]?.test(tail.toLowerCase()) ?? true;
  });
}

export function findAsks(text: string, plain: string, tokens: readonly Token[], segments: readonly Found[], contacts: readonly Found[]): AskFound[] {
  const asks = segments.flatMap((segment, position): AskFound[] => {
    const verb = findVerb(plain, tokens.filter((token) => overlaps(token, segment)), segment);
    if (verb) return [asAsk(text, plain, withContact(text, segment, contacts), verb)];
    const body = plain.slice(segment.start, segment.end);
    if (POINTER_WORDS.test(body) || hasArrow(text, segments, position) || OPENING_NEWS.test(body)) {
      const named = body.replace(POINTER_WORDS, " ");
      return [{ ...segment, way: "pointer", promise: promiseIn(named), brandsOnly: isForBrands(named) }];
    }
    const leadsToContact = contacts.some((item) => item.start >= segment.start && item.start - segment.end < 6);
    if (isForBrands(body) && (countWords(body) <= 2 || leadsToContact)) return [{ ...segment, way: "contact", promise: "", brandsOnly: true }];
    return [];
  });
  const direct = contacts.find((item) => /@.*\.|^\+?\d/.test(item.text));
  // "Books open 1 March. Email to book": the news and the ask are one thing.
  const isNews = (ask: AskFound) => ask.way === "pointer" && OPENING_NEWS.test(ask.text);
  if (asks.some(isNews) && asks.some((ask) => ask.way !== "pointer" && !ask.brandsOnly)) return asks.filter((ask) => !isNews(ask));
  if (asks.length > 0 || !direct) return asks;
  const front = /(?:^|[\n|.;\u0001])\s*([^\n|.;\u0001]{0,24})$/.exec(plain.slice(0, direct.start))?.[1]?.trimStart() ?? "";
  const label = trimmedSpan(text, direct.start - front.length, direct.end);
  return [{ ...label, way: /^(?:call|text|ring|phone|email|whatsapp|message)\b/i.test(front) ? "call" : "contact", promise: "", brandsOnly: isForBrands(front) }];
}

/** An arrow points at the line it's on, whichever end it sits at. */
function hasArrow(text: string, segments: readonly Found[], position: number): boolean {
  const segment = segments[position]!;
  const until = segments[position + 1]?.start ?? text.length;
  const [after = ""] = text.slice(segment.end, until).split("\n");
  const from = segments[position - 1]?.end ?? 0;
  const between = text.slice(from, segment.start).split("\n");
  const isFirstOnLine = position === 0 || between.length > 1;
  return POINTER_SIGNS.test(after) || (isFirstOnLine && POINTER_SIGNS.test(between.at(-1)!));
}

/** "Text SUE to" goes on into the number next to it. */
function withContact(text: string, segment: Found, contacts: readonly Found[]): Found {
  const next = contacts.find((item) => item.start >= segment.end && item.start - segment.end <= 2);
  return next ? trimmedSpan(text, segment.start, next.end) : segment;
}

function asAsk(text: string, plain: string, segment: Found, verb: Phrase<AskWay>): AskFound {
  const tail = plain.slice(verb.end, segment.end);
  const isQuestion = /^(?:tell|ask|send|show) (?:me|us)$/.test(verb.phrase) || (/^(?:dm|message|text|email|inbox) (?:me|us)$/.test(verb.phrase) && THING_TO_SEND.test(tail));
  // "Portfolio reviews every Friday. Send me yours."
  const isTheirs = isQuestion && /^\s*(?:yours|your own)\b/i.test(tail);
  const isQuestionToThem = isTheirs || (isQuestion && promiseIn(tail) !== "");
  const brandsOnly = isForBrands(tail) || (verb.group === "email" && isForBrands(plain.slice(segment.start, segment.end)));
  const goesToInbox = verb.group === "link" && /\b(?:dm|message|email)\b/i.test(tail);
  return {
    ...trimmedSpan(text, verb.start, segment.end),
    way: goesToInbox ? "message" : verb.group,
    promise: brandsOnly ? "" : isQuestionToThem ? tail.trim().replace(/[.!?]+$/, "") : promiseIn(verb.group === "message" ? tail.replace(CODE_WORD, " ") : tail),
    brandsOnly,
  };
}

const HOW_NOT_WHAT =
  /^(?:now|online|via|direct|early|today|tonight|tomorrow|word|link|links|below|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december|\d+(?:am|pm)?)$/;
const PURPOSE = /\bto (?:book|order|shop|reserve|enquire|chat|start)\b/i;

/** The words that say what a visitor gets for asking, with the pointing words taken out. */
function promiseIn(tail: string): string {
  if (isStock(tail)) return "";
  const body = tail.replace(PURPOSE, " ");
  if (body !== tail) return promiseIn(body);
  const solid = tokenize(tail).filter(({ low }) => !FUNCTION_WORDS.has(low) && !EMPTY_ASK_WORDS.has(low) && !HOW_NOT_WHAT.test(low));
  if (solid.every(({ low }) => /^(?:free|new)$/.test(low))) return "";
  const from = solid[0]!.start;
  const to = solid.at(-1)!.end;
  const opening = /["']$/.exec(tail.slice(0, from))?.[0] ?? "";
  const closing = /^["']/.exec(tail.slice(to))?.[0] ?? "";
  return opening + tail.slice(from, to) + closing;
}

/** The verb of each ask and any code word after it. They're instructions, not subjects. */
export function instructionsIn(asks: readonly AskFound[], plain: string): Span[] {
  return asks.flatMap((ask) => {
    const verb = /^\S+/.exec(ask.text)?.[0].length ?? 0;
    const code = ask.way === "message" ? (CODE_WORD.exec(ask.text.slice(verb))?.[0].length ?? 0) : 0;
    const purpose = PURPOSE.exec(plain.slice(ask.start, ask.end));
    const lead = { start: ask.start, end: ask.start + verb + code };
    return purpose ? [lead, { start: ask.start + purpose.index, end: ask.start + purpose.index + purpose[0].length }] : [lead];
  });
}
