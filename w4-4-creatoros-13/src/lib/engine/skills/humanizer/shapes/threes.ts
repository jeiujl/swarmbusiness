import { PRAISE_ORDER, PRAISE_WORDS, PROVABLE_WORDS } from "../../../lexicons/ai-tells";
import { swap } from "../tell";
import { look, opensSentence, shape, swapAll } from "./shape";

/** Praise that comes in threes. A real list of three things is left alone. */

const threeLook = look("rule-of-three", "rule-of-three", "mild", "Three words of praise doing the job of one fact.");

/** "Inspires" counts as "inspire". */
function praiseRank(word: string): number {
  const key = word.toLowerCase();
  const root = [key, key.replace(/s$/, ""), key.replace(/ing$/, ""), key.replace(/ing$/, "e"), key.replace(/ed$/, ""), key.replace(/ed$/, "e")].find((form) => PRAISE_WORDS.has(form));
  return root === undefined ? -1 : PRAISE_ORDER.indexOf(root);
}

const HYPE_WORD =
  "mind-blowing|jaw-dropping|life-changing|game-changing|breathtaking|show-stopping|earth-shattering|awe-inspiring|unbelievable|incredible|amazing|insane|epic|world-class|next-level|revolutionary|groundbreaking|cutting-edge|unforgettable|stunning|spectacular";
/** "The most mind-blowing, jaw-dropping, life-changing banana bread." */
export const hypeStack = shape(
  look("hype-stack", "hype", "strong", "It tells people how to feel, more than once."),
  `\\b(the most |an? )?(?:${HYPE_WORD})(?:,? (?:and )?(?:${HYPE_WORD})){1,4}\\b`,
  (match, reading, kind) => {
    const lead = match[1]?.trim().toLowerCase() ?? "";
    return swapAll(match, reading, kind, lead === "the most" ? "the best" : `${lead ? "a " : ""}very good`);
  },
);

export const praiseList = shape(
  threeLook,
  `\\b[\\p{L}-]{3,}(?:, [\\p{L}-]{3,}){1,5}(?:, (?:and |or |& )?| and | or | & )[\\p{L}-]{3,}\\b`,
  (match, reading, kind) => {
    const items = match[0].split(/, (?:and |or |& )?| and | or | & /i);
    const ranks = items.map(praiseRank);
    const provable = items.filter((item) => PROVABLE_WORDS.has(item.toLowerCase()));
    const praise = ranks.filter((rank) => rank >= 0);
    if (items.length < 3 || provable.length > 1 || praise.length + provable.length < items.length) return null;
    const best = provable[0] ?? items[ranks.indexOf(Math.min(...praise))]!;
    return swapAll(match, reading, kind, best.toLowerCase(), { vague: provable.length === 0 });
  },
);

export const praiseBlend = shape(
  look("praise-blend", "rule-of-three", "mild", "Three words of praise doing the job of one fact."),
  `(?:: |, | \\u2014 |\\b(?:with|is|it's|offers|offering) )?\\b(?:the|an?) (?:[\\w-]+ ){0,2}(?:blend|mix|combination|fusion|balance|marriage|union) of ([\\p{L}-]{3,}(?:, [\\p{L}-]{3,}){0,4},? (?:and|&) [\\p{L}-]{3,})\\b`,
  (match, reading, kind) => {
    const items = match[1]!.split(/, (?:and |& )?| and | & /i);
    if (items.some((item) => praiseRank(item) < 0)) return null;
    return swapAll(match, reading, kind, null);
  },
);

const BUSY_VERB = "(?:plan|post|grow|work|live|think|sell|scale|create|build|move|launch|learn|lead|earn|win|ship|write|feel|design|engage|connect)(?:ing)?";
const BETTER = "(?:faster|smarter|better|bigger|easier|more|stronger|further|brighter|deeper|harder|happier|richer|quicker)";
/** "Plan faster, post smarter, and grow bigger with one spreadsheet." */
export const praiseOrders = shape(
  threeLook,
  `\\b(${BUSY_VERB} ${BETTER})(?:(?:, and |, | and | & )${BUSY_VERB} ${BETTER}){2,4}\\b`,
  (match, reading, kind) => swapAll(match, reading, kind, match[1]!.toLowerCase()),
);

/** "Simple. Smart. Scalable." and "Plan faster. Post smarter. Grow bigger." */
export const praiseStaccato = shape(
  threeLook,
  `(?:\\b[\\p{L}-]{3,}(?: (?:faster|smarter|better|bigger|easier|more|stronger|further|brighter|deeper|harder))?[.!] ){2,}[\\p{L}-]{3,}(?: (?:faster|smarter|better|bigger|easier|more|stronger|further|brighter|deeper|harder))?[.!]`,
  (match, reading, kind) => {
    if (!opensSentence(reading, match.index)) return null;
    const items = match[0].split(/[.!] ?/).filter(Boolean);
    const isPraise = items.every((item) => (item.includes(" ") ? /(?:er|more)$/i.test(item) : praiseRank(item) >= 0));
    return isPraise ? swapAll(match, reading, kind, null) : null;
  },
);

const EMPTY_NOS = /\b(?:fluff|filler|jargon|gimmicks?|hype|guesswork|stress|hassle|nonsense|bs|excuses|confusion|overwhelm|drama|headaches?|pressure|judge?ment|limits|catch|strings attached|tech skills|complicated \w+|magic pills?|shortcuts?|sugarcoating|gatekeeping|secret sauce|overthinking|guilt|shame|small talk)\b/i;
/** "No fluff. No jargon. Just results." */
export const noNoJust = shape(
  look("no-no-just", "rule-of-three", "mild", "A drum roll in three beats. Start on the last one."),
  `\\bno [\\w' -]{2,30}(?:[,.] (?:and )?no [\\w' -]{2,30}){1,3}(?=[.,!]| \\u2014)`,
  (match, reading, kind) => {
    // "No belt, no knee sleeves, no nonsense" says what they lift without.
    if (!opensSentence(reading, match.index) || !match[0].split(/[,.] (?:and )?/).every((item) => EMPTY_NOS.test(item))) return null;
    const after = /^(?:[.,!]| \u2014)+ ?/.exec(reading.flat.slice(match.index + match[0].length))?.[0] ?? "";
    const end = match.index + match[0].length;
    return swap(kind, match.index, end, null, { edits: [{ start: match.index, end: end + after.trimEnd().length, text: "" }] });
  },
);
