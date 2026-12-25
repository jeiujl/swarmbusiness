import { anyOne, asFirstPerson, asInstruction, asQuestion, bareName, figuresIn, isPluralName, nameIt, purposeOf, spellNumber, thisOne, trimTail } from "../../brief";
import { labelFor, sharesGist, type Material } from "../../brief/material";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { baseOf, isVerb, verbForm } from "../../brief/verbs";
import { capitalize, countWords, fold, pick, stop } from "../../text";
import type { BeatRole } from "../../types";
import type { Opening } from "./opening";
import type { Setting } from "./setting";

/**
 * What gets said in each beat. Every function offers the same thought at a few
 * lengths, longest first, and the fitter picks whichever the clock allows.
 */
export type About = "hook" | "claim" | "did" | "found" | "stakes" | "verdict" | "advice" | "ask";

export interface Part {
  role: BeatRole;
  about: About;
  options: string[];
  /** 1 goes in first and comes out last. */
  rank: number;
}

export interface Scene {
  m: Material;
  opening: Opening;
  /** 0, 1 or 2: which way of saying it. */
  take: number;
  setting: Setting;
  /** Landing phrases such as "That's dinner" fit this brief. */
  ownSubject: boolean;
}

type Maybe = string | null | undefined | false;

const compact = (options: readonly Maybe[]): string[] => options.filter((line): line is string => !!line);
const isFormal = ({ speaker }: Material) => speaker.formal || speaker.style === "flowing";
const isRunOn = ({ speaker }: Material) => speaker.style === "run-on";
/** "you need an oven" and "AI can write like you" are sentences. "One click" isn't. */
const isWholeThought = ({ core, claim }: Material) => !!core && (/^(?:you|i|we|it)\b/i.test(core) || core === claim.text);

/** One "if you…" is a callout. Two are a questionnaire. */
const saysIfYou = ({ options }: Opening) => options.some((line) => /\bif you\b/i.test(line));

/** Whose turn it is among the ways of saying something. */
function byTake<T>(options: readonly T[], take: number): T {
  return pick(options, take);
}

/* ---------------------------- The claim -------------------------------- */

/** The claim with the thing named in it: "cold showers boost your immune system", not "they boost…". */
const namedPromise = ({ promise, name, inside }: Material) => (promise && name && /^(?:it|they)\b/i.test(promise) ? inside(nameIt(promise, thisOne(name))) : promise);

/** One particular thing: "it only needs a new cover" is about one chair, and nobody has an opinion on one chair. */
const isAboutOne = ({ promise, name }: Material) => /^(?:it|this|that)\b/i.test(promise ?? "") || (/^they\b/i.test(promise ?? "") && !(name && isPluralName(name)));

export function claimLines({ m, opening, take }: Scene): string[] {
  const { trade, core, speaker } = m;
  const promise = opening.named ? m.promise : namedPromise(m);
  if (!promise) return [];
  if (opening.told.claim) {
    // "This one promises a month of posts" still leaves two things open: what it is, and the catch.
    const introduces = m.isProduct && !opening.named && trade;
    return introduces ? [`It's ${anyOne(m.name!)}. ${trade.from}, it says`, `It's ${anyOne(m.name!)}`] : [];
  }
  if (m.isProduct) {
    const it = opening.named ? "it" : thisOne(m.name!);
    const says = `${it} says ${promise}`;
    const echo = core && speaker.echoes && !isWholeThought(m) ? `. ${core}` : "";
    const purpose = take === 0 ? null : purposeOf(m.topic);
    const ways: Maybe[][] = [
      [echo && says + echo, says],
      trade ? [opening.named ? `The promise is ${trade.to} from ${trade.from}` : `${it} promises ${trade.to} from ${trade.from}`] : [says],
      trade && speaker.echoes ? [`${it} promises ${trade.to}. ${trade.from}`, says] : [says],
    ];
    const [longest, ...shorter] = compact(byTake(ways, take));
    return compact([purpose && `It's supposed to ${purpose}. ${longest}`, longest, ...shorter]);
  }
  if (isAboutOne(m)) {
    const ways = isFormal(m) ? [`You might think that ${promise}`, `On paper, ${promise}`, `It is easy to think that ${promise}`] : [`You'd think ${promise}`, `On paper, ${promise}`, `They'll tell you ${promise}`];
    return [byTake(ways, take)];
  }
  if (isFormal(m)) {
    const callout = saysIfYou(opening) ? null : speaker.callout;
    const ways: Maybe[][] = [
      [callout && `It is tempting to believe that ${promise}, particularly ${callout}`, `It is tempting to believe that ${promise}`],
      [`Many people believe that ${promise}, and it is easy to see why`, `Many people believe that ${promise}`],
      [`You may well have been told that ${promise}`],
    ];
    return compact(byTake(ways, take));
  }
  return [byTake([`Everyone says ${promise}`, `You've been told ${promise}`, `People will always say ${promise}`], take)];
}

