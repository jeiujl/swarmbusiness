import { figuresIn, readPhrase } from "../../brief";
import { baseOf } from "../../brief/verbs";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { capitalize, countWords, decapitalize, normalize, stop, unstop, words } from "../../text";
import { isCommand, readCorpus } from "../voice-cloner/corpus";

/**
 * Looks for the answer to a comment in the reel it was left on. Anything it
 * returns is the creator's own words, so a reply can repeat it as true.
 */
export interface ReelLine {
  text: string;
  /** What it is about: word stems plus a few ideas such as "#date". */
  about: ReadonlySet<string>;
  /** It tells the viewer to do something. */
  command: boolean;
}

export interface Reel {
  title: string;
  text: string;
  lines: readonly ReelLine[];
  about: ReadonlySet<string>;
}

export interface ReelAnswer {
  /** Ready to say: "Twenty five minutes at two hundred." */
  text: string;
  /** The line it came from. */
  line: string;
  /** False when it is close but might answer something else. */
  sure: boolean;
}

/* ---------------------------- What a line is about --------------------- */

/** Different words for one idea, so "made up a date" meets "invented a deadline". */
const IDEAS: readonly (readonly [string, RegExp])[] = [
  ["#invent", /\b(?:made|make|makes|making) (?:it |things |stuff |them |that )?up\b|\b(?:invent\w*|fake\w*|hallucinat\w*|imagin\w*)\b/],
  ["#date", /\b(?:dates?|deadlines?|due)\b/],
  ["#heat", /\b(?:ovens?|bak(?:e|ed|ing)|roast\w*|cook(?:ed|ing)?|degrees|temperature|temp|gas mark|air ?fryer|at (?:a |one |two )?(?:hundred|\d{3})\b)/],
  ["#money", /\b(?:cost\w*|prices?|pay|paid|paying|cheap\w*|expensive|afford|pounds?|quid|dollars?|budget|tenner|fiver)\b|[\u00A3$\u20AC]\d/],
  ["#water", /\b(?:water\w*|overwater\w*|underwater\w*|drown\w*)\b/],
];

/** Verbs and nouns that turn up in every question and say nothing about its subject. */
const EMPTY = new Set(
  (
    "thing stuff way time use work go get make do take put need want look say tell think know mean let keep try give come see find happen " +
    "question sorry please thank love great good best nice fine video reel post clip one lot long often hot first second again " +
    "today yesterday week month year minute hour day guy people person someone actually honestly definitely literally basically " +
    "normal dumb quick wait mind start enough whole full half next last new old same different big small little other " +
    "thing bit part side point kind sort type everyone someone help idea nice cool wow lol " +
    "one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand number couple"
  ).split(" "),
);

const ODD_FORMS: Record<string, string> = { dying: "die", died: "die", dies: "die", dead: "die" };

