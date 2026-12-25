import { asInstruction, figuresIn, fromFigure, readPhrase, spellNumber, trimTail } from "../../brief";
import { sharesGist } from "../../brief/material";
import { isVerb } from "../../brief/verbs";
import { capitalize, countWords, decapitalize, fold, sentences, stop } from "../../text";
import { trackRecord, verdictLines } from "../reel-scriptwriter/lines";
import { bare, byTake, fitBody, fitsHeadline, isFormal, type Deck, type Draft } from "./deck";

/** The slides in the middle: one thing said on each, in the creator's own facts. */

type Maybe = string | null | undefined | false;

const firstFit = (...options: Maybe[]) => options.find((text): text is string => !!text && fitsHeadline(text)) ?? null;

/** Their own words, tidied and nothing else, for a box nobody could make a sentence of. */
function asTyped(text: string | undefined): string | null {
  const typed = (text ?? "").replace(/\s+/g, " ").trim();
  return countWords(typed) > 1 && !/[<>{}|\\[\]]/.test(typed) ? stop(capitalize(typed)) : null;
}

export function storyOf({ m, typed }: Deck): string | null {
  const own = asTyped(typed.did);
  // "sent mine to my mum" is missing the "I".
  const isAction = own !== null && isVerb(own.split(" ")[0]!.toLowerCase(), "past");
  return m.story ?? (isAction ? `I ${decapitalize(own)}` : own);
}

/** The cover has already said it. */
const isOnCover = ({ opening }: Deck, text: string) => sharesGist(text, opening.gist);

export const adviceOf = ({ m, typed }: Deck) => m.advice ?? asTyped(typed.takeaway);
export const riskOf = ({ m, typed }: Deck) => m.risk ?? asTyped(typed.stakes);

export function findingsOf({ m, typed }: Deck): string[] {
  if (m.findings.length > 0) return m.findings;
  const own = asTyped(typed.found);
  return own ? [own] : [];
}

/* ---------------------------- Why you'd know --------------------------- */

/** "14 years of practice" from the profile, as "Fourteen years of practice". */
function yearsOf({ m }: Deck): string | null {
  const [, years = "", what = ""] = m.voice.facts.map((fact) => /^(\d+) years? of (.+)$/.exec(fact.text)).find(Boolean) ?? [];
  return years ? `${capitalize(spellNumber(years))} years of ${what}` : null;
}

/** "I ran it for a made-up bakery" to "This one I ran for a made-up bakery". */
function thisTime(story: string | null): string | null {
  const [, verb = "", rest = ""] = /^I (\p{L}+) (?:it|them) (.+)$/u.exec(bare(story ?? "")) ?? [];
  return verb ? `This one I ${verb} ${rest}.` : null;
}

export function recordSlide(deck: Deck): Draft | null {
  const { m, opening } = deck;
  const story = storyOf(deck);
  const slide = (headline: string, body: string): Draft => ({ about: "record", role: "proof", headline, body: fitBody(body) });
  const count = trackRecord(m) && m.voice.facts.find((fact) => fact.kind === "count")?.text;
  if (count && fitsHeadline(count) && !fold(opening.options.join(" ")).includes(fold(count))) {
    return slide(capitalize(count), thisTime(story) ?? (m.trade ? `This one promises ${m.trade.to}.` : ""));
  }
  const years = yearsOf(deck);
  if (!years) return null;
  return slide(years, story && !isOnCover(deck, story) ? story : isFormal(deck) ? "In that time, [what you have seen]." : "And in that time, [what you've seen].");
}

/** True when that slide already says what they did, so it doesn't need another. */
export function tellsStory({ about, body }: Draft, deck: Deck): boolean {
  return about === "record" && (body.startsWith("This one I ") || body === storyOf(deck));
}

/* ---------------------------- What people believe ---------------------- */

const FORMAL_BELIEF = ["It is tempting to believe so", "Many people do believe this, and it is easy to see why", "You may well have been told so"];
const CASUAL_BELIEF = ["Everyone says so.", "You've been told that too.", "Ask anyone, that's what they'll say."];