/** The finding goes against the claim, by their own account. */
function isContradicted({ needed, story, findings, takeaway }: Material): boolean {
  return findings.length > 0 && ((needed !== null && story !== null) || LET_DOWN.test(`${findings.join(" ")} ${takeaway.text}`));
}

/** 'So much for "it only needs a new cover."' The claim held back until the finding has already sunk it. */
export function callbackLines({ m, opening, take }: Scene): string[] {
  const holdsBack = take === 1 && !opening.told.claim && !isFormal(m) && !m.speaker.eitherOr;
  return holdsBack && m.promise && countWords(m.promise) <= 12 && isContradicted(m) ? [`So much for "${m.promise}"`] : [];
}

/* ---------------------------- What they did ---------------------------- */

/** "I ran it for a bakery. A made-up one." The odd detail gets a line of its own. */
function pullOut(story: string): string | null {
  const match = /^(.+) an? (made-up|pretend|fake|tiny|huge|broken|cheap|second-hand|secondhand|old|brand-new|rented|borrowed) ([\p{L}-]+)$/iu.exec(story.replace(/\.$/, ""));
  if (!match) return null;
  const article = /^[aeiou]/i.test(match[2]!) ? "An" : "A";
  return `${match[1]} ${anyOne(`the ${match[3]}`)}. ${article} ${match[2]} one`;
}

/** "I've tested 41 AI tools this year", from the profile's own count. */
export function trackRecord({ voice, name, isProduct }: Material): string | null {
  if (!isProduct || !name) return null;
  const count = voice.facts.find((fact) => fact.kind === "count");
  const match = /^(\S+) (.+?) (tested|tried|reviewed|used|built) (.+)$/.exec(count?.text ?? "");
  return match && `I've ${match[3]} ${match[1]} ${match[2]} ${match[4]}`;
}

/** "A whole chicken in the air fryer upside down. Half an hour, then flip it." The way a recipe gets shouted across a kitchen. */
function inShouts(order: string): string | null {
  const bare = /^(?:put|get|take|use|grab|throw|chuck|add|place|mix) ((?:a|an|the|your|some|\d+|two|three|four) .+)$/i.exec(order)?.[1];
  const [, what = "", howLong = ""] = /^(.+?) for ((?:half an?|an?|\S+) (?:\S+ )?(?:hours?|minutes?|days?|weeks?).*)$/i.exec(bare ?? "") ?? [];
  return what && countWords(what) <= 9 ? `${what}. ${howLong}` : null;
}

/** Nobody has said what they did, so the shape of the sentence is theirs and the facts are left open. */
function openStory(m: Material, take: number): string[] {
  const { method } = m.speaker;
  if (method?.follows === "nothing") {
    return [`${method.text}. ${byTake(["[what to do, step by step]", "[what you need]. [what to do with it]", "[the first step]. Then [the next one]"], take)}`];
  }
  if (method?.follows === "i-clause") {
    const ways = ["I [what you do first], and then I [what you do next]", "I [the step you never skip]", "I [what you do], and I don't [what you stopped doing]"];
    return [`${method.text} ${byTake(ways, take)}`];
  }
  if (isFormal(m)) return [];
  if (m.isProduct) return [byTake(["So I tried it on [something real]", "I gave it [what you gave it]", "So I [what you did with it]"], take)];
  return [byTake(["So I [what you did]", "I [what you did], and then I [what you did next]", "This is [what it looked like before]"], take)];
}

