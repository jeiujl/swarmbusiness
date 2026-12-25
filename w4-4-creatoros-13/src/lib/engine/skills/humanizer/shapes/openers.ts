import { hasFact } from "../hollow";
import { spanAt, type Reading } from "../read";
import { type Edit, type Look, type Tell } from "../tell";
import { before, look, opensSentence, shape, swapAll } from "./shape";

/** Openers that would fit any post about anything. */

const WORLD = "world|age|era|landscape|society|marketplace|climate|environment|economy";
const BUSY =
  "fast-paced|fast paced|fast-moving|digital|modern|busy|hectic|competitive|connected|hyper-connected|crowded|noisy|chaotic|online|social media|information|tech-driven|data-driven|ai-driven|ever-\\w+|rapidly \\w+|constantly \\w+|increasingly \\w+";

export const worldOpener = shape(
  look("todays-world", "stock-phrase", "strong", "It could open any post about anything."),
  `\\b(?:in (?:today's|this|our|the|an?) (?:(?:${BUSY}),? (?:and )?){1,3}(?:${WORLD})|in today's (?:${WORLD.replace("|economy", "")})|in this day and age|in the (?:chaos|hustle and bustle|hustle|rush|whirlwind|busyness|midst) of (?:our |your |a |the )?(?:(?:busy|hectic|everyday|daily|modern|chaotic) )+(?:life|lives|days?|schedules?|world))(?: of [\\w' -]{2,40}(?=,))?(?! ?(?:cup|war|record|championship|tour|title))\\b`,
  (match, reading, kind) =>
    // "If you thrive in a fast-paced environment" is about the job.
    /\b(?:thrive|thrives|work|works|worked|working|live|lives|living|grew up|operate|compete|competing|used to being) $/i.test(before(reading, match.index))
      ? null
      : swapAll(match, reading, kind, null),
);

export const worldWhere = shape(
  look("world-where", "stock-phrase", "strong", "A film voice-over. Start with the thing itself."),
  `\\bin an? (?:world|age|era|time) (?:where|when|in which|of) [^,.!?\\n]{3,90}(?=,)`,
  (match, reading, kind) => {
    const start = match.index;
    const end = start + match[0].length;
    if (!hasFact(reading, { start, end })) return swapAll(match, reading, kind, null);
    // "In a world where 80% of posts get no replies, mine got 40" has a fact in it. Say it.
    const lead = /^in an? \w+ (?:where|when|in which) /i.exec(match[0]);
    if (!lead) return null;
    const next = end + 2;
    return {
      ...kind,
      start,
      end: start + lead[0].length - 1,
      edits: [
        { start, end: start + lead[0].length - 1, text: "" },
        { start: end, end: end + 1, text: "." },
        { start: next, end: next + 1, text: reading.text.slice(next, next + 1).toUpperCase() },
      ],
    };
  },
);

/** The same opener with nothing after it: "In a world where attention is everything." */
export const worldAlone = shape(
  look("world-where", "stock-phrase", "strong", "A film voice-over. Start with the thing itself."),
  `\\bin an? (?:world|age|era|time) (?:where|when|in which)\\b(?![^.!?\\n]*,)`,
  (match, reading, kind) => (opensSentence(reading, match.index) ? swapAll(match, reading, kind, null, { dropsSentence: "always" }) : null),
);

export const imagineWorld = shape(
  look("imagine-a-world", "stock-phrase", "strong", "It asks the reader to do the work. Show them the thing."),
  `\\b(?:just )?imagine (?:a|living in a|waking up (?:to|in) a) (?:world|life|day|future|place) (?:where|in which|when)\\b`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "always" }),
);

/** Drops the lead-in and turns the question after it into a statement: "you could" to "you can". */
function askedToSaid(match: RegExpExecArray, reading: Reading, kind: Look): Tell {
  const end = match.index + match[0].length;
  const edits: Edit[] = [{ start: match.index, end, text: "" }];
  const sentence = spanAt(reading.sentences, match.index);
  const mark = sentence ? reading.flat.slice(0, sentence.end).lastIndexOf("?") : -1;
  if (sentence && mark > end) edits.push({ start: mark, end: mark + 1, text: "." });
  const shifted = /^ (?:you|it|there|they|we) (could|was|were|would)\b/i.exec(reading.flat.slice(end, end + 30));
  if (shifted) {
    const now = { could: "can", was: "is", were: "are", would: "will" }[shifted[1]!.toLowerCase()]!;
    edits.push({ start: end + shifted[0].length - shifted[1]!.length, end: end + shifted[0].length, text: now });
  }
  return { ...kind, start: match.index, end, edits };
}

export const toldYou = shape(
  look("told-you", "stock-phrase", "strong", "It announces news instead of giving it."),
  `\\b(?:(?:but|and|so) )?what if (?:i|we) (?:told|said to) you(?: that)?\\b`,
  askedToSaid,
);

export const didYouKnow = shape(
  look("did-you-know", "throat-clearing", "mild", "They'll know in a second. Just tell them."),
  `\\bdid you know(?: that|,)?\\b(?= ?[^.!?\\n]{12,}\\?)`,
  (match, reading, kind) => (opensSentence(reading, match.index) ? askedToSaid(match, reading, kind) : null),
);

export const whether = shape(
  look("whether-youre", "stock-phrase", "strong", "Aimed at everyone, so it reaches no one."),
  `\\bwhether you(?:'re| are) (?:an? |just |new |brand |already |looking |trying |running |starting |building |working |preparing |planning |cooking |drowning |battling |fighting |facing |tackling |dealing |craving |juggling |chasing |dreaming |scaling |launching |leading |managing |hoping |struggling |raising |hosting |designing |writing |shopping |training )[^.!?\\n]{1,110}? or (?!not\\b)[^,.!?\\n\\u2014\\u2013]{1,60}(?=[,.!?\\n\\u2014\\u2013]|$)`,
  (match, reading, kind) => {
    const trails = /[,\u2014\u2013] ?$/.test(before(reading, match.index));
    if (hasFact(reading, { start: match.index, end: match.index + match[0].length })) return null;
    const leads = opensSentence(reading, match.index) && /^ ?[,\u2014\u2013]/.test(reading.flat.slice(match.index + match[0].length));
    const isAll = opensSentence(reading, match.index) && /^[.!?\n]|^$/.test(reading.flat.slice(match.index + match[0].length, match.index + match[0].length + 1));
    return leads || trails || isAll ? swapAll(match, reading, kind, null) : null;
  },
);
