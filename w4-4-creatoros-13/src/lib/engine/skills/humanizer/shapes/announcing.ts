import { isPlural, isSubject, standsAlone } from "../grammar";
import { swap } from "../tell";
import { END_OF_THOUGHT, before, keysIn, look, opensSentence, shape, swapAll } from "./shape";

/** Lines that say something is about to be said. */

/** The thing itself in "our 2027 dates for you": "dates". */
const headOf = (rest: string) =>
  /^ (?:[\w'-]+ ){0,4}?([\w'-]+)(?= (?:to|for|that|i|we|you|of|and|behind|with|in|on|from|at|about)\b|[,.!?:;\n\u2014\u2013]|$)/i.exec(rest)?.[1]?.toLowerCase() ?? "";
const heres = (rest: string) => (!/^ (?:how|why|what|where|when|who)\b/i.test(rest) && isPlural(headOf(rest)) ? "here are" : "here's");

const LOOK_AT = "dive|dig|delve|jump|get|dive right|dive deep|jump right|get right";
export const letsDive = shape(
  look("lets-dive", "throat-clearing", "strong", "It says the talking is about to start."),
  `\\b(?:so |now,? |and )?(?:let's|let us) (?:(?:${LOOK_AT}) (?:into|in)|explore|unpack|uncover|take a (?:closer |deeper |deep |quick )?(?:look|dive) (?:at|into)|get started|dive right in|break (?:it|this) (?:all )?down)\\b(?: together)?`,
  (match, reading, kind) => {
    const end = match.index + match[0].length;
    const rest = reading.flat.slice(end, end + 60);
    if (/^ (?:the |a |an |that )?(?:cold |freezing |deep |warm )?(?:pool|water|sea|lake|ocean|river|deep end|car|van|boat|kitchen)\b/i.test(rest)) return null;
    if (/^ (?:how|why|what|where|when|who)\b/i.test(rest)) return swapAll(match, reading, kind, "here's");
    if (/^ the (?:[\w-]+,? ){0,3}world of\b/i.test(rest)) return swapAll(match, reading, kind, "let's talk about");
    if (/started$/i.test(match[0]) && /^ (?:with|by|on)\b/i.test(rest)) return swapAll(match, reading, kind, "start");
    const named = /^ ((?:the|my|our|your|these|those|some|a|an|three|four|five|six|seven|eight|nine|ten|\d+) (?:[\w'-]+ ){0,3}?[\w'-]+)(?= (?:i|you|we|that|to|for|of|in|and|with|behind)\b|[,.!?:\n]|$)/i.exec(rest);
    if (named) return swapAll(match, reading, kind, isPlural(named[1]!.split(" ").at(-1)!.toLowerCase()) ? "here are" : "here's");
    const hasTopic = /(?:into|at|explore|unpack|uncover)$/i.test(match[0]) && /^ \p{L}/u.test(rest);
    return hasTopic ? swapAll(match, reading, kind, "let's talk about") : swapAll(match, reading, kind, null, { dropsSentence: "when empty" });
  },
);

export const inThisPost = shape(
  look("in-this-post", "throat-clearing", "strong", "A contents page for a few lines of copy."),
  `\\bin (?:this|today's) (?:post|video|reel|article|guide|carousel|thread|email|newsletter|caption|blog post),? (?:i'll|we'll|i will|we will|i'm going to|we're going to|i want to|you'll|you will) (?:show you|share|walk you through|cover|explore|explain|discuss|talk about|look at|learn|discover|find out|break down|be sharing|be covering)\\b`,
  (match, reading, kind) => {
    const rest = reading.flat.slice(match.index + match[0].length, match.index + match[0].length + 60);
    if (/^ to\b/i.test(rest)) return swapAll(match, reading, kind, "here's how");
    return swapAll(match, reading, kind, heres(rest));
  },
);

/** "In this post, I'll rank nine pans" can start at "I'll". */
export const thisPostWill = shape(
  look("in-this-post", "throat-clearing", "strong", "A contents page for a few lines of copy."),
  `\\bin (?:this|today's) (?:post|video|reel|article|guide|carousel|thread|email|newsletter|caption|blog post), (?=(?:i|we|you)(?:'ll| will|'m going|'re going)\\b)`,
  (match, reading, kind) => swap(kind, match.index, match.index + match[0].trimEnd().length, null),
);

const FEELING = "thrilled|excited|delighted|proud|honou?red|humbled|pumped|ecstatic|pleased|stoked|grateful";
export const announce = shape(
  look("thrilled-to-announce", "stock-phrase", "mild", "The news is stronger without the drum roll."),
  `\\b(?:(?:i'm|i am|we're|we are) )(?:(?:so|beyond|absolutely|truly|incredibly|super|deeply) )*(?:${FEELING})(?:(?:,| and) (?:${FEELING}))* to (?:finally |officially )?(?:announce|share|reveal|introduce|unveil|say)(?: with you)?(?: that| the (?:launch|release|opening|arrival) of)?\\b`,
  (match, reading, kind) => {
    const end = match.index + match[0].length;
    // A cake shared with a sister isn't news.
    if (/ share$/i.test(match[0]) && /^[^.!?\n]* with (?!you\b|everyone\b)/i.test(reading.flat.slice(end, end + 90))) return null;
    const next = keysIn(reading, end, Math.min(reading.flat.length, end + 70));
    const isClause = /that$/i.test(match[0]) || (isSubject(next[0] ?? "") && standsAlone(next));
    if (isClause) return swapAll(match, reading, kind, null);
    const rest = reading.flat.slice(end, end + 90);
    const found = swapAll(match, reading, kind, heres(rest));
    // "Here's this recipe", without the "with you".
    const [, what, withYou] = /^([^.!?\n]*?)( with (?:you|everyone)(?: all| guys)?)(?=[.!?,:\n]|$)/i.exec(rest) ?? [];
    return withYou ? { ...found, edits: [...found.edits, { start: end + what!.length, end: end + what!.length + withYou.length, text: "" }] } : found;
  },
);

/** "We're so excited to finally share this with you!" */
export const announceThis = shape(
  look("thrilled-to-announce", "stock-phrase", "mild", "The news is stronger without the drum roll."),
  `\\b(?:i'm|i am|we're|we are) (?:(?:so|beyond|absolutely|truly|incredibly|super|deeply) )*(?:${FEELING}) to (?:finally |officially )?(?:announce|share|reveal|show|unveil|introduce)(?: you)? (?:this|it|these|them)(?: one)?(?: with (?:you|everyone)(?: all| guys)?)?(?=[.!:\\n]|$| \\p{Extended_Pictographic})`,
  (match, reading, kind) => swapAll(match, reading, kind, null, { dropsSentence: "always" }),
);

/** "The best part? It's free." and "And honestly? It's free." The answer can speak for itself. */
export const selfQuiz = shape(
  look("self-quiz", "throat-clearing", "mild", "A question answered a second later. Say the answer."),
  `(?:(?:and|but|so) )?\\b(?:the|my) (?:(?:best|worst|real|biggest|only) )?(?:part|results?|secret|catch|kicker|problem|solution|answer|takeaway|truth|reality|difference|magic|trick|outcome|key|twist|fix|lesson|goal|bottom line|secret (?:ingredient|sauce|weapon))(?: (?:to|of|behind|for|here) [\\w' -]{2,30})?\\? (?=\\S)|\\b(?:and|but) (?:honestly|truthfully)\\? (?=\\S)`,
  (match, reading, kind) => {
    const start = match.index;
    if (!opensSentence(reading, start)) return null;
    const mark = start + match[0].trimEnd().length;
    const answer = reading.sentences.find((sentence) => sentence.start >= mark);
    if (!answer) return null;
    const flagged = { ...kind, start, end: mark };
    // "A spoonful of miso, which adds depth" has a verb, but not one of its own.
    const aside = reading.flat.slice(answer.start, answer.end).search(/, (?:which|who|where)\b/i);
    if (standsAlone(keysIn(reading, answer.start, aside > 0 ? answer.start + aside : answer.end))) return { ...flagged, edits: [{ start, end: mark, text: "" }] };
    // "The result? 40 orders." reads as one line with a colon.
    const first = reading.flat[answer.start]!;
    const isName = /^(?:I\b|\p{Lu}\p{Lu}|\P{L})/u.test(reading.flat.slice(answer.start, answer.start + 2));
    return {
      ...flagged,
      edits: [{ start: mark - 1, end: mark, text: ":" }, ...(isName ? [] : [{ start: answer.start, end: answer.start + 1, text: first.toLowerCase() }])],
    };
  },
);

export const whyBecause = shape(
  look("why-because", "throat-clearing", "mild", "A question answered a second later. Say the answer."),
  `(?:[.!] )?\\bwhy\\? because\\b`,
  (match, reading, kind) => {
    const joins = /^[.!]/.test(match[0]);
    const start = match.index + (joins ? 2 : 0);
    const end = match.index + match[0].length;
    const edits = joins ? [{ start: match.index, end, text: " because" }] : [{ start, end, text: "" }];
    return { ...kind, start, end, edits };
  },
);

/** "Choosing paint" is something you do. "Wedding dresses" and "building regulations" are only spelled like it. */
const DOING =
  /^ \p{L}+ing (?:an?|the|your|my|our|their|this|that|these|those|for|with)\b|^ (?:choosing|buying|making|finding|getting|keeping|saving|paying|losing|raising|picking|financing|managing|creating|growing|using|selling|teaching|hiring|feeding|building|asking|putting|taking|giving|telling|setting|handling|planning|packing|moving|decorating|painting|designing|starting|launching|investing|learning|helping|looking|talking|fixing|changing|storing|watering|planting|posting|sharing) (?!(?:regulations|materials|sites?|permission|permits?|supplies|difficulties|curve|boxes|parts|costs?|tips|advice|season|equipment|tools?|brushes|classes|lessons)\b)/iu;
const GOOD_AT = /\b(?:good|great|bad|terrible|hopeless|brilliant|rubbish|awful|amazing|useless|better|best|worst|expert|pro) $/i;
/** "With sourdough", "when you're choosing a primer", "hopeless at choosing paint". */
export const comesTo = shape(
  look("when-it-comes-to", "throat-clearing", "strong", "Four words doing the job of one."),
  `\\bwhen it comes to\\b`,
  (match, reading, kind) => {
    const lead = before(reading, match.index);
    if (/\b(?:picky|fussy|particular|choosy|serious|strict|honest|excited|nervous|careful|clueless|stubborn|relaxed) $/i.test(lead)) return swapAll(match, reading, kind, "about");
    const end = match.index + match[0].length;
    const rest = reading.flat.slice(end, end + 120);
    if (!/^ \p{L}+ing \p{L}/u.test(rest)) return swapAll(match, reading, kind, "with");
    if (!opensSentence(reading, match.index)) return swapAll(match, reading, kind, GOOD_AT.test(lead) ? "at" : "for");
    if (!DOING.test(rest)) return swapAll(match, reading, kind, "for");
    const own = /, [^.!?\n]*\b(?:i|i'm|i've|my)\b/i.test(rest) ? "when I'm" : /, [^.!?\n]*\b(?:we|we're|our)\b/i.test(rest) ? "when we're" : "when you're";
    return swapAll(match, reading, kind, own);
  },
);

export const endOfDay = shape(
  look("end-of-the-day", "throat-clearing", "strong", "It clears its throat before the point."),
  `\\b(?:(?:but|and|because|so) )?at the end of the day\\b`,
  (match, reading, kind) => {
    const after = reading.flat.slice(match.index + match[0].length, match.index + match[0].length + 40);
    // "Wash it at the end of the day" is about the evening.
    const isAside = /^,/.test(after) || (opensSentence(reading, match.index) && /^ (?:it's|it is|it all|what|you have|you've|we all|we're all|nobody|no one|people|your)\b/i.test(after));
    return isAside ? swapAll(match, reading, kind, null) : null;
  },
);

export const comesIn = shape(
  look("where-it-comes-in", "stock-phrase", "mild", "A curtain going up on a product."),
  `\\b(?:and )?that(?:'s| is) (?:exactly )?where (${END_OF_THOUGHT}{1,40}?) comes? in\\b`,
  (match, reading, kind) => {
    const who = match[1]!;
    const helps = /^(?:i|we|you)$/i.test(who) ? "can help" : isPlural(who.toLowerCase().split(" ").at(-1)!) ? "help" : "helps";
    const at = match.index + match[0].toLowerCase().indexOf("where ") + 6;
    const end = match.index + match[0].length;
    const isName = /^\p{Lu}/u.test(who);
    // "That's where Planly comes in. It sends the reminders": Planly can send them itself.
    const next = /^[.!] it(?= [a-z]+s )/i.exec(reading.flat.slice(end, end + 30));
    if (next && isName) return { ...kind, start: match.index, end, edits: [{ start: match.index, end: end + next[0].length, text: who }] };
    return {
      ...kind,
      dropsSentence: "when empty",
      start: match.index,
      end,
      edits: [
        { start: match.index, end: at, text: "" },
        ...(isName ? [] : [{ start: at, end: at + 1, text: who[0]!.toUpperCase() }]),
        { start: at + who.length, end, text: ` ${helps}` },
      ],
    };
  },
);