export function storyLines({ m, opening, take }: Scene): string[] {
  const { method } = m.speaker;
  const order = asInstruction(m.did);
  if (!m.story) return openStory(m, take);
  if (method?.follows === "nothing" && order) {
    if (take === 2 && m.advice) return [m.story];
    const told = (take === 1 && inShouts(order)) || order;
    return [`${method.text}. ${told}`, told];
  }
  if (method?.follows === "i-clause" && order) return [`${method.text} I ${asFirstPerson(order)}`];

  // "This one promises a month of posts" has already pointed at it.
  const isClear = opening.named || !m.name || (opening.told.claim && m.isProduct);
  const story = isClear ? m.story : nameIt(m.story, thisOne(m.name!));
  if (isFormal(m)) return [story];
  const known = trackRecord(m);
  const recorded = known && !sharesGist(known, opening.gist) ? `${known}. ${nameIt(m.story, "this one")}` : null;
  const ways: Maybe[][] = [
    [recorded, `So ${m.inside(story)}`, story],
    [pullOut(story), story],
    [recorded, story],
  ];
  return compact(byTake(ways, take));
}

/* ---------------------------- What happened ---------------------------- */

/** "Eleven." after the line with eleven in it, for people who say the key word again. */
function numberEcho(m: Material): string | null {
  const last = m.findings.at(-1) ?? "";
  const figure = figuresIn(last)[0];
  if (!m.speaker.echoes || isRunOn(m) || !figure || countWords(last) < 6 || /^one$/i.test(figure.number)) return null;
  return fold(last).endsWith(fold(figure.text)) ? null : spellNumber(figure.number);
}

/** "11 of them" on its own needs its "them": "11 of the 30". */
function countedOf(findings: readonly string[]): string | null {
  const total = figuresIn(findings[0] ?? "")[0]?.number;
  const last = findings.at(-1) ?? "";
  return total && findings.length > 1 && /^\S+ of them\b/.test(last) ? last.replace(/ of them\b/, ` of the ${total}`) : null;
}

/** The brief stops before the result. The line still has to be theirs, so only the fact itself is left open. */
function openResult(m: Material, opening: Opening, take: number): string[] {
  const question = asQuestion(m.topic);
  const asked = question && !/\?/.test(opening.options[0]!) ? question : null;
  const years = m.isTheirs ? m.voice.facts.find((fact) => /^\S+ years? of /.test(fact.text)) : undefined;
  const [number = "", ...rest] = (years?.text ?? "").split(" ");
  if (isFormal(m)) {
    const seen = number ? `In ${spellNumber(number)} ${rest.join(" ")}, [what you have seen]` : "[your answer]";
    return compact([asked && `${asked} ${seen}`, seen]);
  }
  const ways = isRunOn(m)
    ? ["And [what happened]", "And [how long it took], and [what you got]", "And [what surprised you]"]
    : m.story || m.isProduct
      ? ["[what happened]", "[what it got right]. [what it got wrong]", "[what surprised you]"]
      : ["[what happened]", "[how long it took]. [what you got]", "Now it's [what it looks like now]"];
  return compact([asked && `${asked} [your answer]`, byTake(ways, take)]);
}

/** "30 posts. And 11 of them were the same tip…" or "Fifty minutes. Crispy skin all over." */
function figureFirst({ findings, inside }: Material): string | null {
  const [first = "", second = "", ...more] = findings;
  if (!second || more.length > 0) return null;
  const opening = /^It \p{L}+ /u.test(first) ? figuresIn(first)[0] : undefined;
  if (opening) return `${opening.text}. And ${inside(second)}`;
  const closing = /^It (?:was|took|got) /.test(second) && !figuresIn(first)[0] ? figuresIn(second)[0] : undefined;
  return closing ? `${closing.text}. ${first}` : null;
}

export function foundLines({ m, opening, take }: Scene): string[] {
  const { findings, found } = m;
  if (findings.length === 0) return openResult(m, opening, take);
  const separate = findings.join(" ");
  const whole = found.sentences.map((line) => stop(capitalize(line))).join(" ");
  const echo = numberEcho(m);
  const short = countedOf(findings) ?? findings.at(-1)!;
  if (isFormal(m)) return compact([found.clause && !found.firstPerson && `What I found is that ${m.inside(whole)}`, whole, short]);
  if (isRunOn(m)) return compact([`And ${m.inside(whole)}`, whole, short]);

  const ways: Maybe[][] = [
    [echo && `${separate} ${echo}`, separate],
    [echo && `${whole} ${echo}`, whole],
    [figureFirst(m), separate],
  ];
  return compact([...byTake(ways, take), figureFirst(m), short, trimTail(short, 7)]);
}