export function claimSlide({ m, opening, take }: Deck): Draft | null {
  const { promise, trade, core, isProduct, speaker } = m;
  if (!promise || opening.told.claim) return null;
  const slide = (headline: string, body: string): Draft => ({ about: "claim", role: "value", headline, body: fitBody(body) });
  const equation = trade && `${capitalize(trade.from)} = ${trade.to}?`;
  const asked = `${capitalize(promise)}?`;
  const headline = byTake([firstFit(equation, asked), firstFit(`"${capitalize(promise)}"`), firstFit(asked, equation)], take);
  if (!headline) return slide(isProduct ? "The promise" : "What everyone says", stop(capitalize(promise)));
  if (isProduct) {
    const echo = speaker.echoes && core && countWords(core) <= 3 && !/^(?:you|i|we|it)\b/i.test(core) ? ` ${capitalize(core)}.` : "";
    return slide(headline, `That's what it says.${echo}`);
  }
  if (speaker.formal) return slide(headline, `${byTake(FORMAL_BELIEF, take)}${take === 0 && speaker.callout ? `, particularly ${speaker.callout}` : ""}.`);
  return slide(headline, /^(?:it|they|this|that)\b/i.test(promise) ? "You'd think so." : byTake(CASUAL_BELIEF, take));
}

/* ---------------------------- What they did ---------------------------- */

/** Finding something out, as opposed to making something. Nobody else needs to ask their last fifty patients. */
const FINDS_OUT =
  /^(?:ask|test|try|time|run|count|measure|weigh|compare|track|record|survey|interview|send|show|give|help|check|watch|read|log|buy|book|call|ring|write|sign|hire|pay|visit|look)\b/i;

/** Something the reader can do too. */
export function isMethod({ m, setting }: Deck): boolean {
  const order = asInstruction(m.did);
  if (!order || m.isProduct || FINDS_OUT.test(order)) return false;
  return (setting !== "screen" && setting !== "talking") || m.topic.shape === "doing" || m.speaker.method?.follows === "nothing";
}

export function methodSlide(deck: Deck): Draft | null {
  const { m, opening, take } = deck;
  const order = isMethod(deck) ? asInstruction(m.did) : null;
  if (!order) return null;
  const announced = (m.speaker.method?.follows === "nothing" && firstFit(m.speaker.method.text)) || (isFormal(deck) ? "What I did" : "How to do it");
  const head = opening.told.did ? null : trimTail(order, 8, true);
  const tail = head ? order.slice(head.length).replace(/^[\s,]+/, "") : "";
  const plain = { headline: announced, body: fitBody(stop(capitalize(order))) };
  const split = head && tail ? { headline: capitalize(head), body: stop(capitalize(tail)) } : plain;
  const invited = { ...plain, headline: isFormal(deck) ? "You might try this" : "Try this" };
  const { headline, body } = byTake([plain, split, invited], take);
  return body ? { about: "method", role: "value", headline, body, keep: readPhrase(order).parts.map(capitalize) } : null;
}

/** "Three of the four are still going" and "In October.", when it's too long to be a headline. */
function cutInTwo(text: string, isStory = false): { head: string; tail: string } | null {
  const line = bare(text);
  const [, first = "", second = ""] = /^(.{8,}?),? ((?:and|but) .+)$/i.exec(line) ?? [];
  const head = trimTail(line, 8, isStory) ?? (fitsHeadline(first) ? first : null);
  const tail = head ? line.slice(head.length).replace(/^[\s,]+/, "") : second;
  return head && tail ? { head: capitalize(head), tail: stop(capitalize(tail)) } : null;
}

/** A test, told as it happened: "I ran it for a made-up bakery." */
export function testSlide(deck: Deck): Draft | null {
  const { m, opening, take } = deck;
  const story = storyOf(deck);
  if (!story || isOnCover(deck, story) || isMethod(deck)) return null;
  const [first = "", ...more] = sentences(story).map((item) => item.text);
  const slide = (headline: string, body: string): Draft => ({ about: "test", role: "value", headline, body: fitBody(body) });
  const context = m.isProduct && m.promise && opening.told.claim ? `It says ${m.promise}.` : "";
  const announced = slide(isFormal(deck) ? "What I did" : "How I tried it", story);
  if (take === 2) return announced;
  if (fitsHeadline(first)) return slide(bare(first), more.join(" ") || context);
  const cut = cutInTwo(first, true);
  return cut ? slide(cut.head, [cut.tail, ...more].join(" ")) : announced;
}