export function stem(word: string): string {
  const plain = word.toLowerCase().replace(/'s$/, "");
  if (Object.hasOwn(ODD_FORMS, plain)) return ODD_FORMS[plain]!;
  const base = baseOf(plain);
  if (base) return base;
  if (/ies$/.test(plain) && plain.length > 4) return `${plain.slice(0, -3)}y`;
  if (/(?:ss|us|is)$/.test(plain) || plain.length < 4) return plain;
  return plain.replace(/(?:ches|shes|xes|oes)$/, (end) => end.slice(0, -2)).replace(/s$/, "");
}

/** Topic words and ideas in a piece of text. */
export function aboutOf(text: string): Set<string> {
  let rest = normalize(text).toLowerCase();
  const found = new Set<string>();
  for (const [idea, pattern] of IDEAS) {
    if (!pattern.test(rest)) continue;
    found.add(idea);
    rest = rest.replace(new RegExp(pattern, "g"), " ");
  }
  for (const word of words(rest)) {
    if (FUNCTION_WORDS.has(word)) continue;
    const root = stem(word);
    if (root.length > 2 && !EMPTY.has(root) && !/^\d/.test(root)) found.add(root);
  }
  return found;
}

function shared(a: ReadonlySet<string>, b: ReadonlySet<string>): string[] {
  return [...a].filter((item) => b.has(item));
}

export function readReel(post: { title: string; text: string } | undefined): Reel | null {
  if (!post?.text.trim()) return null;
  const text = normalize(post.text);
  const [doc] = readCorpus([{ id: "reel", title: post.title, text }], { name: "", handle: "" }).docs;
  if (!doc) return null;
  const lines = doc.lines.map((line) => ({ text: line.text.trim(), about: aboutOf(line.text), command: isCommand(line) }));
  return { title: post.title, text, lines, about: aboutOf(`${post.title}. ${text}`) };
}

/* ---------------------------- Saying a line again ---------------------- */

/** Drops "so", "and" and "listen" from the front, and ends it with a stop. */
function sayAgain(text: string): string {
  const bare = text.replace(/^(?:(?:so|and|but|because|like|ok|okay|well|now|then|listen|also|honestly)\b[,.]? ?)+(?=\S)/i, "");
  return stop(capitalize(bare.trim()));
}

const NUMBER =
  "(?:\\d+(?:\\.\\d+)?|(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)[ -]?)+)";
const UNIT = "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|nights?|weeks?|months?|years?)";
const SPAN = `(?:(?:about |around |roughly |at least |up to )?(?:${NUMBER}(?: (?:to|or) ${NUMBER})? ?${UNIT}|half an hour|an hour(?: and a half)?|a (?:couple of|few) ${UNIT}|a (?:minute|day|week|month|year)|overnight))`;

export type Measure = "duration" | "temperature" | "frequency" | "cost";

const MEASURES: Record<Measure, RegExp> = {
  duration: new RegExp(`\\b${SPAN}(?: at (?:a )?(?:${NUMBER}|low|high|medium)(?: degrees)?)?`, "i"),
  temperature: new RegExp(`\\b(?:at|to|on) (${NUMBER}(?: degrees| c\\b| f\\b)?(?: fan)?|gas mark \\w+|(?:a )?(?:low|medium|high)(?: heat)?)\\b(?! (?:people|of|minutes?|hours?|days?|weeks?))`, "i"),
  frequency: new RegExp(
    `\\b(?:every (?:(?:other|second|single|few|${NUMBER}) )?(?:days?|mornings?|nights?|evenings?|weeks?|months?|hours?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:once|twice|${NUMBER} times) (?:a|every|per) (?:day|week|month|year|night)|daily|weekly|monthly)(?: (?:before|after|at) (?:work|bed|breakfast|dinner|lunch|night|midnight|noon))?`,
    "i",
  ),
  cost: new RegExp(`(?:[\\u00A3$\\u20AC] ?\\d[\\d,.]*|\\b${NUMBER} ?(?:pounds?|quid|dollars?|bucks|euros?|pence|cents)\\b|\\b(?:a )?(?:tenner|fiver)\\b)`, "i"),
};

/** About the creator's life rather than instructions: "I've got forty minutes before somebody melts down". */
const ABOUT_LIFE = /\b(?:i've got|i have got|i was|my (?:kids?|eldest|youngest|husband|wife|mum|dad|boss)|years? (?:of|in|ago)|when i was)\b/i;
const SHORT_LINE = 10;

/** The part of a long line that the match sits in, so "a short nap" isn't timed by "within an hour". */
function clauseAround(text: string, at: number): string {
  if (countWords(text) <= SHORT_LINE) return text;
  const start = Math.max(text.lastIndexOf(",", at), text.lastIndexOf(";", at)) + 1;
  const end = text.slice(at).search(/[,;]/);
  return text.slice(start, end === -1 ? undefined : at + end);
}

/** "How long in the oven?" when the reel says "Twenty five minutes at two hundred." */
export function measureIn(reel: Reel, measure: Measure, question: string): ReelAnswer | null {
  const asked = [...aboutOf(question)];
  const title = aboutOf(reel.title);
  const found = reel.lines.flatMap((line, index) => {
    const match = MEASURES[measure].exec(line.text);
    if (!match) return [];
    const isShort = countWords(line.text) <= SHORT_LINE;
    const near = new Set(aboutOf(clauseAround(line.text, match.index)));
    // A fragment like "One minute." belongs to the line before it.
    if (isShort) for (const item of reel.lines[index - 1]?.about ?? []) near.add(item);
    const covered = asked.filter((item) => near.has(item)).length;
    const onTopic = asked.every((item) => near.has(item) || title.has(item));
    const score = covered * 2 + (isShort ? 1 : 0) - (ABOUT_LIFE.test(line.text) ? 3 : 0);
    return [{ line, phrase: (match[1] ?? match[0]).trim(), score, onTopic }];
  });
  const [best, next] = found.sort((a, b) => b.score - a.score);
  if (!best) return null;
  const clear = !next || best.score > next.score;
  return { text: stop(capitalize(best.phrase)), line: best.line.text, sure: clear && best.onTopic && best.score >= 0 };
}

const AMOUNT_START = new RegExp(`^(?:${NUMBER}|a|an|some|more|less|half|loads|plenty|enough|just|the whole|another)\\b`, "i");

/** "How much oil?" when the reel lists "more oil than you're comfortable with". */
export function amountIn(reel: Reel, noun: string): ReelAnswer | null {
  const root = stem(noun.split(" ").at(-1)!);
  for (const line of reel.lines) {
    if (!line.about.has(root)) continue;
    const chunk = line.text.split(/[,;.!?]/).find((part) => aboutOf(part).has(root))?.trim() ?? "";
    const figure = figuresIn(chunk).find((item) => aboutOf(item.text).has(root));
    if (figure) return { text: stop(capitalize(figure.text)), line: line.text, sure: true };
    const size = countWords(chunk);
    if (size <= 9 && AMOUNT_START.test(chunk)) {
      return { text: stop(capitalize(chunk)), line: line.text, sure: true };
    }
  }
  return null;
}

/** "Why do they split?" The line after they ask it themselves, or whatever follows "because". */
export function reasonIn(reel: Reel, question: string): ReelAnswer | null {
  const asked = [...aboutOf(question)];
  if (asked.length === 0) return null;
  for (const [index, line] of reel.lines.entries()) {
    const around = new Set([...line.about, ...(reel.lines[index - 1]?.about ?? [])]);
    const hits = asked.filter((item) => around.has(item)).length;
    if (hits === 0) continue;
    const sure = hits === asked.length;
    // "It is not dying because you're bad at plants" is the wrong reason.
    const because = /\b(?:not|isn't|aren't|never)\b.*\bbecause\b/i.test(line.text) ? null : /\bbecause (.+)$/i.exec(line.text)?.[1];
    if (because && countWords(because) >= 3 && countWords(because) <= 22) return { text: sayAgain(because), line: line.text, sure };
    const next = reel.lines[index + 1];
    if (/\bwhy\b/i.test(line.text) && !because && next && countWords(next.text) <= 22 && !/\bnot\b/i.test(line.text)) {
      return { text: sayAgain(next.text), line: next.text, sure };
    }
  }
  return null;
}

const ADVICE = /\b(?:do not need|don't need|don't have to|do not have to|never|always|you can(?:'t|not)?|must|have to|the trick is|don't|do not|should|shouldn't)\b/i;

/** How something turned out: "the torch is the only thing that worked". */
const OUTCOME = /\b(?:only thing that (?:worked|works|helped)|(?:didn't|doesn't|never|not) (?:work|worked|help|helped)|works? (?:best|better|fine)|worked (?:best|better|fine|first time))\b/i;

/** A yes or no question the reel already settles: "Do I boil them first?" */
export function ruleIn(reel: Reel, question: string): ReelAnswer | null {
  const asked = [...aboutOf(question)];
  if (asked.length === 0 || asked.some((item) => !reel.about.has(item))) return null;
  const near = (index: number) => new Set(reel.lines.slice(Math.max(0, index - 2), index + 1).flatMap((line) => [...line.about]));
  const ranked = reel.lines.flatMap((line, index) => {
    const outcome = OUTCOME.test(line.text);
    if ((!ADVICE.test(line.text) && !outcome) || countWords(line.text) > 20 || isReported(line.text)) return [];
    const around = outcome ? near(index) : line.about;
    const hits = asked.filter((item) => around.has(item)).length;
    return hits > 0 ? [{ line, hits }] : [];
  });
  const [best, next] = ranked.sort((a, b) => b.hits - a.hits);
  if (!best) return null;
  return { text: sayAgain(best.line.text), line: best.line.text, sure: best.hits === asked.length && best.hits > (next?.hits ?? 0) };
}

/** Names said in the middle of a sentence, for "which app was it?" when there is only one. */
export function onlyNameIn(reel: Reel): string | null {
  const names = new Set<string>();
  for (const { text } of reel.lines) {
    for (const match of text.matchAll(/[\p{Ll}\d,] ((?:\p{Lu}[\p{L}\p{N}]+)(?: \p{Lu}[\p{L}\p{N}]+)*)/gu)) {
      const name = match[1]!;
      if (decapitalize(name) !== name && !/^(?:AI|UK|US|USA|EU|TV|PC|DIY|VAT|ISA|CV|DM|PDF|OK)$/.test(name)) names.add(name);
    }
  }
  return names.size === 1 ? [...names][0]! : null;
}

/* ---------------------------- Verdicts --------------------------------- */

export interface Verdict {
  /** "the notes" */
  subject: string;
  good: boolean;
  line: string;
}

const GOOD = "facts?|true|real|a yes|a keeper|a hit|worth it|worth the money|worth every penny|great|brilliant|good|the good bit|legit";
const BAD = "hype|a myth|myths?|false|fake|a no|a miss|rubbish|useless|decoration|not worth it|a waste of (?:time|money)|the bad bit|nonsense";
const VERDICT = new RegExp(`^(?:so,? |and |but )?((?:the|this|that|its|my|your) .{2,60}?) (?:is|are|was|were) (?:a |an |just |pure |all )?(?:(${GOOD})|(${BAD}))[.!]?$`, "i");

/** Lines where the creator comes down on one side: "The notes are a fact." */
export function verdictsIn(reel: Reel): Verdict[] {
  return reel.lines.flatMap(({ text }) => {
    const match = VERDICT.exec(text);
    if (!match) return [];
    const subject = decapitalize(match[1]!);
    return countWords(subject) <= 7 ? [{ subject, good: match[2] !== undefined, line: text }] : [];
  });
}

/* ---------------------------- Evidence --------------------------------- */

/** Someone else's belief, repeated so the creator can answer it. */
function isReported(text: string): boolean {
  return /\b(?:belief|believe|everyone (?:says|thinks|keeps)|people (?:say|think)|(?:he|she|it|they|packet|label|box|app|guy|internet|recipe|ad)(?: \w+){0,4} says?|i (?:know|get) what|am often asked|you've (?:probably )?(?:heard|been told))\b/i.test(text);
}

const COUNTED_BACK = /^(?:and |but )?(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+|most|some|half|none|all|both) of (?:them|those|these)\b/i;
const TESTED = /\bi(?:'ve| have)? (?:\w+ )?(?:gave|tried|tested|used|made|ran|put|bought|checked|asked|sent|planted|cooked|baked|took|did|counted|measured|wrote|got|had|let|have)\b|\bit took me\b/i;

export interface Evidence {
  /** A full sentence in the creator's words. */
  text: string;
  /** True when it is something they did or saw, not only something they say. */
  tested: boolean;
  line: string;
}

function canStandAlone(line: ReelLine): boolean {
  const size = countWords(line.text);
  if (size < 4 || size > 26 || /\?$/.test(line.text) || isReported(line.text)) return false;
  const text = sayAgain(line.text);
  return readPhrase(text).shape === "statement" || /^what .+ (?:is|was) /i.test(text);
}

/** The line in the reel that answers someone who disagrees. */
export function evidenceFor(reel: Reel, comment: string): Evidence | null {
  const said = aboutOf(comment);
  const ranked = reel.lines
    .map((line, index) => ({ line, index, hits: shared(said, line.about).length, tested: TESTED.test(line.text) }))
    .filter(({ hits }) => hits > 0)
    .sort((a, b) => b.hits - a.hits || Number(b.tested) - Number(a.tested) || a.index - b.index);
  const top = ranked[0];
  if (!top) return null;

  // They repeat what the reel set out to answer, so the answer is the line after it.
  const reply = isReported(top.line.text) ? reel.lines[top.index + 1] : undefined;
  if (reply && canStandAlone(reply)) return { text: sayAgain(reply.text), tested: false, line: reply.text };

  const best = ranked.find(({ line }) => canStandAlone(line));
  if (!best || best.hits < top.hits - 1) return null;
  const { text } = best.line;

  // "I tried the copper tape" is half a story: say how it ended.
  const ending = reel.lines.slice(best.index + 1, best.index + 4).find((line) => OUTCOME.test(line.text));
  if (/\btried\b/i.test(text) && ending && countWords(ending.text) <= 20) return { text: sayAgain(ending.text), tested: true, line: ending.text };

  if (COUNTED_BACK.test(text)) {
    // "Two of them invented a deadline" needs the line that says what "them" are.
    const start = reel.lines.slice(0, best.index).reverse().find((line) => TESTED.test(line.text) && figuresIn(line.text).length > 0);
    if (!start) return null;
    return { text: `${unstop(sayAgain(start.text))} and ${unstop(decapitalize(sayAgain(text)))}.`, tested: true, line: text };
  }
  return { text: sayAgain(text), tested: best.tested, line: text };
}

/* ---------------------------- Lines worth repeating -------------------- */

const ASKS_FOR_SOMETHING = /^(?:(?:save|send|share|keep) (?:this|it)|tell me|let me know|follow|comment|tag|subscribe|listen|look|wait|stop scrolling|don't forget|do not forget|imagine|remember|say)\b/i;
const TOLD_POLITELY = /^(?:what (?:i|we) (?:would |'d )?(?:encourage|recommend|suggest|want|like|tell)\b.{0,30}?\bis|(?:my|the) (?:advice|suggestion|trick) is) to (.+)$/i;
const TOLD_SOMEONE = /^if you\b[^.]{2,40}?,? ((?:do not|don't|just|start|get|make|go|try|keep|use|stop|take|put|buy) .+)$/i;
const MAX_ADVICE = 16;

/** Keeps the reason when it's short enough to say, and stops before a second instruction. */
function trimAdvice(told: string): string {
  const one = told.split(/,? and to |, which |, but /)[0]!;
  const [act = "", reason = ""] = one.split(/,? because /);
  const kept = reason && countWords(reason) > 3 && countWords(one) <= MAX_ADVICE ? one : act;
  return kept.replace(/^(?:just|please) /i, "").replace(/(\p{L}) just (?=(?:go|look|start|get|put|leave)\b)/iu, "$1, just ");
}

/**
 * What the creator tells people to do in the reel, ready to say again: "Grate
 * some parmesan over it." Best first.
 */
export function adviceIn(reel: Reel): string[] {
  return reel.lines.flatMap(({ text, command }) => {
    const told = TOLD_POLITELY.exec(text)?.[1] ?? TOLD_SOMEONE.exec(sayAgain(text))?.[1] ?? (command ? text : null);
    if (!told) return [];
    const bare = trimAdvice(unstop(sayAgain(told)));
    const size = countWords(bare);
    if (size < 3 || size > MAX_ADVICE || ASKS_FOR_SOMETHING.test(bare) || /["\u201C]/.test(bare)) return [];
    return [stop(capitalize(bare))];
  });
}

/**
 * The point of the reel in one line, for somebody who missed it: the verdict if
 * there is one, then the rule it teaches, then the advice.
 */
export function gistOf(reel: Reel): string | null {
  const verdicts = verdictsIn(reel);
  const good = verdicts.find((item) => item.good);
  const bad = verdicts.find((item) => !item.good);
  if (good && bad) return `${sayAgain(good.line)} ${sayAgain(bad.line)}`;
  const title = aboutOf(reel.title);
  const rule = reel.lines.find(
    ({ text, about }) => ADVICE.test(text) && !isReported(text) && countWords(text) >= 4 && countWords(text) <= 16 && shared(about, title).length > 0,
  );
  return rule ? sayAgain(rule.text) : (adviceIn(reel)[0] ?? null);
}

/** "Morning or night?" when the reel only ever mentions one of them. */
export function optionIn(reel: Reel, options: string): ReelAnswer | null {
  const sides = options.split(" or ").map((side) => [...aboutOf(side)]);
  const [left = [], right = []] = sides;
  const mentions = (side: string[]) => side.filter((item) => !sides.every((other) => other.includes(item))).some((item) => reel.about.has(item));
  const winner = mentions(left) === mentions(right) ? null : mentions(left) ? left : right;
  const line = winner && reel.lines.find(({ about }) => winner.some((item) => about.has(item)));
  if (!line) return null;
  if (countWords(line.text) <= 14) return { text: sayAgain(line.text), line: line.text, sure: true };
  const phrase = MEASURES.frequency.exec(line.text)?.[0];
  const names = phrase && winner!.some((item) => aboutOf(phrase).has(item));
  return { text: stop(capitalize(phrase ?? "")), line: line.text, sure: Boolean(names) };
}

/** When they'll want it, from the creator's own "Save this before your next call". */
export function momentIn(reel: Reel): string | null {
  for (const { text } of reel.lines) {
    const moment = /\b(?:save|keep) (?:this|it) ((?:for when|before|until|for|when) .+?)[.!?\s]*$/i.exec(text)?.[1];
    if (moment && countWords(moment) <= 12) return decapitalize(moment);
  }
  return null;
}

/** The ingredients or the steps, when the reel lists them, with the time that goes with them. */
export function methodIn(reel: Reel): string | null {
  const at = reel.lines.findIndex(({ text }) => text.split(",").length >= 4 && countWords(text) <= 26 && !/\b(?:i|we)\b/i.test(text));
  if (at === -1) return null;
  const next = reel.lines[at + 1]?.text ?? "";
  const list = sayAgain(reel.lines[at]!.text);
  return MEASURES.duration.test(next) && countWords(next) <= SHORT_LINE ? `${list} ${sayAgain(next)}` : list;
}