/* ---------------------------- Why it matters --------------------------- */

/** "I've got three kids." Said before a line about having no time, it explains itself. */
export function household({ voice }: Material): string | null {
  const fact = voice.facts.find((item) => /^\S+ (?:kids|children|sons|daughters|dogs|cats|jobs)$/.test(item.text));
  const [number = "", ...rest] = (fact?.text ?? "").split(" ");
  return fact ? `I've got ${spellNumber(number)} ${rest.join(" ")}` : null;
}

export function stakesLines({ m, opening, take }: Scene): string[] {
  const { risk, speaker, stakes } = m;
  if (!risk) return [];
  if (isFormal(m)) return compact([stakes.shape !== "order" && `The difficulty is that ${m.inside(risk)}`, risk]);
  const speaksToThem = /\b(?:you|your)\b/i.test(risk) && !/\bif you\b/i.test(risk) && !/^(?:it|they|this|that)\b/i.test(risk);
  const called = speaker.callout && speaksToThem && !saysIfYou(opening) ? `${speaker.callout}, ${m.inside(risk)}` : null;
  const home = /\b(?:hours?|minutes?|time|evening|night|weeknight)\b/i.test(risk) ? household(m) : null;
  return compact(take % 2 === 0 ? [home && `${home}. ${risk}`, called, risk] : [home && `${home}. ${risk}`, risk]);
}

/* ---------------------------- The verdict ------------------------------ */

