import {
  BROAD_TOPICS,
  FILLER_LABELS,
  FILLER_PATTERNS,
  GENERIC_ROLES,
  LIKING_WORDS,
  OPEN_ROLES,
  PERSONAL_LABELS,
  ROLES,
  SOFT_VERBS,
  TOPICS,
  UNSIGNED_PRAISE,
  WORK_VERBS,
} from "../../lexicons/bio";
import { COMMON_WORDS, FLAVOR_WORDS, FUNCTION_WORDS } from "../../lexicons/words";
import { countWords } from "../../text";
import type { BioInput, Span, VoiceProfile } from "../../types";
import {
  findPhrases,
  indexPhrases,
  isInside,
  overlaps,
  tokenize,
  withoutOverlaps,
  type Phrase,
  type PhraseIndex,
  type Token,
} from "./phrases";
import {
  endOfClause,
  matchesAfter,
  spanOf,
  trimmedSpan,
  type FillerFound,
  type Found,
  type RoleFound,
  type TopicFound,
} from "./reading";

export const TOPIC_INDEX = indexPhrases(TOPICS);
const ROLE_INDEX = indexPhrases(ROLES);
const LIST_INDEX = indexPhrases({
  broad: BROAD_TOPICS,
  open: OPEN_ROLES,
  generic: GENERIC_ROLES,
  label: FILLER_LABELS,
  personal: PERSONAL_LABELS,
});

export type Listed = Phrase<"broad" | "open" | "generic" | "label" | "personal">;

export const findListed = (plain: string, tokens: readonly Token[]): Listed[] => findPhrases(plain, tokens, LIST_INDEX);

const NUMBER_WORDS = new Set(
  ("two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen " +
    "twenty thirty forty fifty sixty seventy eighty ninety hundred hundreds thousand thousands million").split(" "),
);

export const isNumber = ({ low }: Token) => /\d/.test(low) || NUMBER_WORDS.has(low);

/** A word that carries some meaning of its own. */
export function isContentWord({ low }: Token): boolean {
  return low.length > 2 && !FUNCTION_WORDS.has(low) && !COMMON_WORDS.has(low) && !/^\d/.test(low);
}

/* ---------------------------- Filler -------------------------------------- */

const asWhole = (pattern: string) => new RegExp(`(^|[^\\p{L}\\p{N}'])(${pattern})(?![\\p{L}\\p{N}'])`, "giu");
const FILLER = FILLER_PATTERNS.map(asWhole);
const LIKING = asWhole(`(?:[\\p{L}\\p{N}'&-]+ ){0,3}(?:${LIKING_WORDS})s?`);

export const isStock = (plain: string) => FILLER.some((pattern) => plain.search(pattern) >= 0);

/** "Human" on its own is a label. "Feel human again" is part of a sentence. */
function standsAlone(plain: string, { start, end }: Span): boolean {
  const before = /[^\n|,.;:\u0001\u2022\u00B7&+/]*$/.exec(plain.slice(0, start))?.[0] ?? "";
  const after = /^[^\n|,.;:\u0001\u2022\u00B7&+/]*/.exec(plain.slice(end))?.[0] ?? "";
  return countWords(before) + countWords(after) <= 2;
}

