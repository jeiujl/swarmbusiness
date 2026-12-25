import {
  anyOne,
  asFirstPerson,
  asQuestion,
  asTopic,
  asYouDo,
  assumedIn,
  bareName,
  deny,
  figuresIn,
  isPluralName,
  nameIt,
  readPhrase,
  subjectIn,
  thisOne,
  toBase,
  trimTail,
} from "../../brief";
import { gist, labelFor, sharesGist, shortStory, standAlone, type Material } from "../../brief/material";
import { alreadyOpens, openWith } from "../../brief/speaker";
import { isVerb } from "../../brief/verbs";
import { capitalize, countWords, sentences, stop } from "../../text";
import { toneOf } from "../../voice-kit";

/**
 * Opening lines, built from what the brief holds. Each function returns null
 * when the brief can't support its line, so nothing is ever forced.
 */
export type Line = (material: Material) => string | null;

/** What a line is about. Three hooks from one part of the brief are one hook. */
export type LineSource = "claim" | "found" | "did" | "stakes" | "takeaway" | "topic" | "gap";

const MAX_WORDS = 15;
/** People who talk in long sentences sound clipped below this. */
const MAX_FLOWING_WORDS = 17;
/** A [gap] is usually longer than what goes in it. */
const MAX_GAP_WORDS = 19;

const isFlowing = ({ speaker }: Material) => speaker.style === "flowing" || speaker.formal;
const isPunchy = ({ speaker }: Material) => speaker.style === "punchy" || speaker.style === "plain";
const onlyTopic = ({ story, findings, promise }: Material) => !story && !promise && findings.length === 0;

function fits(line: string | null, max = MAX_WORDS): string | null {
  return line && countWords(line) <= max ? line : null;
}

const be = (name: string) => (isPluralName(name) ? "are" : "is");

/* ---------------------------- The claim -------------------------------- */

const itSays: Line = ({ isProduct, name, promise }) =>
  isProduct && promise ? fits(`${thisOne(name!)} ${isPluralName(name!) ? "say" : "says"} ${promise}`) : null;

const itSaysTested: Line = (m) => {
  const story = shortStory(m, 9, anyOne);
  const quotable = m.core && !/^(?:you|i|we|it)\b/i.test(m.core);
  return m.isProduct && story && quotable && !isFlowing(m) ? fits(`${story} "${capitalize(m.core!)}," it says`) : null;
};

const supposedly: Line = (m) => (m.promise && m.isProduct && toneOf(m.voice, "skeptical") >= 60 ? fits(`${m.promise}. Allegedly`) : null);

const tradeAsPromised: Line = (m) => (m.trade && isPunchy(m) && m.story ? fits(`${m.trade.from}, ${m.trade.to}. That's the promise`) : null);

/** "it only needs a new cover" is about one chair, and nobody has an opinion on one chair. */
const isAboutIt = ({ promise }: Material) => /^(?:it|they|this|that)\b/i.test(promise ?? "");

/** "Can you really do it in three days?" says nothing until they know what "it" is. */
function withSubject(m: Material, line: string): string {
  if (!/\b(?:it|this|they|them)\b/i.test(line)) return line;
  const label = labelFor(m);
  if (label && !m.isProduct) return `${capitalize(label)}. ${line}`;
  return m.name ? nameIt(line, thisOne(m.name)) : line;
}

const everyoneSays: Line = (m) => {
  if (!m.promise || m.isProduct || isFlowing(m) || isAboutIt(m)) return null;
  const line = withSubject(m, stop(`Everyone says ${m.promise}`));
  const story = shortStory(m, 8, anyOne);
  return (story && fits(`${line} ${story}`)) ?? fits(line);
};

const youWouldThink: Line = (m) => (m.promise && isAboutIt(m) && !m.isProduct && !isFlowing(m) && m.name ? fits(`You'd think ${m.inside(nameIt(m.promise, thisOne(m.name)))}`) : null);

/** What people are said to believe: a claim about things in general, with the thing named. */
function belief(m: Material): string | null {
  if (!m.promise || !isFlowing(m)) return null;
  if (!isAboutIt(m)) return m.promise;
  return m.name && isPluralName(m.name) ? m.inside(nameIt(m.promise, thisOne(m.name))) : null;
}