const LET_DOWN =
  /\b(?:split|cracked|snapped|leaked|burnt|burned|dead|died|late|cold and|same|nothing|didn't|did not|doesn't|does not|wasn't|weren't|couldn't|could not|never|wrong|broke|broken|invented|missing|empty|failed|crashed|worse|only|had to|yourself|fake|useless|nobody|stopped|lost|gave up|not|no|but|except|until|repeats?|filler)\b/i;

/** Went well enough to say so. Anything in between is for the creator to call. */
const WENT_WELL =
  /\b(?:works?|worked|better|best|faster|quicker|cheaper|easier|sav(?:ed|es)|great|perfect|perfectly|brilliant|lov(?:ed|es)|lasted|improved|doubled|grew|got (?:\d|a|an|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)|found an?|caught|crispy|delicious|passed|won|sold|finished|done in|on time|spot on)\b/i;

/** "you have to use an agent", "you can't freeze rice": if it went fine without, the claim is the thing that's wrong. */
const RULES_IT_OUT = /\b(?:have to|has to|need|needs|must|can't|cannot|can not|won't|never|impossible)\b/i;

/** Does what happened back the claim up? Null when the brief doesn't settle it. */
function isBackedUp({ findings, takeaway, promise }: Material): boolean | null {
  const said = `${findings.join(" ")} ${takeaway.text}`;
  const isRule = RULES_IT_OUT.test(promise ?? "");
  if (LET_DOWN.test(said)) return isRule ? null : false;
  if (WENT_WELL.test(findings.join(" "))) return !isRule;
  return null;
}

const WITH_ARTICLE: Record<string, string> = {
  fact: "a fact", myth: "a myth", hit: "a hit", miss: "a miss", scam: "a scam", trick: "a trick", win: "a win", keeper: "a keeper", gimmick: "a gimmick",
};
const PLAIN_ANSWER = /^(?:hype|true|false|real|fake|legit|nonsense|rubbish|worth it|overrated|underrated|genius|magic)$/;

/** "The 30 posts" or "The homepage": the part of the promise that did turn up. */
function whatHeldUp({ findings }: Material): { text: string; plural: boolean } | null {
  const first = findings[0] ?? "";
  const figure = figuresIn(first)[0];
  if (figure && !/ of /.test(figure.text) && countWords(figure.text) > 1 && !/^one\b/i.test(figure.text)) {
    return { text: `The ${figure.text}`, plural: true };
  }
  const thing = /^(?:The|My) ([\p{L}-]+)(?= (?:was|were|is|are|looked|came|did|got|worked)\b)/u.exec(first)?.[1] ?? /\b(?:got|made|built|had|wrote) an? ([\p{L}-]+)/iu.exec(first)?.[1];
  return thing ? { text: `The ${thing}`, plural: isPluralName(thing) } : null;
}

export function verdictLines({ m, opening, take, ownSubject }: Scene): string[] {
  const { eitherOr, landings } = m.speaker;
  if (eitherOr) return eitherOrLines(m, eitherOr, take);
  const fitting = landings.filter(({ text }) => ownSubject || fold(text).split(" ").every((word) => FUNCTION_WORDS.has(word) || word === "that's" || word === "done"));
  const said = [...fitting].sort((a, b) => countWords(a.text) - countWords(b.text)).map(({ text }) => stop(text));
  if (said.length === 0) return [];
  const last = said.at(-1)!;
  const summed = m.name && m.needed && m.findings.length > 0 && !opening.told.found ? `${m.name}. No ${bareName(m.needed)}. ${last}` : last;
  return compact([byTake([said.join(" "), summed, last], take), last]);
}

function eitherOrLines(m: Material, { text, yes, no }: NonNullable<Material["speaker"]["eitherOr"]>, take: number): string[] {
  const { core } = m;
  const backed = m.findings.length > 0 ? isBackedUp(m) : null;
  if (backed === null) return [`${text} [your verdict]`];
  const said = (word: string) => WITH_ARTICLE[word] ?? (PLAIN_ANSWER.test(word) ? word : null);
  const yesIs = said(yes);
  const noIs = said(no);
  const letDown = !backed;
  const held = whatHeldUp(m);
  const answer = letDown ? no : yes;
  // Words like "keep" and "bin" don't follow "is", so they get the short form.
  if (!core || !yesIs || !noIs) return compact([core && held && letDown && `${text} ${held.text.replace(/^The /, "")}, ${yes}. "${capitalize(core)}," ${no}`, `${text} ${answer}`]);

  const claimed = isWholeThought(m) ? `"${capitalize(core)}" is` : `The "${core}" part is`;
  const flat = `${text} ${claimed} ${letDown ? noIs : yesIs}`;
  if (!letDown || !held) return [flat];
  const are = held.plural ? "are" : "is";
  const ways = [
    `${text} ${held.text} ${are} ${yesIs}. ${claimed} ${noIs}`,
    `${text} Both. ${held.text} ${are} ${yesIs}, and ${claimed.replace(/^The/, "the")} ${noIs}`,
    `${text} ${held.text.replace(/^The /, "")}, ${yes}. "${capitalize(core)}," ${no}`,
  ];
  return [byTake(ways, take), flat];
}

/* ---------------------------- What to do ------------------------------- */

export function adviceLines({ m, opening, take }: Scene): string[] {
  const { advice, speaker } = m;
  const { method, callout } = speaker;
  // It opened the reel, so saying it again at the end would be filler.
  if (opening.told.takeaway) return [];
  const isNegative = /^(?:don't|do not|never|stop|be)\b/i.test(advice ?? "");
  if (method?.follows === "to-order") return [`${method.text} to ${advice && !isNegative ? advice : "[what you would have them do]"}`];
  if (!advice) return callout && isRunOn(m) ? [`${callout}, ${byTake(["[where to start]", "don't [what can wait]", "[the easiest version to try]"], take)}`] : [];
  if (isFormal(m)) return compact([!isNegative && `I would encourage you to ${advice}`, advice]);
  // "Here's what we're doing" does the telling, so "I'd" would undercut it.
  if (method?.follows === "nothing") return take === 2 && m.story ? [`${method.text}. ${advice}`, advice] : [advice];
  const canSayId = !isNegative;
  const ways: Maybe[][] = [[advice], [canSayId && `I'd ${asFirstPerson(advice)}`, advice], [callout && !saysIfYou(opening) && !m.risk && `${callout}, ${advice}`, advice]];
  return compact(byTake(ways, take));
}

/* ---------------------------- The ask ---------------------------------- */

/** "people who run a small business" to "someone who runs a small business". */
export function someoneFrom(audience: string | null): string | null {
  if (!audience) return null;
  const who = /^(?:people|anyone|everyone|those) who (\S+) (.+)$/i.exec(audience);
  if (who) {
    const verb = who[1]!.toLowerCase();
    const single = { have: "has", are: "is", "don't": "doesn't", do: "does" }[verb] ?? (isVerb(verb, "base") ? verbForm(baseOf(verb)!, "s") : verb);
    return `someone who ${single} ${who[2]}`;
  }
  const doing = /^people (\p{L}+ing .+)$/iu.exec(audience);
  if (doing) return `someone ${doing[1]}`;
  return /^\p{L}+s$/u.test(audience) && isPluralName(audience) ? anyOne(`the ${audience.replace(/s$/, "")}`) : null;
}

/** When they'll want this again: "before you try an AI planner". */
function momentFor({ m, setting }: Scene): string[] {
  const { name, core, topic, isProduct } = m;
  const promise = namedPromise(m);
  const isMine = /^(?:my|our)\b/i.test(name ?? "");
  const base = topic.shape === "doing" ? /^(?:Can|How do) you (.+)\?$/.exec(asQuestion(topic) ?? "")?.[1] : null;
  const makes = setting === "kitchen" || setting === "bench";
  // "Your next roast chicken" works. "Your next bread" doesn't.
  const isCounted = !!name && /^(?:a|an|the) /i.test(name) && !isPluralName(name);
  return compact([
    isProduct && name && !isMine && `before you try ${anyOne(name)}`,
    base && `before you ${base}`,
    !isProduct && isCounted && makes && `for your next ${bareName(name)}`,
    promise && !isAboutOne(m) && countWords(promise) <= 10 && `for when somebody tells you ${/^you\b/i.test(promise) ? "that " : ""}${promise}`,
    core && !isWholeThought(m) && `for the next time you see "${core}"`,
    base && `for the next time you ${base}`,
    "for next time",
  ]);
}

const ENDINGS: Record<string, readonly string[]> = {
  what: ["you'd try first", "you'd do differently", "happened when you tried it"],
  how: ["yours turned out", "you'd do it", "it went"],
  if: ["you've tried it", "it works for you", "you'd do it"],
  whether: ["you've tried it", "it works for you", "you'd do it"],
  which: ["you'd pick", "you'd skip", "one's yours"],
  why: ["you do it your way", "you'd skip it", "yours didn't work"],
};
const KITCHEN_WHAT = ["you'd serve with it", "goes in yours", "you'd do with the leftovers"];

export function askLines(scene: Scene): string[] {
  const { m, take, setting } = scene;
  const { ask, signOff } = m.speaker;
  const someone = someoneFrom(m.audience);
  if (ask?.follows === "moment") {
    const moments = momentFor(scene);
    return [`${ask.text} ${pick(moments.slice(0, Math.max(1, moments.length - 1)), take)}`, `${ask.text} for next time`, ask.text];
  }
  if (ask?.follows === "question") {
    const word = fold(ask.text).split(" ").at(-1)!;
    const endings = word === "what" && setting === "kitchen" ? KITCHEN_WHAT : ENDINGS[word];
    if (endings) return [`${ask.text} ${pick(endings, take)}`];
  }
  if (ask?.follows === "nothing") return [ask.text];

  const asked = isFormal(m) ? formalAsk(someone, take) : casualAsk(scene, someone);
  return signOff ? [`${asked}. ${signOff.text}`, signOff.text] : [asked];
}

function formalAsk(someone: string | null, take: number): string {
  const who = someone ?? "someone who would find this useful";
  return byTake([`If you know ${who}, please do send this to them`, "Please do keep this for the next time you need it", `Please do share this with ${who}`], take);
}

function casualAsk({ m, take }: Scene, someone: string | null): string {
  const { topic, advice, isProduct } = m;
  const canTry = topic.shape === "doing" || /^how to\b/i.test(topic.text) || !!advice;
  const label = labelFor(m);
  const claimed = namedPromise(m);
  const believer = claimed && !isProduct && countWords(claimed) <= 12 && !isAboutOne(m) ? `Send this to whoever said ${claimed}` : null;
  const tryIt = canTry ? "If you try it, tell me how it goes" : "Tell me what you'd do";
  const ways = [
    believer ?? tryIt,
    someone ? `Send this to ${someone}` : believer ? tryIt : "Send this to someone who'd want to know",
    label && !/^(?:my|our)\b/i.test(label) ? "If you've done it already, tell me what I've missed" : "Keep this one for next time",
  ];
  return byTake(ways, take);
}