/* ---------------------------- What happened ---------------------------- */

interface Tally {
  some: string;
  total: string;
  /** "were", or nothing when the verb is worth keeping: "wake at least once a night". */
  verb: string;
  what: string;
}

/** 11, 30 and "the same tip in a different hat", from "It wrote 30 posts" and "11 of them were the same tip in a different hat". */
function tallyOf(deck: Deck): Tally | null {
  const findings = findingsOf(deck);
  const [, some = "", , verb = "", what = ""] = /^([\p{L}\d]+( \p{L}+)?) of (?:them|those|these) (were|was|are|had|got|came|went)? ?(.+)$/iu.exec(bare(findings.at(-1) ?? "")) ?? [];
  if (!some) return null;
  const before = `${findings.length > 1 ? findings[0] : ""} ${deck.m.did.text}`;
  const total = figuresIn(before).find((figure) => fold(figure.number) !== fold(some) && !/^one$/i.test(figure.number))?.number;
  return total ? { some, total, verb, what } : null;
}

/** Drawn in a minute in any design app, and nobody has to do the sum. */
function squaresFor({ some, total }: Tally): string | undefined {
  const [part, whole] = [Number(some), Number(total)];
  return whole >= 5 && whole <= 60 && part < whole ? `${whole} small squares in rows, ${part} of them coloured in` : undefined;
}

function tallySlide(tally: Tally, plainly: boolean): Omit<Draft, "about" | "role"> {
  const { some, total, verb, what } = tally;
  const picture = squaresFor(tally);
  const counted = `${capitalize(some)} of ${total}`;
  const were = /^(?:were|was|are)$/.test(verb);
  const short = were ? trimTail(what, 3) : null;
  const rest = short ? what.slice(short.length).trim() : "";
  if (plainly && short && rest && countWords(short) <= 4) return { headline: `${counted}: ${short}`, body: stop(capitalize(rest)), picture };
  if (were && fitsHeadline(what)) return { headline: capitalize(what), body: `That's ${decapitalize(some)} of the ${total}.`, picture };
  return { headline: counted, body: stop(capitalize(`${were ? "" : verb} ${what}`.trim())), picture };
}

/** "It was done in fifty minutes" to "Done in fifty minutes". */
function asHeadline(finding: string): string {
  return capitalize(bare(finding).replace(/^(?:it|that|this) (?:was|were|is|got) (?=\p{L}+(?:ed|n|ne) )/iu, ""));
}

export function foundSlides(deck: Deck, canSplit: boolean): Draft[] {
  const { m, opening, take } = deck;
  const findings = findingsOf(deck);
  const slide = (headline: string, body: string, picture?: string): Draft => ({ about: "found", role: "proof", headline, body: fitBody(body), picture });

  const tally = tallyOf(deck);
  if (tally) {
    const { headline, body, picture } = tallySlide(tally, take === 1 || (take === 0 && !opening.told.found));
    const first = asHeadline(findings[0]!);
    const made = canSplit && !opening.told.found && findings.length > 1 && fitsHeadline(first) ? [slide(first, m.trade ? `From ${m.trade.from}.` : "")] : [];
    return [...made, slide(headline, body, picture)];
  }

  const cover = fold(opening.options.join(" "));
  const fresh = findings.filter((line) => !cover.includes(fold(asHeadline(line))));
  if (fresh.length === 0) return [];
  // The part with a number in it makes the headline, and the rest goes underneath.
  const best = [...fresh].sort((a, b) => Number(figuresIn(b).length > 0) - Number(figuresIn(a).length > 0)).find((line) => fitsHeadline(asHeadline(line)));
  if (!best) {
    const cut = cutInTwo(asHeadline(fresh[0]!));
    return [cut ? slide(cut.head, [cut.tail, ...fresh.slice(1)].join(" ")) : slide("What happened", fresh.join(" "))];
  }
  const others = fresh.filter((line) => line !== best);
  // The third way of telling it leads with what you'd notice, and lets the number follow.
  const noticed = take === 2 ? others.find((line) => fitsHeadline(asHeadline(line))) : undefined;
  if (noticed) return [slide(asHeadline(noticed), fresh.filter((line) => line !== noticed).join(" "))];
  // "The evidence is thin" is something you find out, not something that happens.
  if (others.length === 0 && take === 2) return [slide(/\b(?:is|are|isn't|aren't)\b/i.test(best) ? "What I found" : "What happened", best)];
  // "34 slugs to the compost" says it with the number in front.
  const counted = others.length === 0 && take === 1 ? firstFit(fromFigure(best, 6)) : null;
  if (counted && countWords(counted) > 2 && !cover.includes(fold(counted))) return [slide(capitalize(counted), "")];
  const figure = figuresIn(best)[0];
  const picture = figure && countWords(figure.text) <= 3 && !/^one\b/i.test(figure.text) ? `"${capitalize(figure.text)}" as big as the slide allows` : undefined;
  return [slide(asHeadline(best), others.join(" "), picture)];
}