const temptingToBelieve: Line = (m) => (belief(m) ? fits(`It is tempting to believe that ${belief(m)}`, MAX_FLOWING_WORDS) : null);
const manyBelieve: Line = (m) => (belief(m) ? fits(`Many people believe that ${belief(m)}`, MAX_FLOWING_WORDS) : null);
const youMightThink: Line = (m) => (m.promise && isAboutIt(m) && !belief(m) && isFlowing(m) && m.name ? fits(`You might think that ${m.inside(nameIt(m.promise, thisOne(m.name)))}`, MAX_FLOWING_WORDS) : null);

/** Only when they did it without: a brief that says you need an oven, and a story about not using one. */
const notNeeded: Line = (m) => (m.needed && m.story && m.findings.length > 0 ? fits(deny(m.claim)) : null);

const whoSays: Line = (m) => (m.promise && !m.isProduct && !isAboutIt(m) && isPunchy(m) ? fits(withSubject(m, `Who says ${m.promise}?`)) : null);

function claimAsQuestion(m: Material, doubt: "" | "really"): string | null {
  const question = asQuestion(m.claim, doubt);
  return question && withSubject(m, question);
}

const isItTrue: Line = (m) => fits(claimAsQuestion(m, "really"));

const isItTrueTested: Line = (m) => {
  const question = claimAsQuestion(m, "really");
  const story = shortStory(m, 8, anyOne);
  return question && story && !isFlowing(m) ? fits(`${question} ${story}`) : null;
};

const isItTrueAtACost: Line = (m) => {
  const question = claimAsQuestion(m, "");
  return question && m.risk && isFlowing(m) ? fits(`${question} ${m.risk}`, MAX_FLOWING_WORDS) : null;
};

/** Better, quicker, cheaper: the only claims that could tempt anyone. */
const TEMPTS = /\b(?:better|best|faster|quicker|easier|cheaper|longer|stronger|works?|helps?|saves?|fixes|cures|free)\b/i;

const soundsTempting: Line = ({ speaker, trade, claim }) => {
  if (!speaker.callout) return null;
  if (trade) return fits(`${speaker.callout}, ${trade.to} from ${trade.from} sounds tempting`);
  const { subject = "", verb = "", rest = "", negative = false } = claim.clause ?? {};
  const isThing = /^(?:a|an|the|this) /i.test(subject) && countWords(subject) <= 4;
  return isThing && !negative && TEMPTS.test(`${verb} ${rest}`) ? fits(`${speaker.callout}, ${subject} can sound tempting`) : null;
};

const trackRecord: Line = ({ voice, trade, isProduct }) => {
  const count = voice.facts.find((fact) => fact.kind === "count" && /\b(?:tested|tried|reviewed|used)\b/.test(fact.text));
  return count && isProduct && trade ? fits(`${count.text}. This one promises ${trade.to}`) : null;
};

/* ---------------------------- What happened ---------------------------- */

/** "11 of them were the same tip in a different hat" to "11 were the same tip". */
function landing(finding: string | undefined, maxWords: number): string | null {
  return finding ? trimTail(finding.replace(/^(\S+) of them (?=\p{L})/u, "$1 "), maxWords) : null;
}

/** "Got four kilos." of what? "Potatoes in a bag. Got four kilos." */
function withLabel(finding: string, m: Material): string {
  const hasSubject = m.found.shape !== "action" || !isVerb(finding.split(" ")[0]!.toLowerCase(), "past");
  const label = hasSubject ? null : labelFor(m);
  return label ? `${capitalize(label)}. ${finding}` : finding;
}

const countedResult: Line = (m) => {
  const { findings } = m;
  const first = findings.findIndex((line) => figuresIn(line).length > 0);
  if (first === -1) return null;
  const opening = standAlone(withLabel(findings[first]!, m), m, thisOne);
  const punch = landing(findings[first + 1], 7);
  return (punch && fits(`${opening} ${punch}`)) ?? fits(opening);
};

