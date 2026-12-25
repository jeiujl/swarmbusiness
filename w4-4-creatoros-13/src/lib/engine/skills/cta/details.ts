import { baseOf, isVerb } from "../../brief/verbs";
import { EMPTY_VERBS, HANDED, STATE_VERBS, TIMES } from "../../lexicons/cta";
import { COMMAND_VERBS } from "../../lexicons/words";
import { countWords, normalize, unstop } from "../../text";
import type { VoiceProfile } from "../../types";
import { clausesOf, readAnnouncement } from "../retention/clauses";
import { bare, figuresOf, keysOf } from "../retention/script";
import { fromDoing, isAct, leansOnContext, oneOf, shortAct, toYou } from "./wording";

/**
 * Things in the content an ask can grow out of, each in the words that were
 * used. `anchor` is the piece the viewer will recognise.
 */
export type Detail =
  /** Somebody handed them a number of something: "30 posts in ten seconds". */
  | { kind: "handed"; anchor: string; giver: string; thing: string; count: string }
  /** A promise somebody made: "an app" "says it will run your meetings for you". */
  | { kind: "claim"; anchor: string; teller: string; says: string }
  /** Something of the viewer's going wrong: "your tomatoes" "are splitting". */
  | { kind: "problem"; anchor: string; thing: string; state: string }
  /** Something that happens around them: "the doorbell goes". */
  | { kind: "event"; anchor: string; happens: string }
  /** What the creator said not to do: "boil gnocchi". A habit happens again, "buy anything yet" doesn't. */
  | { kind: "mistake"; anchor: string; act: string; isHabit: boolean; toldBy: string | null }
  /** When it comes up: "forget for four days". `isRegret` when it's the thing they'd want back: "spend eleven months building something". */
  | { kind: "trigger"; anchor: string; act: string; isRegret: boolean }
  /** What they'd have: "about forty minutes before somebody melts down". `isPassing` when it comes and goes, unlike three kids. */
  | { kind: "having"; anchor: string; thing: string; isTight: boolean; isPassing: boolean }
  /** "11 of them were the same tip in a different hat." */
  | { kind: "share-of"; anchor: string; count: string; what: string }
  /** Something they got that others would want: "a curry for 4 pounds that feeds 5". */
  | { kind: "result"; anchor: string; thing: string }
  | { kind: "time"; anchor: string; time: string }
  /** What the creator said to do: "turn the clock to the wall". */
  | { kind: "advice"; anchor: string; act: string }
  /** Who it's for, as said: "you run a small business". */
  | { kind: "identity"; anchor: string; are: string }
  | { kind: "topic"; anchor: string; topic: string; one: string | null };

const NUMBER = "(?:\\d[\\d,.]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a hundred|half|most)";