/* ---------------------------- Why it matters --------------------------- */

/** "I've got three kids." Said next to a line about time, it explains itself. */
function household({ m }: Deck): string | null {
  const [, number = "", who = ""] = m.voice.facts.map((fact) => /^(\S+) (kids|children|sons|daughters|dogs|cats|jobs)$/.exec(fact.text)).find(Boolean) ?? [];
  return who ? `I've got ${spellNumber(number)} ${who}.` : null;
}

/** "Taking more gummies can leave you groggy the next morning" to "Groggy the next morning", and what does it. */
function asConsequence(risk: string): { headline: string; body: string } | null {
  const [, what = "", modal = "", result = ""] = /^(.+?) (can|could|will|might|may) (?:leave|make|get) you (.+)$/i.exec(bare(risk)) ?? [];
  const isShort = countWords(result) >= 2 && fitsHeadline(result) && !/^(?:i|it|they|this|that|you|we)$/i.test(what);
  return isShort ? { headline: capitalize(result), body: `That is what ${decapitalize(what)} ${modal} do.` } : null;
}

export function stakesSlide(deck: Deck): Draft | null {
  const { m, opening, take } = deck;
  const risk = riskOf(deck);
  if (!risk || opening.told.stakes) return null;
  const make = (headline: string, body: string): Draft => ({ about: "stakes", role: "value", headline, body: fitBody(body) });
  const home = /\b(?:hours?|minutes?|time|evening|night|weeknight)\b/i.test(risk) ? household(deck) : null;
  if (home && fitsHeadline(risk)) return byTake([make(bare(risk), home), make(bare(home), stop(risk)), make(isFormal(deck) ? "Why it matters" : "Why bother?", `${stop(risk)} ${home}`)], take);

  const [, head = "", tail = ""] = /^(.{8,}?) ((?:when|if|because|before|until) .+)$/i.exec(bare(risk)) ?? [];
  const split = fitsHeadline(head) ? make(head, stop(capitalize(tail))) : null;
  const announced = m.speaker.turn && fitsHeadline(m.speaker.turn.text) ? make(m.speaker.turn.text, risk) : null;
  const consequence = asConsequence(risk);
  const effect = consequence && make(consequence.headline, consequence.body);
  const matters = make("Why it matters", risk);
  const plain = fitsHeadline(risk) ? make(bare(risk), "") : matters;
  const asked = make(isFormal(deck) ? "Why I mention it" : "Why bother?", risk);
  return byTake([announced ?? effect ?? split ?? plain, split ?? effect ?? matters, effect ?? split ?? announced ?? asked], take);
}

/* ---------------------------- The verdict ------------------------------ */