const countedFromTrade: Line = ({ findings, trade }) => {
  const figure = figuresIn(findings[0] ?? "")[0];
  const punch = landing(findings[1], 8);
  return figure && trade && punch && figure.text !== trade.from ? fits(`${figure.text} from ${trade.from}. ${punch}`) : null;
};

/** "A whole roast chicken. Fifty minutes. No oven." */
const inFragments: Line = (m) => {
  const figure = m.findings.flatMap(figuresIn)[0];
  return m.name && m.needed && figure && isPunchy(m) ? fits(`${m.name}. ${figure.text}. No ${bareName(m.needed)}`) : null;
};

/* ---------------------------- What they did ---------------------------- */

const midStory: Line = (m) => shortStory(m, 14, anyOne);

/** "run an AI planner for a made-up bakery", to put to the viewer. */
function theirMove(m: Material, maxWords: number): string | null {
  const whole = asYouDo(m.did);
  const short = whole && trimTail(whole.split(/, (?:and )?then /)[0]!, maxWords, true);
  return short && m.name ? nameIt(short, anyOne(m.name)) : short;
}

const whatHappensWhen: Line = (m) => {
  const move = theirMove(m, 11);
  return move ? fits(withSubject(m, `What happens when you ${move}?`)) : null;
};

const wouldYou: Line = (m) => {
  const move = theirMove(m, 12);
  return move ? fits(withSubject(m, `Would you ${move}?`)) : null;
};

/* ---------------------------- Why it matters --------------------------- */

const plainRisk: Line = (m) => fits(m.risk && standAlone(m.risk, m, thisOne), isFlowing(m) ? MAX_FLOWING_WORDS : MAX_WORDS);

const riskForThem: Line = (m) =>
  m.risk && m.speaker.callout && /\b(?:you|your)\b/i.test(m.risk) && !/^(?:it|they|this|that)\b/i.test(m.risk)
    ? fits(`${m.speaker.callout}, ${m.inside(m.risk)}`, isFlowing(m) ? MAX_FLOWING_WORDS : MAX_WORDS)
    : null;

/* ---------------------------- What to do ------------------------------- */

