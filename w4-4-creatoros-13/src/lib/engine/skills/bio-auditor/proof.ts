import { CREDENTIALS, DONE_WORK, OFFER_UNITS, PLACES, POST_NOMINALS, UNSIGNED_PRAISE } from "../../lexicons/bio";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { countWords } from "../../text";
import type { Span } from "../../types";
import { findPhrases, indexPhrases, isInside, tokenize, withoutOverlaps, type Token } from "./phrases";
import { endOfClause, matches, segmentAt, spanOf, trimmedSpan, type Found, type NumberFound, type ProofFound } from "./reading";
import { isNumber } from "./subject";

const PROOF_INDEX = indexPhrases({ credential: CREDENTIALS, praise: UNSIGNED_PRAISE });
const PLACE_INDEX = indexPhrases({ place: PLACES });
const DONE_WORDS = new Set(DONE_WORK);
const UNIT_WORDS = new Set(OFFER_UNITS);

const LETTERS = new RegExp(`\\b(?:${POST_NOMINALS})\\b`, "g");
const TITLE = /\b(?:Dr|Prof|Professor)\.? \p{Lu}[\p{L}'-]+/gu;
const PRESS =
  /\b(?:as (?:seen|heard|featured) (?:in|on)|featured (?:in|on|by)|seen (?:in|on)|written up in|columnist (?:for|at)|published (?:in|by)|signed (?:to|with)|resident at|stocked (?:at|in|by)|on BBC|ex-\p{Lu}\w+|formerly (?:at )?\p{Lu}\w+|author of|creator of|founder of|co-founder of|host of|organiser of|winner,?)(?: (?:the )?["'\u201C\u2018]?[\p{Lu}\d][\p{L}\d&'\u2019.-]*["'\u201D]?){0,4}/giu;
const STREET = /^(?:street|st|road|rd|lane|ln|avenue|ave|square|market|row|way|hill|yard|arcade|parade|place|drive|court|quay|wharf)$/;
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g;
/** A book, a film or a record you can go and find. */
const OUT_NOW = /["'\u201C\u2018][\p{Lu}\d][^"'\u201D\u2019\n]{2,40}["'\u201D\u2019](?: is| are)? (?:out|on sale|streaming|showing) now/gu;
/** "No split tomato since June", "Haven't bought a stock cube since March". */
const STREAK =
  /\b(?:no|not (?:a|one)|zero|(?:i )?haven't) [\p{L}' -]{3,40}? since (?:last )?(?:\p{Lu}\p{Ll}+|january|february|march|april|may|june|july|august|september|october|november|december|(?:19|20)\d\d)\b/giu;
const POINTERS = /[\s,]+(?:below|here|now|today|and counting)$/i;

/* ---------------------------- Credentials --------------------------------- */

export function findProofs(text: string, plain: string, tokens: readonly Token[], displayName: string): ProofFound[] {
  const listed = findPhrases(plain, tokens, PROOF_INDEX).map((item): ProofFound => ({ ...spanOf(text, item), kind: item.group }));
  const earned = [
    ...matches(plain, PRESS).filter((item) => /\p{Lu}/u.test(item.text.slice(1))),
    ...matches(plain, OUT_NOW),
    ...matches(plain, TITLE),
    ...matches(plain, LETTERS),
  ].map((item): ProofFound => ({ ...spanOf(text, item), kind: "credential" }));
  const streaks = matches(plain, STREAK).map((item): ProofFound => ({ ...spanOf(text, item), kind: "streak" }));
  const found = withoutOverlaps([...earned, ...listed, ...streaks]);
  const work = tokens.flatMap((token, at): ProofFound[] => {
    if (!DONE_WORDS.has(token.low) || isInside(token, found)) return [];
    return [{ ...spanOf(text, { start: token.start, end: tokens[endOfClause(plain, tokens, at, 4)]!.end }), kind: "work" }];
  });
  return [...titleInName(displayName), ...found, ...withoutOverlaps(work)];
}

/** The name sits right above the bio, so a title there counts. It has no place in the bio text, hence -1. */
function titleInName(displayName: string): ProofFound[] {
  const name = displayName.split("|")[0]!.trim();
  return /^(?:dr|prof|professor)\b/i.test(name) || name.search(LETTERS) >= 0 ? [{ start: -1, end: -1, text: name, kind: "credential" }] : [];
}

/* ---------------------------- Numbers ------------------------------------- */

interface NumberContext {
  text: string;
  plain: string;
  tokens: readonly Token[];
  segments: readonly Found[];
  asks: readonly Span[];
  personal: readonly Span[];
  credentials: readonly Span[];
}

export function findNumbers(context: NumberContext): NumberFound[] {
  const { text, plain, tokens, segments } = context;
  const found: NumberFound[] = [];
  for (let at = 0; at < tokens.length; at++) {
    const token = tokens[at]!;
    const segment = segmentAt(segments, token.start);
    if (!isNumber(token) || !segment) continue;
    const until = beforeReason(tokens, at, endOfClause(plain, tokens, at, 7));
    const kind = numberKind(context, at, tokens.slice(at + 1, until + 1), segment);
    if (!kind) continue;
    const last = kind === "loose" ? at : until;
    const whole = trimmedSpan(text, numberStart(context, at, kind, segment), tokens[last]!.end);
    found.push({ ...trimmedSpan(text, whole.start, whole.end - (POINTERS.exec(whole.text)?.[0].length ?? 0)), kind });
    at = last;
  }
  return found;
}

/** "41 this year so small businesses can skip the duds": the count ends where the reason starts. */
function beforeReason(tokens: readonly Token[], from: number, until: number): number {
  const reason = tokens.slice(from + 1, until + 1).findIndex((token, at) => /^(?:because|which|but|if|when|while)$/.test(token.low) || (token.low === "so" && tokens[from + at + 2]?.low !== "far"));
  return reason === -1 ? until : from + reason;
}

const DATE_LEAD = /^(?:since|est|established|from|day)$/;

/** "Mum of 2", "since 1998", "Day 412" and "BDS 2011" only make sense with the words in front. */
function numberStart({ text, plain, tokens, credentials }: NumberContext, at: number, kind: NumberFound["kind"], segment: Found): number {
  const token = tokens[at]!;
  if (kind === "life") return partStart(plain, segment, token.start);
  if (kind === "made") return segment.start;
  const previous = tokens[at - 1];
  if (previous && previous.start >= segment.start && WON_OR_LOST.test(previous.low)) return previous.start;
  const isDate = /^(?:19|20)\d\d$/.test(token.low) || previous?.low === "day";
  if (previous && isDate && previous.start >= segment.start && DATE_LEAD.test(previous.low)) return previous.start;
  const credential = credentials.find((item) => item.start >= segment.start && token.start - item.end >= 0 && token.start - item.end <= 12);
  if (/^(?:19|20)\d\d$/.test(token.low) && credential) return credential.start;
  return /[\u00A3$\u20AC#+]/.test(text[token.start - 1] ?? "") ? token.start - 1 : token.start;
}

/** Where the comma-separated part that holds this position begins. */
function partStart(plain: string, segment: Found, at: number): number {
  const comma = plain.slice(segment.start, at).lastIndexOf(",");
  return segment.start + comma + 1;
}

const HOME = /\b(?:kids?|children|boys|girls|sons|daughters|cats|dogs|pets|siblings|people|friends|brothers|sisters|mates|lads|guys|women|men|of us)\b/;
const PAYING = /\b(?:clients?|customers?|rescues?|patients?|students?|pupils)\b/;
/** "At 58", "aged 58", "58 years old". */
const AGE = /\b(?:at|aged?|am|i'm|turned|since) $/i;
const DONE_SO_FAR = /\b(?:so far|to date|this year|last year|since \d{4}|and counting)\b/;
/** "A curry for 4 pounds that feeds 5", "Dinner for five on four pounds". */
const PRICE = /[\u00A3$\u20AC]\d|\b(?:pounds?|dollars?|euros?|quid|bucks|p|pence|cents)\b/;
const PORTIONS = /\b(?:feeds|serves|for) (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)\b/;
const WON_OR_LOST = /^(?:lost|raised|saved|sold|ran|cycled|walked|swam|lifted|climbed|won|paid|earned|survived)$/;
const LIST_PROMISE = /^(?:things|ways|tips|reasons|rules|steps|questions|mistakes|ideas)$/;
const TIME_AT_IT = /\b(?:of|experience|practice|in|as|making|teaching|running|baking|on)\b/;

/** A year on its own is a date. After "since", or next to a qualification, it says how long. */
function yearKind({ tokens, credentials }: NumberContext, at: number, before: string): NumberFound["kind"] | null {
  const isNearCredential = credentials.some((item) => Math.abs(tokens[at]!.start - item.end) <= 12);
  return /^(?:since|est|established|from)$/.test(before) || isNearCredential ? "done" : null;
}

/** Clock times, addresses, ages and the like: numbers that aren't about anything. */
function isJustADetail({ text, plain, tokens }: NumberContext, at: number, rest: readonly Token[], before: string): boolean {
  const token = tokens[at]!;
  const after = text.slice(token.end, token.end + 1);
  if (after === "%" && token.low === "100") return true;
  if (/^\d+(?:st|nd|rd|th)$/.test(token.low) || /^[a-z]{1,3}\d+$/.test(token.low)) return true;
  if (/^(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)?$/.test(rest[0]?.low ?? "")) return true;
  if (rest.slice(0, 3).some((word) => STREET.test(word.low))) return true;
  if (/^(?:open|unit|shop|suite|flat|no|floor|chapter|year|grade|level|stage|class|episode|ep|part|volume|vol|size|code)$/.test(before)) return true;
  if (/^\d['\u2019]\d/.test(text.slice(token.start))) return true;
  if (/^\d{1,2}(?:am|pm)$/.test(token.low) || /^\d{1,2}[:.]\d{2}/.test(text.slice(token.start))) return true;
  if (/^[\u2013-]$/.test(after) && /^\d/.test(text.slice(token.end + 1))) return true;
  if (token.low === "24" && /^\/7/.test(text.slice(token.end))) return true;
  const isAgeGroup = /^(?:over|under)$/.test(before) && /^\d0s?$/.test(token.low);
  return isAgeGroup || /\b(?:till|until|to|aged?) $/i.test(plain.slice(0, token.start));
}

function numberKind(context: NumberContext, at: number, rest: readonly Token[], segment: Found): NumberFound["kind"] | null {
  const { text, plain, tokens, asks, personal } = context;
  const token = tokens[at]!;
  const previous = tokens[at - 1];
  const before = previous && previous.start >= segment.start ? previous.low : "";
  if (/^(?:19|20)\d\d$/.test(token.low)) return yearKind(context, at, before);
  if (/^\d{2}$/.test(token.low) && rest.length === 0 && AGE.test(plain.slice(0, token.start))) return "life";
  if (isJustADetail(context, at, rest, before)) return null;
  if (before === "day" && previous?.start === segment.start) return "done";
  if (/^\d+-(?:minutes?|mins?|hours?|days?|weeks?|months?|steps?|parts?|seconds?)$/.test(token.low)) return "promise";
  if (isInside(token, personal) || isInside({ start: segment.start, end: token.start }, personal)) return "life";
  if (isInside(token, asks)) return "promise";
  // "Lost 40kg", "Raised £2m": the word in front says what the number is.
  if (WON_OR_LOST.test(before)) return "done";

  const nouns = rest.filter((word) => !FUNCTION_WORDS.has(word.low) && !isNumber(word));
  const after = text.slice(token.end, token.end + 1);
  if (nouns.length === 0) return /^\d{1,2}$/.test(token.low) && !/^[+kKmM]/.test(after) ? null : "loose";
  const phrase = plain.slice(token.start, rest.at(-1)!.end).toLowerCase();
  if (DONE_SO_FAR.test(phrase)) return "done";
  const whole = plain.slice(segment.start, segment.end).toLowerCase();
  if (PRICE.test(whole) && PORTIONS.test(whole) && !isInside(segment, asks)) return "made";
  const isWork = tokenize(phrase).some((word) => DONE_WORDS.has(word.low)) || PAYING.test(phrase);
  if (!isWork && HOME.test(phrase)) return "life";
  if (/^(?:in|under|within|every|for)$/.test(before) || /^\d+x$/.test(token.low) || after === "x") return "promise";
  if (LIST_PROMISE.test(nouns[0]!.low)) return "promise";
  if (UNIT_WORDS.has(nouns[0]!.low) && !TIME_AT_IT.test(phrase)) return "promise";
  return "done";
}

/* ---------------------------- Places -------------------------------------- */

const COULD_BE_A_WORD = /^(?:us|la|bath|reading|hull|cork|perth|rio|dc|nice|china|turkey|lima|york)$/i;

export function findPlaces(text: string, plain: string, tokens: readonly Token[], segments: readonly Found[], emoji: readonly Found[]): Found[] {
  const pinned = emoji
    .filter((item) => /[\u{1F4CD}\u{1F4CC}\u{1F3E0}]/u.test(item.text))
    .flatMap((pin) => segments.filter((segment) => segment.start >= pin.end && segment.start - pin.end <= 2 && countWords(segment.text) <= 5));
  const listed = findPhrases(plain, tokens, PLACE_INDEX)
    .map((item) => spanOf(text, item))
    .filter((item) => {
      if (!COULD_BE_A_WORD.test(item.text)) return true;
      const isCapital = /^(?:US|LA|DC|USA)$/.test(item.text) || (/^\p{Lu}\p{Ll}/u.test(item.text) && !/^(?:Us|La)$/.test(item.text));
      return isCapital || /\b(?:in|from|near|around|across) $/i.test(plain.slice(0, item.start));
    });
  const named = Array.from(
    plain.matchAll(/\b(?:in|from|near|across|around|serving|based in) (?:the )?((?:\p{Lu}[\p{L}'-]+)(?:[ -]\p{Lu}[\p{L}'-]+){0,2})/gu),
    (match) => spanOf(text, { start: match.index + match[0].length - match[1]!.length, end: match.index + match[0].length }),
  );
  const areas = matches(plain, /\p{Lu}[\p{L}'-]+(?= (?:&|and) (?:nearby|beyond|surrounding|surrounds|the surrounding))/gu).map((item) => spanOf(text, item));
  const streets = matches(plain, /\b\d+[a-z]? \p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?(?:,? \p{Lu}[\p{L}'-]+)?/gu)
    .filter((item) => tokenize(item.text).some((token) => STREET.test(token.low)))
    .map((item) => spanOf(text, item));
  return withoutOverlaps([...pinned, ...listed, ...named, ...areas, ...streets, ...matches(plain, POSTCODE).map((item) => spanOf(text, item))]);
}