/** "Speaker" is half of Instagram. "Keynote speaker on leadership" is somebody. */
const isExplained = (plain: string, { end }: Span) => /^ (?:on|about|of|at) (?:the )?["']?\p{L}{3,}/u.test(plain.slice(end));

export function findFiller(text: string, plain: string, listed: readonly Listed[]): FillerFound[] {
  const stock = FILLER.flatMap((pattern) => matchesAfter(plain, text, pattern))
    // "Outfit inspo" is a thing people search for. "Daily inspo" isn't.
    .filter((item) => !(/^(?:inspo|inspiration)$/i.test(item.text) && /\p{L}{3,} $/u.test(plain.slice(0, item.start))))
    .map((item): FillerFound => ({ ...item, kind: "stock" }));
  const liking = matchesAfter(plain, text, LIKING).map((item): FillerFound => ({ ...item, kind: "liking" }));
  const labels = listed
    .filter((item) => (item.group === "label" && standsAlone(plain, item)) || (item.group === "generic" && !isExplained(plain, item)))
    .map((item): FillerFound => ({ ...spanOf(text, item), kind: item.group === "generic" ? "generic" : "label" }));
  return withoutOverlaps([...stock, ...liking, ...labels]);
}

/* ---------------------------- Jobs ---------------------------------------- */

/** Words that sit in front of a job without saying which kind it is. */
const NOT_A_KIND = new Set(
  ("certified qualified registered proud proudly professional full-time part-time freelance retired former ex dr local " +
    "passionate your favourite favorite friendly humble lead head senior junior transformational holistic intuitive creative " +
    "conscious soulful empowering independent modern young busy happy full-service online virtual aspiring upcoming international " +
    "helping teaching showing supporting making building sharing free").split(" "),
);

/** "Year 4 teacher": here the number says which kind. */
const STAGE = /^(?:year|grade|level|stage|key|class)$/;

const LIKES = new RegExp(`^(?:${LIKING_WORDS})s?$`);

/** First word of a phrase like "indie folk band", going back over up to three words that narrow it. */
export function qualifierStart(plain: string, tokens: readonly Token[], first: number): number {
  let at = first;
  while (at > 0 && first - at < 3) {
    const before = tokens[at - 1]!;
    const isStage = isNumber(before) && STAGE.test(tokens[at - 2]?.low ?? "");
    const isGlue = FUNCTION_WORDS.has(before.low) || UNSIGNED_PRAISE.includes(before.low) || (isNumber(before) && !isStage);
    if (!/^[ &-]{1,3}$/.test(plain.slice(before.end, tokens[at]!.start)) || isGlue || NOT_A_KIND.has(before.low) || LIKES.test(before.low)) break;
    at--;
  }
  return at;
}

export function findRoles(text: string, plain: string, tokens: readonly Token[], listed: readonly Listed[]): RoleFound[] {
  const named = findPhrases(plain, tokens, ROLE_INDEX).map((item): RoleFound => {
    const from = qualifierStart(plain, tokens, item.first);
    return { ...spanOf(text, { start: tokens[from]!.start, end: item.end }), lane: item.group, narrowed: from < item.first };
  });
  // "coach" says nothing until something stands in front of it, and "coaches" are who it's for.
  const open = listed
    .filter((item) => (item.group === "open" || item.group === "generic") && plain.slice(item.start, item.end).toLowerCase().endsWith(item.phrase))
    .flatMap((item): RoleFound[] => {
      const from = qualifierStart(plain, tokens, item.first);
      if (from === item.first) return [];
      const front = plain.slice(tokens[from]!.start, item.start);
      const tail = isExplained(plain, item) ? (/^[^\n|.;\u0001]*/.exec(plain.slice(item.end))?.[0] ?? "") : "";
      const lane = findPhrases(front, tokenize(front), TOPIC_INDEX)[0]?.group ?? findPhrases(tail, tokenize(tail), TOPIC_INDEX)[0]?.group ?? "own";
      if (item.group === "generic" && lane === "own") return [];
      return [{ ...spanOf(text, { start: tokens[from]!.start, end: item.end }), lane, narrowed: true }];
    });
  return withoutOverlaps([...named, ...open]);
}

/* ---------------------------- Topics -------------------------------------- */

function laneOfVoice(voice: VoiceProfile | undefined): PhraseIndex<"voice"> {
  const known = voice ? [voice.niche.label, ...voice.niche.keywords] : [];
  return indexPhrases({ voice: known.filter((item) => item && countWords(item) <= 4) });
}

interface TopicContext {
  text: string;
  plain: string;
  tokens: readonly Token[];
  segments: readonly Found[];
  hashtags: readonly Found[];
  listed: readonly Listed[];
  roles: readonly RoleFound[];
  /** Read as something else already, so an unknown word in here isn't a subject. */
  taken: readonly Span[];
  /** Verbs of an ask: "book" in "DM to book" isn't about books. */
  instructions: readonly Span[];
}

export function findTopics(context: TopicContext, voice: VoiceProfile | undefined): TopicFound[] {
  const { text, plain, tokens, segments, hashtags, listed, roles, taken, instructions } = context;
  const asTopic = (item: Span, lane: string, kind: TopicFound["kind"]): TopicFound => ({
    ...spanOf(text, item),
    lane,
    kind,
    isLabel: isInside(item, hashtags) || segments.some((segment) => segment.start === item.start && segment.end - item.end <= 1),
  });
  const known = findPhrases(plain, tokens, TOPIC_INDEX)
    .filter((item) => !isTimeOrMoney(plain, item))
    .map((item) => asTopic(item, item.group, "listed"));
  const theirs = findPhrases(plain, tokens, laneOfVoice(voice)).map((item) =>
    asTopic(item, known.find((topic) => overlaps(topic, item))?.lane ?? "own", "listed"),
  );
  const broad = listed.filter((item) => item.group === "broad").map((item) => asTopic(item, "broad", "broad"));
  const settled = withoutOverlaps([...theirs, ...known, ...broad]);
  const rare = tokens
    .filter((token) => token.low.length > 3 && isContentWord(token) && !FLAVOR_WORDS.has(token.low))
    .filter((token) => !isInside(token, [...settled, ...taken, ...instructions, ...roles]))
    .map((token) => asTopic(token, "own", "rare"));
  return [...settled.filter((item) => !isInside(item, instructions)), ...rare].sort((a, b) => a.start - b.start);
}

/** "Drawn before breakfast" isn't about breakfast, and "$10k" isn't a race. */
function isTimeOrMoney(plain: string, { start, end }: Span): boolean {
  const before = plain.slice(0, start);
  return /[\u00A3$\u20AC]$/.test(before) || (/\b(?:before|after|over|until|till|by|at) $/i.test(before) && /^(?:breakfast|brunch|lunch|dinner|tea)$/i.test(plain.slice(start, end)));
}

/* ---------------------------- Work ---------------------------------------- */

const DOUBLES = new Set("cut run map plan knit chat shop swim spin tag pin scan strip".split(" "));

/** "bake" to "baking", "run" to "running", "break down" to "breaking down". */
export function gerund(verb: string): string {
  const [head = "", ...tail] = verb.split(" ");
  const stem = /[^aeiou]e$/.test(head) ? head.slice(0, -1) : DOUBLES.has(head) ? head + head.at(-1) : head;
  return [`${stem}ing`, ...tail].join(" ");
}

const ALL_VERBS = [...WORK_VERBS, ...SOFT_VERBS];
const GERUNDS = indexPhrases({ work: ALL_VERBS.map(gerund) });

/** Words after "I" that aren't a day's work. */
const NOT_WORK = new Set(
  ("am was are were be been have had has love like hate want believe think feel hope live need know can could will would should " +
    "might don't do did didn't can't won't just really also still never always only mostly usually sometimes once used get got go " +
    "went see say said post mean guess wish miss promise swear").split(" "),
);
/** Fillers that may stand between "I" and the verb. */
const BETWEEN = /^(?:also|just|still|mostly|usually|only|mainly|really|now|always|sometimes)$/;

/** Position of the verb in "I test AI tools" or "Teaching beginners to knit". */
function workVerb(plain: string, inside: readonly Token[]): number {
  // "Teaching beginners to knit", and "Ex-teacher teaching adults to read".
  const opening = findPhrases(plain, inside, GERUNDS).find((item) => item.first <= 2 && !inside.slice(0, item.first).some((token) => FUNCTION_WORDS.has(token.low)));
  if (opening && !isProductName(inside, opening.last)) return opening.last;
  const subject = inside.findIndex((token) => /^(?:i|we|who)$/.test(token.low));
  if (subject < 0) return -1;
  const at = subject + (BETWEEN.test(inside[subject + 1]?.low ?? "") ? 2 : 1);
  const verb = inside[at]?.low ?? "";
  const isVerb = ALL_VERBS.includes(verb) || (verb.length > 2 && !NOT_WORK.has(verb) && !FUNCTION_WORDS.has(verb) && !/(?:ed|ly)$/.test(verb));
  return isVerb ? at : -1;
}

/** A verb with something real behind it. */
export function findWork(text: string, plain: string, tokens: readonly Token[], segments: readonly Found[], filler: readonly Found[]): Found[] {
  return segments.flatMap((segment) => {
    const inside = tokens.filter((token) => overlaps(token, segment));
    const at = workVerb(plain, inside);
    if (at < 0) return [];
    const last = tokens[endOfClause(plain, tokens, tokens.indexOf(inside[at]!), 9)]!;
    const subject = inside.slice(0, at).find((token) => /^(?:i|we)$/.test(token.low));
    const found = trimmedSpan(text, (subject ?? inside[at]!).start, last.end);
    const object = plain.slice(inside[at]!.end, found.end);
    const hasObject = tokenize(object).some(isContentWord) || /^ (?:\p{L}+ ){1,3}to \p{L}{3,}/u.test(object);
    return hasObject && !isInside(found, filler) ? [found] : [];
  });
}

/** Things described in full: "A podcast about leaving nursing", "a newsletter for dads". */
const DESCRIBED =
  /(^|[^\p{L}'])((?:\p{L}+ ){0,3}(?:podcast|newsletter|magazine|blog|channel|show|club|community|zine|series|project|account|page|diary|journal|game|app) (?:about|for|on|where|by) [^.\n|\u0001]{3,60})/giu;

export const findDescribed = (text: string, plain: string) => matchesAfter(plain, text, DESCRIBED);

/** "Knitting patterns" are things. "Knitting jumpers" is a person at work. */
function isProductName(inside: readonly Token[], last: number): boolean {
  return /^(?:patterns?|kits?|classes|class|lessons?|workshops?|studio|school|tips|plans?|gear|supplies|coach|club|teacher)$/.test(
    inside[last + 1]?.low ?? "",
  );
}

/* ---------------------------- The name field ------------------------------ */

/** Jobs and topics in the bold name field, which is the part search looks at first. */
export function readName({ displayName }: BioInput, voice?: VoiceProfile): Found[] {
  const plain = displayName.replace(/\[[^\]]*\]/g, (slot) => " ".repeat(slot.length));
  const tokens = tokenize(plain);
  const listed = findListed(plain, tokens).filter((item) => item.group === "open");
  const found = withoutOverlaps([
    ...findRoles(displayName, plain, tokens, listed),
    ...findPhrases(plain, tokens, TOPIC_INDEX),
    ...findPhrases(plain, tokens, laneOfVoice(voice)),
  ]);
  // Quote the whole part it stands in: "GCSE maths", not "GCSE".
  const parts = matchesAfter(plain, displayName, /(^|[|,\u2022\u00B7:-])([^|,\u2022\u00B7:-]+)/g).map(({ start, end }) =>
    trimmedSpan(displayName, start, end),
  );
  const whole = found.map((item) => parts.find((part) => overlaps(part, item) && countWords(part.text) <= 5) ?? spanOf(displayName, item));
  return whole.filter((item, at) => whole.findIndex((other) => other.start === item.start) === at);
}
