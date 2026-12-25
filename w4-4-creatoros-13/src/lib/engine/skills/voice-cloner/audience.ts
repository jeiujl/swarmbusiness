import { AMBIGUOUS_COMMANDS, COMMAND_VERBS } from "../../lexicons/words";
import type { Span } from "../../types";
import type { Corpus } from "./corpus";
import { pluralOf, type SaidLine } from "./said";

/** Who the creator says they are talking to, in the creator's own words. */
export interface Audience extends Span {
  /** "people who run a small business" */
  text: string;
  quote: string;
  doc: number;
}

/** Verbs that say who someone is, not what they feel like doing right now. */
const LIVES =
  "run|own|work|teach|sell|make|live|rent|coach|manage|freelance|struggle|suffer|cook|bake|travel|train|write|sew|knit|garden|commute|study|parent|homeschool|play|paint|grow|drive|ride|lift|swim|design|build|code|nurse|lead|hire|cater|farm|love|hate";
const HAS_WHAT =
  "(?:kids|children|a toddler|a baby|a newborn|teenagers|a teenager|twins|a dog|a puppy|a cat|a horse|adhd|curly hair|fine hair|dry skin|oily skin|sensitive skin|a small (?:kitchen|garden|flat|apartment|business|space|team)|a balcony|a garden|a job interview|a full-time job|a business|a shop|a studio|a salon|clients|staff|employees|tenants|back pain|knee pain|anxiety|diabetes|eczema|insomnia|pcos|endometriosis|an online shop|a newsletter|a podcast)";
