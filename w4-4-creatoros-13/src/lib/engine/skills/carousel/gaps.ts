import { spellNumber } from "../../brief";
import { byTake, countAs, isFormal, type Deck, type Draft } from "./deck";
import { adviceOf, findingsOf, isMethod, promisedCount, storyOf } from "./points";

/**
 * Slides the brief can't fill yet. The headline says what belongs there and the
 * gap asks for it, so nobody has to stare at an empty slide and nothing is made up.
 */
interface Frame {
  headlines: readonly [string, string, string];
  /** The question, as a gap. */
  gap: string;
  picture: string;
  /** Leave it out when the brief already covers it. */
  unless?: (deck: Deck) => boolean;
  /** Not worth a line in the checklist. */
  skipInRecap?: boolean;
  /** Only where there's something to buy, plant, cook or build. */
  isHandsOn?: boolean;
}

const hasStory = (deck: Deck) => storyOf(deck) !== null;
const hasFindings = (deck: Deck) => findingsOf(deck).length > 0;
const hasAdvice = (deck: Deck) => adviceOf(deck) !== null;
const hasSteps = (deck: Deck) => hasStory(deck) || hasAdvice(deck);

/** "growing potatoes in a bag": something to learn. */
const HOW_TO: readonly Frame[] = [
  { headlines: ["Do this first", "Start here", "Step one"], gap: "[what you do first]", picture: "Your hands doing it, shot from above", unless: hasSteps },
  { headlines: ["Then this", "The next bit", "Step two"], gap: "[what you do next, and when]", picture: "The same shot, a bit further along", unless: hasSteps },
  { headlines: ["The bit people skip", "Don't skip this one", "Where people give up"], gap: "[the step people skip, and what happens then]", picture: "The skipped step, close, with an arrow drawn on it" },
  { headlines: ["What you need", "What it cost me", "Get these first"], gap: "[what you need, and what it cost you]", picture: "Everything laid out on the floor, from above", skipInRecap: true, isHandsOn: true },
  { headlines: ["How mine turned out", "How it went for me", "Here's what happened"], gap: "[how long it took, and how it went]", picture: "The result next to a coin or a hand, for size", unless: hasFindings, skipInRecap: true },
  { headlines: ["What went wrong for me", "My first go", "The mistake I made"], gap: "[what went wrong, and what you changed]", picture: "The bad one. If you kept a photo, use it", skipInRecap: true },
  { headlines: ["How to tell it's working", "Good sign, bad sign", "What to look for"], gap: "[how you know it's going well]", picture: "Two photos side by side, a tick on one and a cross on the other" },
  { headlines: ["If you're short on time", "The easy version", "The lazy version"], gap: "[the smallest version that still works]", picture: "The small version, with something ordinary next to it" },
  { headlines: ["The question I always get", "What people ask me", "Somebody always asks"], gap: "[the question you always get, and your answer]", picture: "The question written on a sticky note", skipInRecap: true },
];

/** "whether melatonin gummies help you sleep": something people wonder about. */
const BELIEF: readonly Frame[] = [
  { headlines: ["What to do instead", "The first thing to try", "Where to start"], gap: "[what you would have them do]", picture: "The step written by hand on a card", unless: hasAdvice },
  { headlines: ["Who this suits", "When this can help", "Who should try this"], gap: "[who this suits, and who it does not]", picture: "Two columns, yes on the left and no on the right" },
  { headlines: ["How to tell", "What to look out for", "The sign I look for"], gap: "[how you can tell]", picture: "A magnifying glass drawn over the words" },
  { headlines: ["When to ask for help", "When to stop", "When it is something else"], gap: "[when it is time to ask somebody]", picture: "A telephone, drawn simply" },
  { headlines: ["What I have seen", "What people tell me", "What usually happens"], gap: "[what you have seen]", picture: "A page of your own notes, one line underlined", unless: hasFindings, skipInRecap: true },
  { headlines: ["What most people get wrong", "The usual mistake", "The part to leave alone"], gap: "[what most people get wrong]", picture: "The wrong way, crossed out in marker" },
  { headlines: ["How long it takes", "When to expect a change", "How long to give it"], gap: "[how long it takes]", picture: "A calendar page with the days ticked off", skipInRecap: true },
  { headlines: ["The question I am asked most", "What people ask me", "Somebody always asks"], gap: "[the question you always get, and your answer]", picture: "The question written on a sticky note", skipInRecap: true },
];