const find = (pattern: RegExp, text: string) => Array.from(text.matchAll(pattern));
const lower = (text: string) => (/^(?:I\b|\p{Lu}\p{Lu})/u.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

function handed(line: string, next: string, giver: string | null): Detail[] {
  const pattern = new RegExp(`\\b(?:${HANDED}) (?:me |us |you )?((${NUMBER}) (?:\\S+ ){0,2}?\\p{L}+s\\b)((?: in| for| with| from) [^,.;!?]{3,30})?`, "giu");
  return find(pattern, line).flatMap(([, thing = "", count = "", rest = ""]) => {
    if (/^(?:\S+ )?(?:minutes?|hours?|days?|weeks?|months?|years?|seconds?|times)\b/i.test(thing) || leansOnContext(thing)) return [];
    const followOn = !rest && /^(?:In|For|With) [^,.;!?]{3,24}[.!]?$/.test(next) ? ` ${lower(unstop(next))}` : "";
    const whole = toYou(`${thing}${rest || followOn}`);
    return countWords(whole) <= 9 ? [{ kind: "handed", anchor: thing, giver: giver ?? "somebody", thing: whole, count }] : [];
  });
}

const SAYS = /\b((?:an?|this|the|some|my|your|one) (?:(?!for\b|when\b|that\b|and\b|is\b|if\b|what\b)\S+ ){0,4}?\S+) (?:says?|said|claims?|claimed|promises?|promised|swears?|swore) (?:that )?((?:it|he|she|they|you)\b(?:'ll|'s|'re|'d)?[^,.;!?]{6,60})/i;
/** "You don't need a new programme every week" is the answer to somebody who says you do. */
const NOT_A_NEED = /\byou (?:don't|do not|never) need ((?:a|an|any|all|another|more|two|three|expensive|fancy|special)\b[^,.;!?]{4,50})/i;
const BELIEF = /\b(?:belief|idea|myth|rumou?r) that ([^,.;!?]{8,60})|^(?:everyone|everybody|people|they|most people) (?:says?|thinks?|believes?|tells? you)(?: that)? ([^,.;!?]{8,60})/i;

function claims(line: string): Detail[] {
  const said = SAYS.exec(line);
  if (said) {
    const teller = toYou(lower(said[1]!)).replace(/^(?:this|the|one) /i, "a ").replace(/^a (?=[aeiou])/i, "an ");
    const says = shortAct(said[2]!, 12);
    if (says && countWords(says) >= 4 && countWords(teller) <= 6) return [{ kind: "claim", anchor: unstop(said[2]!), teller, says: `says ${says}` }];
  }
  const believed = BELIEF.exec(line);
  const belief = believed && shortAct(believed[1] ?? believed[2]!, 12);
  if (belief && countWords(belief) >= 4 && !leansOnContext(belief)) return [{ kind: "claim", anchor: belief, teller: "somebody", says: `tells you ${lower(belief)}` }];
  const need = shortAct(NOT_A_NEED.exec(line)?.[1] ?? "", 9);
  return need && !leansOnContext(need) ? [{ kind: "claim", anchor: need, teller: "somebody", says: `tells you that you need ${need}` }] : [];
}

const THEIRS = /\b(?:your|their|my|our) ((?:(?!is\b|are\b)\S+ ){0,2}?\S+) (is|are|keeps?) (not )?([^,.;!?]+)/gi;
const WRONG = /^(?:splitting|dying|flat|dry|asleep|broken|leaking|stuck|burnt|burning|crying|barking|cracking|peeling|yellow|brown|soggy|drooping|failing|slow|late|sore|tight|itchy|greasy|frizzy|empty|falling|going|getting|breaking|dull|noisy|cold|wrong|messy|bored|rising|sinking|bleeding|rough)\b/i;

function problems(line: string): Detail[] {
  return find(THEIRS, line).flatMap(([, noun = "", verb = "", not, raw = ""]): Detail[] => {
    const state = shortAct(raw, 6);
    // "Your basil is not dying because you're bad at plants" still means it's dying.
    if (!state || !WRONG.test(state) || (not && !/ because /.test(raw)) || leansOnContext(noun)) return [];
    return [{ kind: "problem", anchor: not ? noun : `${noun} ${verb} ${state}`, thing: `your ${noun.toLowerCase()}`, state: `${verb.toLowerCase()} ${state}` }];
  });
}

/** "Bedtime in our house used to take two hours." */
const TAKES = new RegExp(`^(?:so |and |but )?((?!i\\b|it\\b|we\\b|you\\b|they\\b|this\\b|that\\b)(?:\\S+ ){1,5}?)(?:used to take|takes?|took) ((?:about |around |over )?${NUMBER} (?:hours|minutes|days|weeks|months))`, "i");
/** "If it needs two pans, I'm not making it." */
const NEEDS = new RegExp(`\\bif it needs? ((?:${NUMBER}|a|an|more than) [^,.;!?]{3,40})`, "i");
const WHEN_IT = /\b(?:when|whenever|every time|once) ((?:the|your|my|somebody|someone|a|an) (?:\S+ ){0,2}?([^\s,.;!?]+))(?=[,.;!?]| (?:and|you|i)\b|$)/gi;

function events(line: string): Detail[] {
  const needs = NEEDS.exec(line)?.[1];
  if (needs) return [{ kind: "event", anchor: needs, happens: `something needs ${needs}` }];
  const [, slow = "", time = ""] = TAKES.exec(line) ?? [];
  if (slow && !leansOnContext(slow)) return [{ kind: "event", anchor: time, happens: `${toYou(lower(slow.trim()))} takes ${time}` }];
  return find(WHEN_IT, line).flatMap(([, raw = "", last = ""]): Detail[] => {
    const happens = shortAct(raw, 7);
    const isNow = isVerb(last, "s") || /'s \S+$|\b(?:is|are) \S+$/i.test(raw);
    return happens && isNow && !leansOnContext(happens) ? [{ kind: "event", anchor: raw, happens: lower(happens) }] : [];
  });
}

const NOT_NEEDED = /\byou (?:don't|do not|never) (?:need|have) to ([^,.;!?]+)/gi;
const STOP_DOING = /\b(?:stop|quit|avoid) (\p{L}+ing\b[^,.;!?]*)/giu;
const NEVER_DO = /(?:^|(\S+) )(?:don't|do not|never) (\p{L}+\b[^,.;!?]*)/giu;
/** "You don't know" and "it just doesn't" are statements, not orders. */
const SOMEBODY = /^(?:i|you|we|they|he|she|it|that|who|people|which|if|\S+s)$/i;
/** "I know what the packet says. The packet is wrong." */
const WRONGLY_SAID = /\b(?:what the|the) (packet|label|box|recipe|manual|instructions|internet|advert|website|app|coach|book) (?:says?|is wrong|are wrong|tells?)\b/i;

function mistakes(line: string, toldBy: string | null): Detail[] {
  const as = (raw: string, { isMyth = false, isDoing = false } = {}): Detail[] => {
    const short = shortAct(raw);
    const act = short && (isDoing ? fromDoing(short) : short);
    const isHabit = !/\b(?:yet|anything|now)\b/i.test(raw.split(/ (?:just|so|because) /)[0]!);
    return act && isUsable(act) ? [{ kind: "mistake", anchor: anchorOf(raw, act), act, isHabit, toldBy: isMyth ? (toldBy ?? "somebody") : null }] : [];
  };
  return [
    ...find(NOT_NEEDED, line).flatMap(([, raw]) => as(raw!, { isMyth: true })),
    ...find(STOP_DOING, line).flatMap(([, raw]) => as(raw!, { isDoing: true })),
    ...find(NEVER_DO, line).flatMap(([, before = "", raw]) => (SOMEBODY.test(before) ? [] : as(raw!))),
  ];
}

const anchorOf = (raw: string, act: string) => raw.trim().split(/\s+/).slice(0, countWords(act)).join(" ").replace(/[.,;:!?]+$/, "");

/** A verb we know, with enough behind it to picture, that makes sense on its own. */
function isUsable(act: string): boolean {
  const [verb = ""] = act.toLowerCase().split(" ");
  const isVague = EMPTY_VERBS.has(verb) && (countWords(act) < 3 || / and /.test(act));
  // "The next time you cook" is enough. "The next time you go" isn't.
  const isBare = countWords(act) < 2 && (verb.length < 4 || EMPTY_VERBS.has(verb));
  return isAct(act) && !leansOnContext(act) && !isVague && !isBare;
}

const WHEN_YOU = /\b(?:if|when|whenever|every time|next time|before|after|once|like|until|the moment) (?:you|i|we) (?!(?:already|also|never|don't|can|could|would|will)\b)([^,.;!?]+)/gi;
const NORMAL_TO = /\b(?:ordinary|normal|common|easy|tempting|natural) to (\p{L}+\b[^,.;!?]+)/giu;
const POSSIBLE_TO = /\b(?:possible|trying|tempted) to (\p{L}+\b[^,.;!?]+)/giu;
/** "I let AI write my captions for a week" is something they could do too. */
const I_LET = /\bI (let|asked|paid|told) ((?!you\b|them\b|it\b|him\b|her\b|myself\b)[^,.;!?]+)/g;
/** "I spent eleven months building it": a warning, if they haven't started yet. */
const I_SPENT = new RegExp(`\\b(?:I|we) (?:spent|wasted) (${NUMBER} (?:hours|days|weeks|months|years)) (\\p{L}+ing) ([^,.;!?]+)`, "giu");
const AND_YOU = /\b(?:and|then) you ((?!(?:'re|are|have|now|can|will|could|would|might|should|do|don't|get|know|want|need|see)\b)[^,.;!?]+)/gi;

function triggers(line: string): Detail[] {
  const as = (raw: string, lead = ""): Detail[] => {
    const act = shortAct(raw);
    if (!act || !isUsable(act) || STATE_VERBS.has(act.split(" ")[0]!.toLowerCase())) return [];
    return [{ kind: "trigger", anchor: anchorOf(raw, act), act: lead + act, isRegret: false }];
  };
  return [
    ...[...find(WHEN_YOU, line), ...find(AND_YOU, line), ...find(NORMAL_TO, line)].flatMap(([, raw]) => as(raw!)),
    ...find(POSSIBLE_TO, line).flatMap(([, raw]) => as(raw!, "try to ")),
    ...find(I_SPENT, line).flatMap(([, time = "", doing = "", what = ""]) => {
      const thing = /^(?:it|this|that|them|one)\b/i.test(what) ? "something" : shortAct(what, 5);
      return thing ? [{ kind: "trigger" as const, anchor: `${time} ${doing}`, act: `spend ${time} ${doing} ${thing}`, isRegret: true }] : [];
    }),
    ...find(I_LET, line).flatMap(([, verb, rest]) => {
      const act = shortAct(rest!.replace(/ for (?:a|an|one|two|three|\d+) (?:day|week|month|year)s?$/i, ""));
      const did = act && `${baseOf(verb!)} ${act}`;
      return did && !leansOnContext(did) && countWords(did) >= 4 ? [{ kind: "trigger" as const, anchor: `${verb} ${anchorOf(rest!, act)}`, act: did, isRegret: false }] : [];
    }),
  ];
}

const HAS = /\b(?:I've got|I have|I had|I've only got|we've got|we have|you've got|you've only got|you (?:now |then |still |only )?have|I only have) ((?:a|an|no|only|about|around)? ?[^,.;!?]+)/gi;
/** "There are like twenty plants in that one pot." */
const THERE_ARE = new RegExp(`\\bthere(?: are|'re) (?:like |about |around |only )?(${NUMBER} [^,.;!?]{4,50})`, "gi");
const COSTS = new RegExp(`\\bcosts (?:me |us |about |around |only |just )?(${NUMBER} (?:pounds|dollars|euros|quid)|[\u00A3$\u20AC]\\d[\\d,.]*)`, "gi");

const COMES_AND_GOES = /\b(?:deadline|meeting|guests?|visitors?|headache|cold|viewing|interview|exam|date|launch|hangover|migraine|cramp|bad night|day off|weekend)\b/i;

function havings(line: string): Detail[] {
  const priced = find(COSTS, line).map(([, price]): Detail => ({ kind: "having", anchor: price!, thing: lower(price!), isTight: true, isPassing: true }));
  const crowded = find(THERE_ARE, line).flatMap(([, raw]): Detail[] => {
    const thing = shortAct(raw!.replace(/ (?:fighting|trying|waiting|who|that)\b.*$/i, "").replace(/\b(?:that|this) one\b/i, "one"), 8);
    return thing && / (?:in|on) /.test(thing) && !leansOnContext(thing) ? [{ kind: "having", anchor: anchorOf(raw!, thing), thing, isTight: false, isPassing: false }] : [];
  });
  const had = find(HAS, line).flatMap(([, raw]): Detail[] => {
    const isTold = /^(?:to|never|always|been|not|yet|had|seen|done|clients who)\b/i.test(raw!.trim());
    const thing = shortAct(raw!, 13);
    if (isTold || !thing || leansOnContext(thing) || countWords(thing) < 2 || isAct(thing)) return [];
    const isWorthNaming = figuresOf(thing).length > 0 || countWords(thing) >= 4;
    if (!isWorthNaming) return [];
    // "Three kids and about forty minutes" is really about the forty minutes.
    const short = thing.split(/ and (?=(?:about |around |only )?\S+ (?:minutes?|hours?|days?|pounds|dollars|quid)\b)/i).at(-1)!;
    const isTight = /^(?:about |around |only )?\S+ (?:minutes?|hours?|days?|pounds|dollars|quid)\b/i.test(short);
    return [{ kind: "having", anchor: anchorOf(raw!, thing), thing: isTight ? short : thing, isTight, isPassing: isTight || COMES_AND_GOES.test(thing) }];
  });
  return [...priced, ...crowded, ...had];
}

const PART = new RegExp(`\\b(${NUMBER}) (?:of (?:them|those|these) )?(?:were|are|was) ((?:the same|all|just|only|basically)? ?[^,.;!?]{6,50})`, "i");

function shares(line: string): Detail[] {
  const match = PART.exec(line);
  if (!match || !/ of (?:them|those|these) /.test(match[0])) return [];
  const what = unstop(match[2]!).trim();
  return countWords(what) >= 3 && countWords(what) <= 10 && !leansOnContext(what)
    ? [{ kind: "share-of", anchor: what, count: lower(match[1]!), what }]
    : [];
}

function times(line: string): Detail[] {
  const match = TIMES.exec(line);
  if (!match) return [];
  const [, at, hour, day, other] = match;
  if (hour) {
    // Nobody needs saving at ten in the morning. Three in the morning is another matter.
    if (/^(?:six|seven|eight|nine|ten|eleven|twelve|[6-9]|1[0-2])\b.*in the (?:morning|afternoon)$/i.test(hour)) return [];
    const isClock = /o'clock|in the|at night|am$|pm$|:/.test(hour);
    return isClock ? [{ kind: "time", anchor: hour, time: `${at} ${hour}`.replace(/^by /, "at ") }] : [];
  }
  if (day) return [{ kind: "time", anchor: day, time: `on ${day}` }];
  if (!other) return [];
  const lead = /^the school run$/i.test(other) ? "on " : /^tonight$/i.test(other) ? "" : "at ";
  return [{ kind: "time", anchor: other, time: lead + other.toLowerCase() }];
}

function advice(line: string): Detail[] {
  return clausesOf(line).flatMap(({ text, joint }): Detail[] => {
    if (/because|if|when/.test(joint)) return [];
    const said = text.replace(/^(?:go and|so|and|then|but|just|please|now|also|instead|the trick is you|what you do is you?|you (?:should|need to|have to|want to|can|could)) /i, "").trim();
    const [verb = ""] = keysOf(said);
    if (!COMMAND_VERBS.has(verb) || /^(?:don't|do|let|let's|save|send|share|follow|tell|comment|tap|message|dm|listen|look|stop|remember|trust|imagine|wait|see|say)$/.test(verb)) return [];
    const act = shortAct(lower(said));
    return act && isUsable(act) && countWords(act) >= 3 ? [{ kind: "advice", anchor: anchorOf(said, act), act }] : [];
  });
}

const IF_YOU_ARE = /\bif (you(?:'re| are|'ve been| have been) (?!(?:not|new here|still|like|wondering|thinking)\b)[^,.;!?]+|you (?:run|own|teach|sell|live|rent|work|manage|freelance)\b[^,.;!?]+)/gi;

function identities(line: string): Detail[] {
  return find(IF_YOU_ARE, line).flatMap(([, raw = ""]): Detail[] => {
    const lead = /^you(?:'re| are|'ve been| have been) /i.exec(raw)?.[0].toLowerCase() ?? "you ";
    // Without commas, "if you're a beginner" runs straight into the advice.
    const [first = ""] = raw.slice(lead.length).split(/ (?:do not|don't|start|just|you|this|here's|there's|stop|try|get|go) /i);
    const said = shortAct(first.replace(/ (?:and|but|or)$/i, ""), 9);
    if (!said || leansOnContext(said) || (lead !== "you " && /^(?:in|on|at|going|gonna|using|able)\b/i.test(said))) return [];
    return [{ kind: "identity", anchor: said, are: `${lead}${said}` }];
  });
}

/** Results from the voice profile, when this is the script they came from. "No stock cube since March" isn't something to want. */
function results(content: string, { facts }: VoiceProfile): Detail[] {
  const said = bare(content);
  return facts
    .filter(({ kind, quote, text }) => kind === "result" && !/^no /i.test(text) && said.includes(bare(quote)))
    .map(({ text }) => lower(text.replace(/ from (?:one|a|an) .+$/i, "")))
    .map((thing) => ({ kind: "result", anchor: thing, thing }));
}

/** What the script says it's about, or keeps coming back to. */
function findTopic(lines: readonly string[]): string | null {
  for (const line of lines.slice(0, 3)) {
    const announced = readAnnouncement(line)?.topic;
    if (announced && countWords(announced) <= 6) return announced;
  }
  const [, thing] = /\b(?:this|these) ((?:new )?(?:\p{L}+ )?(?:app|tool|planner|curry|recipe|cream|serum|blush|book|course|trick|exercise|stretch|plant|house|prompt|camera|lens|yarn|pattern)s?)\b/iu.exec(lines.slice(0, 5).join(" ")) ?? [];
  return thing ? `this ${thing}` : null;
}

export interface Content {
  /** Lines before any goodbye, with straight quotes. */
  lines: string[];
  details: Detail[];
}

export function findDetails(body: readonly string[], voice: VoiceProfile): Content {
  const lines = body.map(normalize);
  const topic = findTopic(lines);
  const one = topic && oneOf(topic);
  const said = WRONGLY_SAID.exec(lines.join(" "))?.[1]?.toLowerCase();
  const toldBy = said ? (said === "instructions" || said === "internet" ? `the ${said}` : `a ${said}`) : null;
  const found = lines.flatMap((line, at) => {
    const next = lines[at + 1] ?? "";
    return [
      ...handed(line, next, one),
      ...claims(line),
      ...problems(line),
      ...events(line),
      ...mistakes(line, toldBy),
      ...triggers(line),
      ...havings(line),
      ...shares(line),
      ...times(line),
      ...advice(line),
      ...identities(line),
    ];
  });
  const callout = voice.niche.audienceEvidence;
  const known = callout && lines.length > 0 && !found.some((detail) => detail.kind === "identity") ? identities(normalize(callout)) : [];
  const about: Detail[] = topic ? [{ kind: "topic", anchor: topic, topic, one }] : [];
  const seen = new Set<string>();
  const details = [...found, ...results(lines.join(" "), voice), ...about, ...known].filter((detail) => {
    const key = `${detail.kind}:${detail.anchor.toLowerCase()}`;
    return !seen.has(key) && seen.add(key);
  });
  return { lines, details };
}