const firstStep: Line = ({ advice, name, isProduct }) => {
  if (!advice || isProduct || /^(?:don't|do not|never|be|stop)\b/i.test(advice)) return null;
  const step = trimTail(advice.split(/, (?:and |but )?(?:then )?| and (?=let|then|leave)/)[0]!, 10);
  return step && fits(name ? nameIt(step, name) : step);
};

const topicAsOrder: Line = ({ topic }) => (topic.shape === "order" ? fits(topic.text) : null);

/* ---------------------------- The topic alone -------------------------- */

const whatTheyAsk: Line = (m) => fits(asQuestion(m.topic, isFlowing(m) ? "" : "actually"));

/** "5 mistakes first-time buyers make": a promise of a list, not a thing to have opinions on. */
const isList = ({ topic }: Material) => topic.shape === "thing" && /^(?!one\b)(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) /i.test(topic.text);

const topicAsList: Line = (m) => (isList(m) ? ((m.risk && fits(`${m.topic.text}. ${m.risk}`)) ?? fits(m.topic.text)) : null);

/** Works after "about", and isn't a list: "sourdough", "my morning routine", the retinol in "the truth about retinol". */
function aboutThing(m: Material): string | null {
  if (isList(m)) return null;
  const about = m.topic.shape === "question" ? m.name : asTopic(m.topic);
  const subject = about && subjectIn(about);
  return subject && countWords(subject) > 7 ? (m.name ?? subject) : subject;
}

/** "Potatoes. In a bag. On a balcony." */
const topicInPieces: Line = (m) => {
  const what = /^(?:growing|making|cooking|baking|building|keeping|eating) (.+)$/i.exec(m.topic.text)?.[1] ?? (m.topic.shape === "thing" ? m.topic.text : "");
  const pieces = what.split(/ (?=(?:in|on|with|without|at|under|for|from) )/);
  const short = pieces.length > 1 && pieces.length <= 3 && pieces.every((piece) => countWords(piece) <= 4);
  return short && !isFlowing(m) ? fits(pieces.join(". ")) : null;
};

const wouldYouTry: Line = ({ speaker, topic }) =>
  speaker.callout && topic.shape === "doing" && !sharesGist(speaker.callout, gist(topic.text)) ? fits(`${speaker.callout}, would you try ${trimTail(topic.text, 7) ?? topic.text}?`) : null;

const whatYouNeed: Line = (m) => {
  const base = baseOfTopic(m);
  return base && onlyTopic(m) ? fits(`What do you need to ${base}?`) : null;
};

const wishTheyKnew: Line = (m) => {
  const about = m.topic.shape === "clause" ? null : aboutThing(m);
  if (!about || !onlyTopic(m) || /\b(?:i|my|we|our)\b/i.test(about)) return null;
  return fits(`What do you wish you ${isFlowing(m) ? "had" : "'d"} known about ${about}?`.replace("you 'd", "you'd"), 16);
};

/* ---------------------------- With a gap to fill ----------------------- */

/** "grow potatoes in a bag" or "fix a leaky tap", when the topic is something people do on purpose. */
function baseOfTopic({ topic }: Material): string | null {
  const question = /^(?:doing|question)$/.test(topic.shape) || /^how to\b/i.test(topic.text) ? asQuestion(topic) : null;
  const base = /^(?:Can|Should|How do|How can) you (.+)\?$/.exec(question ?? "")?.[1];
  // "Should you rent or buy?" is a choice, and nobody needs anything to do both.
  return base && !/ or /.test(base) ? base : null;
}

const dependsOn: Line = ({ topic }) =>
  topic.shape === "clause" && /^whether\b/i.test(topic.text) ? fits(`${topic.text} depends on [what it depends on]`, MAX_GAP_WORDS) : null;

const firstTime: Line = (m) => (onlyTopic(m) && baseOfTopic(m) && m.topic.shape === "doing" ? fits(`The first time I tried ${m.topic.text}, [what went wrong]`, MAX_GAP_WORDS) : null);

const howLongIn: Line = (m) => (onlyTopic(m) && baseOfTopic(m) && m.topic.shape === "doing" ? fits(`I've been ${m.topic.text} for [how long]. [what happened]`, MAX_GAP_WORDS) : null);

const worthIt: Line = (m) => {
  const thing = m.topic.shape === "doing" && baseOfTopic(m) ? m.topic.text : m.name;
  if (!thing || !onlyTopic(m) || /^(?:my|our|your)\b/i.test(thing)) return null;
  return fits(`${m.topic.shape === "doing" ? "Is" : be(thing)} ${thing} worth [what it costs you]?`, MAX_GAP_WORDS);
};

/** You can hold off planting a seed. Nobody should hold off getting out of debt. */
const CAN_WAIT =
  /^(?:\p{L}+ )?(?:grow|plant|cut|build|buy|make|bake|cook|paint|fix|install|book|sign|hire|train|post|launch|start|sell|run|wash|drill|sew|dye|brew|travel|move|rent|repot|sand|tile|bleach|lift|film|pitch|switch)\b/iu;

const beforeYou: Line = (m) => {
  const base = baseOfTopic(m);
  return base && onlyTopic(m) && CAN_WAIT.test(base) ? fits(`Before you ${base}, [what to check first]`, MAX_GAP_WORDS) : null;
};

const notUntil: Line = (m) => {
  const base = baseOfTopic(m);
  return base && onlyTopic(m) && CAN_WAIT.test(base) ? fits(`Don't ${base} until you've [what to do first]`, MAX_GAP_WORDS) : null;
};

const howFarIn: Line = (m) => {
  const label = labelFor(m);
  if (!label || !onlyTopic(m) || m.topic.shape !== "doing") return null;
  const looks = isPluralName(label.split(/ (?:in|on|with|without|at|for|from) /)[0]!) ? "they look" : "it looks";
  return fits(`${label}. [how long] in, [what ${looks} like]`, MAX_GAP_WORDS);
};

const whatItTakes: Line = (m) => {
  const base = baseOfTopic(m);
  return base && onlyTopic(m) ? fits(`[how many] things you need to ${base}`, MAX_GAP_WORDS) : null;
};

const withoutIt: Line = (m) => {
  const base = baseOfTopic(m);
  return base && onlyTopic(m) ? fits(`You don't need [what people pay for] to ${base}`, MAX_GAP_WORDS) : null;
};

/** "Your seat webbing goes slack because [the real reason]." */
const becauseOf: Line = ({ topic }) => {
  const why = topic.clause ? /^why (.+)$/i.exec(topic.text)?.[1] : assumedIn(topic);
  return why ? fits(`${why} because [the real reason]`, MAX_GAP_WORDS) : null;
};

const ifYours: Line = ({ topic }) => {
  const why = /^why (your .+)$/i.exec(topic.text)?.[1];
  return why && topic.clause ? fits(`If ${why}, [what to check first]`, MAX_GAP_WORDS) : null;
};

const whatIfYouDid: Line = (m) => (m.topic.shape === "order" && !/^(?:don't|do not|never|be|let's)\b/i.test(m.topic.text) ? fits(`What happens when you ${m.topic.text}?`) : null);

/** "Stop stretching before you lift" to "If you still stretch before you lift, …". */
const ifYouStill: Line = ({ topic }) => {
  const habit = /^stop (.+)$/i.exec(topic.text)?.[1];
  const base = habit && toBase(habit);
  return base ? fits(`If you still ${base}, [what it costs you]`, MAX_GAP_WORDS) : null;
};

const everyoneThinks: Line = (m) => {
  const about = /^(?:thing|question)$/.test(m.topic.shape) ? aboutThing(m) : null;
  return about && onlyTopic(m) && !/\b(?:my|our)\b/i.test(about) ? fits(`Everyone has an opinion on ${about}. [yours, in a few words]`, MAX_GAP_WORDS) : null;
};

const numberFirst: Line = (m) => {
  const about = m.topic.shape === "thing" ? aboutThing(m) : null;
  return about && onlyTopic(m) ? fits(`${about}. [the number that surprised you]`, MAX_GAP_WORDS) : null;
};

const topicWithResult: Line = (m) => {
  const about = aboutThing(m);
  return about && onlyTopic(m) && !baseOfTopic(m) && m.topic.shape !== "clause" ? fits(`I changed my mind about ${about} when [what happened]`, MAX_GAP_WORDS) : null;
};

/** "What would you change about my morning routine?" */
const whatWouldYouChange: Line = (m) => {
  const about = m.topic.shape === "thing" && /^(?:my|our)\b/i.test(m.topic.text) ? aboutThing(m) : null;
  return about && onlyTopic(m) ? fits(`What would you change about ${about}?`) : null;
};

/** The question taken to somebody who'd know. An expert is the one who gets asked. */
const askedAround: Line = (m) => {
  const { topic, promise, story, findings } = m;
  const claim = promise && findings.length === 0 && !m.isProduct && !isAboutIt(m) ? promise : null;
  if (story) return null;
  if (isFlowing(m)) {
    if (topic.shape === "question") return fits(`I am asked this [how often]. ${asQuestion(topic)}`, MAX_GAP_WORDS);
    if (topic.shape === "clause" && !topic.firstPerson) return fits(`I am asked [how often] ${topic.text}`, MAX_GAP_WORDS);
    return claim ? fits(`I am told [how often] that ${claim}`, MAX_GAP_WORDS) : null;
  }
  const who = "I asked [who you asked]";
  if (topic.shape === "question") return fits(`${who} one question. ${asQuestion(topic)}`, MAX_GAP_WORDS);
  if (topic.shape === "clause" && !topic.firstPerson) return fits(`${who} ${asFirstPerson(topic.text)}`, MAX_GAP_WORDS);
  return claim ? fits(`${who} if ${asFirstPerson(claim)}`, MAX_GAP_WORDS) : null;
};

const whichOne: Line = (m) => {
  const figure = isList(m) ? figuresIn(m.topic.text)[0] : undefined;
  return figure ? fits(`Which of these ${figure.text} have you [made, tried or skipped]?`, MAX_GAP_WORDS) : null;
};

const oddOneOut: Line = (m) => {
  const figure = isList(m) ? figuresIn(m.topic.text)[0] : undefined;
  return figure && onlyTopic(m) ? fits(`One of these ${figure.text} is [the one nobody expects]`, MAX_GAP_WORDS) : null;
};

const theOneThatCost: Line = (m) => (isList(m) && onlyTopic(m) ? fits(`${m.topic.text}. Number [which one] cost me [how much]`, MAX_GAP_WORDS) : null);

const SHAPES: readonly string[] = [
  "Do you really need [the thing everyone swears by]?",
  "I tried [what you tried] for [how long]. [what happened].",
  "Everyone says [the common belief]. I [what you did instead].",
  "If you [who it's for], [what they stand to lose].",
  "This [thing] cost me [how much].",
  "[how many] things I check before [the big moment].",
  "Stop [the habit you'd change].",
  "So [somebody you know] [what they did next].",
  "What happens when you [what you tried]?",
];

/** Every line a brief could open with. */
export const LINES: readonly (readonly [LineSource, Line])[] = [
  ["claim", itSays],
  ["claim", notNeeded],
  ["claim", everyoneSays],
  ["claim", youWouldThink],
  ["claim", temptingToBelieve],
  ["claim", youMightThink],
  ["claim", itSaysTested],
  ["claim", manyBelieve],
  ["claim", supposedly],
  ["claim", tradeAsPromised],
  ["claim", trackRecord],
  ["claim", isItTrueTested],
  ["claim", isItTrue],
  ["claim", isItTrueAtACost],
  ["claim", whoSays],
  ["claim", soundsTempting],
  ["found", countedResult],
  ["found", inFragments],
  ["found", countedFromTrade],
  ["did", midStory],
  ["did", whatHappensWhen],
  ["did", wouldYou],
  ["stakes", plainRisk],
  ["stakes", riskForThem],
  ["takeaway", firstStep],
  ["takeaway", topicAsOrder],
  ["topic", whatTheyAsk],
  ["topic", topicAsList],
  ["topic", topicInPieces],
  ["topic", wouldYouTry],
  ["topic", whatYouNeed],
  ["topic", wishTheyKnew],
  ["topic", whatWouldYouChange],
  ["gap", askedAround],
  ["gap", whichOne],
  ["gap", theOneThatCost],
  ["gap", oddOneOut],
  ["gap", dependsOn],
  ["gap", firstTime],
  ["gap", howLongIn],
  ["gap", worthIt],
  ["gap", beforeYou],
  ["gap", howFarIn],
  ["gap", notUntil],
  ["gap", whatItTakes],
  ["gap", withoutIt],
  ["gap", becauseOf],
  ["gap", ifYours],
  ["takeaway", whatIfYouDid],
  ["gap", ifYouStill],
  ["gap", everyoneThinks],
  ["gap", numberFirst],
  ["gap", topicWithResult],
];

/** For a brief too thin to fill a report, and for one with nothing in it at all. */
export function openShapes({ say }: Material): string[] {
  return SHAPES.map(say);
}

/** The line as this creator would say it. */
export function sayLine(line: Line, material: Material): string | null {
  const text = line(material);
  return text && (line === notNeeded ? material.stress(text) : material.say(text));
}

/** Puts the creator's opener in front, or "so" for someone who starts everything mid-thought. Null when it won't sit. */
export function withOpener(text: string, { speaker, inside, topic }: Material): string | null {
  const { opener } = speaker;
  const first = sentences(text)[0]?.text ?? "";
  const canFollow = opener?.follows === "nothing" ? countWords(first) > 4 : /^(?:statement|question|clause)$/.test(readPhrase(first).shape);
  if (/^\[/.test(text) || !canFollow || alreadyOpens(text, opener)) return null;
  const lowered = inside(text) + (/[.?!]+$/.exec(text)?.[0] ?? "");
  if (!opener) return speaker.style === "run-on" ? `So ${lowered}` : null;
  const joined = openWith(opener, opener.follows === "clause" ? lowered : text, asTopic(topic));
  return joined && countWords(joined) <= MAX_WORDS + 1 ? joined : null;
}