/** Where the description of the person stops and the advice starts. */
const STOPS_BEFORE = /^(?:,|"|and|then|so|but|because|you|i|we|it|this|that|these|here's|there's|the|just|please|don't|do|never|always|or|when|while|for)$/i;

const NOT_A_GROUP = /^(?:bit|fan|good|little|lot|few|big|huge|visual|quick|member|follower|viewer|human|person|people)\b/i;
const PASSING =
  /^(?:watching|reading|looking|listening|seeing|thinking|wondering|going|asking|still|here|ready|done|sure|right|wrong|not|anything|like|the|in\b(?! your)|on\b|at\b|interested|curious|happy|lucky|unsure|using|doing|getting|making|having)\b/i;

/** "A small shop" and "your first book": after an article, "shop" and "book" are things and not orders. */
const isThing = (key: string, before: readonly string[]) =>
  AMBIGUOUS_COMMANDS.has(key) && before.slice(-3).some((word) => /^(?:a|an|the|your|my|their|small|new|first|own|little|online)$/i.test(word));

function takeDescription(words: readonly string[], limit: number): string[] {
  const kept: string[] = [];
  for (const word of words) {
    const key = word.toLowerCase();
    // "New to the game" needs its "the". "If you run a shop the best thing" doesn't.
    const goesOn = key === "the" && /^(?:to|in|with|on|at|of|for|by|from)$/i.test(kept.at(-1) ?? "");
    if (kept.length > 0 && !goesOn && (STOPS_BEFORE.test(key) || (COMMAND_VERBS.has(key) && !isThing(key, kept)))) break;
    if (/^[,"]$/.test(word)) break;
    kept.push(word);
    if (kept.length >= limit) break;
  }
  while (kept.length > 0 && /^(?:a|an|the|of|to|in|on|with|for|at|from|your|more|than|really)$/i.test(kept.at(-1)!)) kept.pop();
  return kept;
}

const toThem = (text: string) =>
  text
    .replace(/\byourself\b/gi, "themselves")
    .replace(/\byours\b/gi, "theirs")
    .replace(/\byour\b/gi, "their")
    .replace(/\byou're\b/gi, "they're")
    .replace(/\byou\b/gi, "them");

/** "a small business owner on her own" to "small business owners on her own". */
function pluralGroup(words: readonly string[]): string | null {
  const [, ...rest] = words;
  if (rest.length === 0 || NOT_A_GROUP.test(rest.join(" "))) return null;
  const head = rest.findIndex((word) => /^(?:on|in|with|at|of|from|who|working|running|living|trying)$/i.test(word));
  const noun = head === -1 ? rest.length - 1 : head - 1;
  if (noun < 0) return null;
  return rest.map((word, at) => (at === noun ? pluralOf(word) : word)).join(" ");
}

interface Reading {
  text: string;
  /** Words of the transcript used, counted from the start of the match. */
  used: number;
}

function readYouAre(rest: readonly string[]): Reading | null {
  const words = takeDescription(rest, 7);
  if (words.length === 0 || /^(?:new|self|allergic|stuck|afraid|scared|tired)$/i.test(words.join(" "))) return null;
  const said = words.join(" ");
  if (/^(?:a|an)$/i.test(words[0]!)) {
    const group = pluralGroup(words);
    return group ? { text: toThem(group), used: words.length } : null;
  }
  if (PASSING.test(said)) return null;
  if (/^\w+ing$/i.test(words[0]!) || /^(?:over|under|in) /i.test(said)) return { text: `people ${toThem(said)}`, used: words.length };
  if (/^(?:new|self-employed|self|vegan|vegetarian|pregnant|retired|scared|tired|nervous|afraid|terrified|broke|single|married|disabled|freelance|allergic|stuck)\b/i.test(said)) {
    return { text: `people who are ${toThem(said)}`, used: words.length };
  }
  return null;
}

const YOU_ARE = /\bif you(?:'re| are) (.+)$/i;
const YOU_DO = new RegExp(`\\bif you (${LIVES}) (.+)$`, "i");
const YOU_HAVE = new RegExp(`\\bif you(?:'ve got| have| got) (${HAS_WHAT})\\b`, "i");
const YOU_HAVE_BEEN = /\bif you(?:'ve| have) been (\w+ing .+)$/i;
const FOR_PEOPLE = /\bfor (?:people|anyone|anybody|everyone|those) (?:who|that) (.+)$/i;
/** "Quick one for anyone learning English." */
const FOR_DOING = /\bfor (?:people|anyone|anybody|everyone|those|you if you're) ((?!going|doing|being|having|getting|looking at|watching)\w+ing .+)$/i;
/** "This is for people with curly hair." */
const FOR_HAVING = new RegExp(`\\bfor (?:people|anyone|anybody|everyone|those) with (${HAS_WHAT}|[\\p{L}'-]+(?: [\\p{L}'-]+)?)(?= |$)`, "iu");
const FOR_GROUP = /\b(?:this (?:one )?is|this one's|one) for (?:the |my |all (?:the |my |you )?)?((?:\w+ ){0,2}(?:beginners|parents|mums|moms|dads|owners|freelancers|teachers|nurses|students|founders|runners|renters|writers|designers|cooks|bakers|gardeners|managers|carers|women|men))\b/i;

function readAudience(text: string): { index: number; length: number; reading: string } | null {
  const measure = (match: RegExpExecArray, lead: string, used: readonly string[]) => (lead + used.join(" ")).length;

  const are = YOU_ARE.exec(text);
  if (are) {
    const rest = are[1]!.split(" ");
    const reading = readYouAre(rest);
    if (reading) {
      const lead = are[0].slice(0, are[0].length - are[1]!.length);
      return { index: are.index, length: measure(are, lead, rest.slice(0, reading.used)), reading: reading.text };
    }
  }
  const been = YOU_HAVE_BEEN.exec(text);
  if (been) {
    const words = takeDescription(been[1]!.split(" "), 6);
    const lead = been[0].slice(0, been[0].length - been[1]!.length);
    if (words.length > 0) {
      return { index: been.index, length: measure(been, lead, words), reading: `people who have been ${toThem(words.join(" "))}` };
    }
  }
  const have = YOU_HAVE.exec(text);
  if (have) return { index: have.index, length: have[0].length, reading: `people who have ${toThem(have[1]!)}` };

  const does = YOU_DO.exec(text);
  if (does) {
    const words = takeDescription(does[2]!.split(" "), 6);
    const vague = /^(?:it|this|that|them|these|those|so|me|to|up|out)\b/i.test(words.join(" "));
    if (words.length > 0 && !vague) {
      const lead = does[0].slice(0, does[0].length - does[2]!.length);
      return { index: does.index, length: measure(does, lead, words), reading: `people who ${does[1]!.toLowerCase()} ${toThem(words.join(" "))}` };
    }
  }
  const doing = FOR_DOING.exec(text);
  if (doing) {
    const words = takeDescription(doing[1]!.split(" "), 5);
    if (words.length > 1) {
      const lead = doing[0].slice(0, doing[0].length - doing[1]!.length);
      return { index: doing.index, length: measure(doing, lead, words), reading: `people ${toThem(words.join(" "))}` };
    }
  }
  const having = FOR_HAVING.exec(text);
  if (having) return { index: having.index, length: having[0].length, reading: `people with ${toThem(having[1]!)}` };
  const people = FOR_PEOPLE.exec(text);
  if (people) {
    const words = takeDescription(people[1]!.split(" "), 8);
    if (words.length > 1) {
      const lead = people[0].slice(0, people[0].length - people[1]!.length);
      const plural = [words[0]!.replace(/^is$/i, "are").replace(/^has$/i, "have"), ...words.slice(1)].join(" ");
      return { index: people.index, length: measure(people, lead, words), reading: `people who ${toThem(plural)}` };
    }
  }
  const group = FOR_GROUP.exec(text);
  if (group) return { index: group.index, length: group[0].length, reading: group[1]!.toLowerCase() };
  return null;
}

export function findAudience(corpus: Corpus, lines: readonly SaidLine[]): Audience | null {
  if (!corpus.isEnglish) return null;
  const found = lines.flatMap((line) => {
    const reading = readAudience(line.text);
    if (!reading) return [];
    const span = line.span(reading.index, reading.length);
    const quote = corpus.docs[line.doc]!.text.slice(span.start, span.end);
    return [{ text: reading.reading, doc: line.doc, quote, ...span }];
  });
  // The description that more transcripts share wins: "feeding a family" over "feeding a family on a budget".
  const shared = (item: Audience) => new Set(found.filter((other) => other.text.startsWith(item.text)).map((other) => other.doc)).size;
  const [best] = [...found].sort((a, b) => shared(b) - shared(a) || a.text.length - b.text.length);
  return best ?? null;
}