export function verdictSlide(deck: Deck): Draft | null {
  const { m } = deck;
  const { eitherOr } = m.speaker;
  if (!eitherOr || !fitsHeadline(eitherOr.text) || m.findings.length === 0 || !m.core) return null;
  const said = (take: number) => verdictLines({ ...deck, take }).map((line) => line.slice(eitherOr.text.length).trim());
  // Only a number is safe to call a fact. "The deadline is a fact" would be the opposite of what they found.
  const hasFigure = figuresIn(sentences(said(0)[0] ?? "")[0]?.text ?? "").length > 0;
  const answer = hasFigure ? said(0)[0] : said(0).at(-1);
  if (!answer) return null;
  // '30 posts, fact. "One click," hype.' is the same thing as two lines of a list.
  const keep = (hasFigure ? (said(2)[0] ?? "") : "").split(". ").map((line) => bare(line).replace(/,("?) (\S+)$/, "$1: $2"));
  return {
    about: "verdict",
    role: "value",
    headline: eitherOr.text,
    body: m.say(answer),
    keep: keep.length === 2 ? keep : undefined,
    picture: `Two hand-drawn stamps, "${eitherOr.yes}" and "${eitherOr.no}"`,
  };
}

/* ---------------------------- What to do ------------------------------- */

/** Asks for the reason, which is the half of the advice only they can write. */
function whyGap(step: string): string {
  const order = decapitalize(bare(step));
  return isVerb(order.split(" ")[0]!, "base") && order.length <= 48 ? `[why you ${order}]` : "[why that matters]";
}

/** The roof, the boiler and the damp, from "look at the roof, the boiler and the damp before anything else". */
function listedIn(advice: string): string[] {
  const object = advice.replace(/^\p{L}+(?: (?:at|for|out for|about|with|on))? /iu, "");
  const pieces = bare(object).split(/, (?:and )?| and /);
  const last = pieces.at(-1)!.split(/ (?:before|after|when|if|for|in|on|at|with|every|first|so|because|until)\b/)[0]!;
  const items = [...pieces.slice(0, -1), last];
  const isThing = (item: string) => countWords(item) <= 3 && (/^(?:the|a|an|your|my) /i.test(item) || !isVerb(item.split(" ")[0]!, "base"));
  return items.length >= 3 && items.length <= 6 && items.every(isThing) ? items : [];
}

function adviceParts(deck: Deck): string[] {
  const { m } = deck;
  const advice = adviceOf(deck);
  if (!advice) return [];
  return (m.advice ? readPhrase(m.advice).parts : [advice]).flatMap(splitOrders);
}

/** "Turn the clock around and stay where you are" is two things to do. */
function splitOrders(part: string): string[] {
  const [, first = "", second = ""] = /^(.{6,}?),? and (?:then )?(\p{L}+ .+)$/iu.exec(bare(part)) ?? [];
  return second && isVerb(second.split(" ")[0]!, "base") ? [first, ...splitOrders(second)] : [bare(part)];
}

/** The advice as lines of a checklist, whether or not it got a slide. */
export const adviceLines = (deck: Deck) => adviceParts(deck).filter((part) => countWords(part) <= 14).map(capitalize);

export function stepSlides(deck: Deck, canSplit: boolean): Draft[] {
  const { m, opening, take } = deck;
  const parts = adviceParts(deck);
  if (parts.length === 0 || opening.told.takeaway) return [];
  const slide = (headline: string, body: string, keep: string[]): Draft => ({ about: "step", role: "value", headline: capitalize(headline), body: fitBody(body), keep: keep.map(capitalize) });
  const listed = canSplit ? listedIn(parts.join(" and ")) : [];
  if (listed.length > 0) return listed.map((item) => slide(item, `[why ${item}]`, [item]));

  const alone = (part: string): Draft => {
    if (fitsHeadline(part)) return slide(part, whyGap(part), [part]);
    const cut = cutInTwo(part);
    return cut ? slide(cut.head, cut.tail, [part]) : slide("What to do", stop(capitalize(part)), [part]);
  };
  const [first = "", ...more] = parts;
  if (more.length === 0) return [take === 2 ? slide("If you only do one thing", stop(capitalize(first)), [first]) : alone(first)];
  if (canSplit) return parts.map(alone);
  if (!fitsHeadline(first)) return [slide("What to do", stop(capitalize(m.advice ?? first)), parts)];
  const joint = /\bthen\b/i.test(m.takeaway.text) ? "Then" : "And";
  return [slide(first, `${more.map((part) => `${joint} ${part}`).join(". ")}.`, parts)];
}

/** How many things the topic promises: 5 for "5 plants you can't kill". */
export function promisedCount({ m }: Deck): number | null {
  const [, count = ""] = /^(\d|two|three|four|five|six|seven|eight) (?:\p{L}+ ){0,2}\p{L}+s\b/iu.exec(m.topic.text) ?? [];
  const found = Number(count) || "zero one two three four five six seven eight".split(" ").indexOf(count.toLowerCase());
  return m.topic.shape !== "empty" && m.topic.shape !== "loose" && found >= 2 ? found : null;
}