/** "the AI planner that fills your calendar": something they tried. */
const PRODUCT: readonly Frame[] = [
  { headlines: ["The good bit", "What {it's|they're} good at", "What {it|they} got right"], gap: "[what {it|they} got right]", picture: "Screenshot of the best part, ticked in marker", unless: hasFindings },
  { headlines: ["The bad bit", "Where {it falls|they fall} over", "What {it|they} got wrong"], gap: "[what {it|they} got wrong]", picture: "Screenshot of the worst part, circled", unless: hasFindings },
  { headlines: ["How I tested {it|them}", "How I tried {it|them}", "What I did with {it|them}"], gap: "[how you tested {it|them}]", picture: "What you typed, blown up until it fills the slide", unless: hasStory },
  { headlines: ["Who should bother", "Who {it's|they're} for", "Who can skip {it|them}"], gap: "[who should bother, and who shouldn't]", picture: "Two columns, one headed yes and one headed no" },
  { headlines: ["What {it costs|they cost}", "The price", "What you pay"], gap: "[what {it costs|they cost}]", picture: "The price on its own, as big as the slide allows", skipInRecap: true },
  { headlines: ["What to do instead", "My advice", "What I'd do now"], gap: "[what you'd do instead]", picture: "The step written by hand on a card", unless: hasAdvice },
  { headlines: ["Would I use {it|them} again?", "Am I keeping {it|them}?", "Still using {it|them}?"], gap: "[whether you'd use {it|them} again, and why]", picture: "A big question mark in the corner, your face in the middle" },
  { headlines: ["The part that's still yours", "What {it|they} can't do", "Where you still come in"], gap: "[what you still have to do yourself]", picture: "Your hand holding a pen over a printed page" },
  { headlines: ["The question I always get", "What people ask me", "Somebody always asks"], gap: "[the question you always get, and your answer]", picture: "The question written on a sticky note", skipInRecap: true },
];

/** No topic to go on, or "what I check before I list a house". */
const POINTS: readonly Frame[] = [
  { headlines: ["Look here first", "Start with this", "Number one"], gap: "[your first point]", picture: "A photo of the thing itself, close", unless: hasAdvice },
  { headlines: ["Then here", "Next, this", "Number two"], gap: "[your second point]", picture: "The same framing as the slide before, a different thing", unless: hasAdvice },
  { headlines: ["Then this", "And this", "Number three"], gap: "[your third point]", picture: "The same framing again, so the three look like a set", unless: hasAdvice },
  { headlines: ["Why I check", "How I found out", "What it cost me once"], gap: "[what happened the time you didn't]", picture: "A photo from that time, if you have one", skipInRecap: true },
  { headlines: ["What a bad one looks like", "The warning sign", "When to walk away"], gap: "[the sign that something is wrong]", picture: "A bad example with an arrow drawn on it" },
  { headlines: ["What a good one looks like", "The good sign", "When to say yes"], gap: "[the sign that all is well]", picture: "A good example, same angle as the bad one", skipInRecap: true },
  { headlines: ["What people miss", "The one people forget", "Easy to miss"], gap: "[what people forget to check]", picture: "The bit people miss, circled in marker" },
  { headlines: ["The question I always get", "What people ask me", "Somebody always asks"], gap: "[the question you always get, and your answer]", picture: "The question written on a sticky note", skipInRecap: true },
];

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

/** "5 plants you can't kill" needs five slides that say which. */
function listFrames(count: number): Frame[] {
  return ORDINALS.slice(0, count).map((ordinal, index) => ({
    headlines: [`Number ${spellNumber(String(index + 1))}`, `${index + 1} of ${count}`, `The ${ordinal} one`],
    gap: `[your ${ordinal} pick, and why]`,
    picture: index === 0 ? "A photo of it on a plain background" : `Number ${index + 1}, framed the same way as the first`,
  }));
}

function framesFor(deck: Deck): readonly Frame[] {
  const { m, setting } = deck;
  const { topic, isProduct, claim, name } = m;
  const count = promisedCount(deck);
  if (count) return [...listFrames(count), ...POINTS.slice(3)];
  if (topic.shape === "empty" || /^(?:what|which|things|where) (?:i|we|my)\b/i.test(topic.text)) return POINTS;
  if (topic.shape === "doing" || /^how (?:to|i)\b/i.test(topic.text) || isMethod(deck)) return HOW_TO;
  if (isProduct) return PRODUCT;
  if (topic.shape === "clause" || claim.shape === "statement") return BELIEF;
  if (!name) return POINTS;
  return setting === "screen" || setting === "talking" ? PRODUCT : HOW_TO;
}

/** The creator's own run-up, when they have one that fits: "So what I do is I [what you do first]." */
function bodyFor(gap: string, deck: Deck): string {
  const { method, style } = deck.m.speaker;
  if (/what you do first/.test(gap)) return method?.follows === "i-clause" ? `${method.text} I ${gap}.` : `${style === "run-on" ? "So " : ""}I ${gap}.`;
  if (/what you do next/.test(gap)) return `Then I ${gap}.`;
  if (/what you would have them do/.test(gap)) return method?.follows === "to-order" ? `${method.text} to ${gap}.` : isFormal(deck) ? gap : "[what you'd have them do]";
  return gap;
}

export function gapSlides(deck: Deck): Draft[] {
  const { m, take } = deck;
  const hasThings = !["screen", "talking", "moving"].includes(deck.setting);
  const own = framesFor(deck).filter((frame) => !frame.unless?.(deck) && (hasThings || !frame.isHandsOn));
  // Ten slides about one sentence need more questions than one kind of topic has.
  const spare = POINTS.filter((frame) => !own.some((other) => other.gap === frame.gap));
  return [...own, ...spare]
    .map((frame) => {
      const body = bodyFor(countAs(frame.gap, m.name), deck);
      return {
        about: "gap",
        role: "value",
        headline: countAs(byTake(frame.headlines, take), m.name),
        body,
        keep: frame.skipInRecap ? undefined : [/\[[^[\]]+\]/.exec(body)![0]],
        picture: frame.picture,
      };
    });
}
