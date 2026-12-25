import type { Speaker } from "../../brief/speaker";
import { PRODUCTS } from "../../brief/words";
import { capitalize, countWords } from "../../text";
import type { CtaGoal } from "../../types";
import type { Detail } from "./details";
import { aboutThem, sentence, toDoing, toPast, toThird } from "./wording";

/** What's behind the ask, ready to follow "for". */
export interface Offer {
  text: string;
  isPlural: boolean;
  /** "book a call" follows "to", not "for". */
  isAction: boolean;
}

export interface Line {
  /** Which way of asking this is, so one set never uses the same way twice. */
  shape: string;
  /** Null when one of the creator's own lines should lead in. */
  bridge: string | null;
  ask: string;
}

export interface Context {
  speaker: Speaker;
  offer: Offer;
  /** Who it's for, as said in the content: "you run a small business". */
  audience: string | null;
}

const only = (detail: Extract<Detail, { kind: "having" }>) => (detail.isTight ? "you've only got" : "you've got");

/** The moment somebody will wish they had this, ready to follow "for" or a comma. Null when the detail has no moment in it. */
function momentOf(detail: Detail): string | null {
  switch (detail.kind) {
    case "handed":
      return `the next time ${detail.giver} offers you ${detail.thing}`;
    case "claim":
      return `the next time ${detail.teller} ${detail.says}`;
    case "problem":
      return `the next time ${detail.thing} ${detail.state}`;
    case "event":
      return `the next time ${detail.happens}`;
    case "mistake":
      if (!detail.isHabit) return null;
      return detail.toldBy ? `the next time ${detail.toldBy} tells you to ${detail.act}` : `the next time you're about to ${detail.act}`;
    case "trigger":
      return `the next time you ${detail.act}`;
    case "having":
      return detail.isPassing ? `the next time ${only(detail)} ${detail.thing}` : null;
    case "share-of":
      return `the day ${detail.count} of yours are ${detail.what}`;
    case "time":
      return detail.time;
    default:
      return null;
  }
}

/** The same moment as something still to come: "before you boil gnocchi again". */
function beforeOf(detail: Detail): string | null {
  switch (detail.kind) {
    case "handed":
      return `before ${detail.giver} offers you ${detail.thing}`;
    case "claim":
      return `before ${detail.teller} ${detail.says}`;
    case "problem": {
      const [verb, ...rest] = detail.state.split(" ");
      const isUnderWay = /ing$/.test(rest[0] ?? "");
      return isUnderWay ? `before ${detail.thing} ${verb === "is" ? "starts" : "start"} ${rest.join(" ")}` : `before ${detail.thing} ${detail.state} again`;
    }
    case "event":
      return `before ${detail.happens}`;
    case "mistake":
      return `before you ${detail.act}${detail.isHabit ? " again" : ""}`;
    case "trigger":
      return `before you ${detail.act}`;
    case "share-of":
      return `before ${detail.count} of yours are ${detail.what}`;
    case "time":
      return `before ${withoutAt(detail.time)}`;
    default:
      return null;
  }
}

/** "you're feeding a family" about somebody else: "who's feeding a family". */
function whoIs(are: string): string | null {
  const state = /^you(?:'re| are) (.+)$/.exec(are)?.[1];
  if (state) return `who's ${aboutThem(state)}`;
  const been = /^you(?:'ve| have) been (.+)$/.exec(are)?.[1];
  if (been) return `who has been ${aboutThem(been)}`;
  const does = toThird(are.replace(/^you /, ""));
  return does ? `who ${aboutThem(does)}` : null;
}

/** "you're drowning in debt" as a tap on the shoulder: "Drowning in debt?" */
const asCallout = (are: string) => `${capitalize(are.replace(/^you(?:'re| are|'ve been| have been)? (?:an? )?/, ""))}?`;

/** What they are or have, for asks that speak to one kind of person: "you've got a crown at the front". */
function aboutYou(detail: Detail): { are: string; callout: string; who: string | null } | null {
  if (detail.kind === "identity") return { are: detail.are, callout: asCallout(detail.are), who: whoIs(detail.are) };
  if (detail.kind !== "having" || detail.isPassing) return null;
  return { are: `you've got ${detail.thing}`, callout: `Got ${detail.thing}?`, who: `with ${aboutThem(detail.thing)}` };
}

/** "somebody tells you a glass of wine helps" gives "a glass of wine helps". */
const beliefIn = (detail: Extract<Detail, { kind: "claim" }>) => (/^tells you /.test(detail.says) ? detail.says.replace(/^tells you /, "") : null);

const withoutAt = (time: string) => time.replace(/^(?:at|on) /, "");

const isNight = (time: string) => /^at (?:one|two|three|four|five|[1-5])\b.*(?:morning|am)$/i.test(time);

type Shapes = (detail: Detail, context: Context) => (Line | null)[];

const line = (shape: string, bridge: string | null, ask: string): Line => ({ shape, bridge: bridge && sentence(bridge), ask: sentence(ask) });
/** An ask that says everything itself and wants one of their own lines in front of it. */
const alone = (shape: string, ask: string) => line(shape, null, ask);

/* ---------------------------- Save --------------------------------------- */

/** Things that come round, so there's always a next one. */
const COMES_ROUND = /\b(?:call|meeting|reel|post|curry|roast|bake|loaf|run|race|trip|viewing|inspection|interview|shoot|wedding|session|class|lesson|appointment|exam|gig|launch|walk|swim|hike|workout|dinner|recipe|pattern)$/i;

/** "A planner", "an app": something they could be about to pay for. */
const isForSale = (one: string | null) => one !== null && PRODUCTS.has(one.split(" ").at(-1)!.toLowerCase());

const save: Shapes = (detail, { speaker, audience }) => {
  const you = aboutYou(detail);
  if (you) {
    return [
      line("one-to-keep", `If ${you.are}, this is one to keep`, "Save it"),
      line("look-for", `If ${you.are}, you'll go looking for this one day`, "Save it now"),
      alone("save-if", `Save this if ${you.are}`),
    ];
  }
  const when = momentOf(detail);
  const isClaim = detail.kind === "handed" || detail.kind === "claim";
  const forWhen = detail.kind === "time" ? withoutAt(detail.time) : when;
  const shared = when
    ? [
        alone("for-when", `Save this for ${forWhen}`),
        line("want-it", `You'll want this ${when}`, "Save it now"),
        line("thank", `You'll thank yourself ${when}`, "Save this"),
        detail.kind === "time" ? null : line("wish", `${when}, you'll wish you had saved this`, "So save it"),
        speaker.eitherOr && isClaim ? line("verdict", `${speaker.eitherOr.text} You'll need to know ${when}`, "Save this") : null,
        audience && detail.kind !== "time" ? alone("for-them", `If ${audience}, save this for ${forWhen}`) : null,
      ]
    : [];
  switch (detail.kind) {
    case "handed":
      return [...shared, line("they-will", `Somebody will offer you ${detail.thing} again`, "Save this for when they do")];
    case "claim": {
      const belief = beliefIn(detail);
      return [...shared, belief ? line("they-will", `Somebody will tell you ${belief}`, "Save this for when they do") : null];
    }
    case "mistake":
      return [
        ...shared,
        alone("before", `Save this ${beforeOf(detail)}`),
        detail.isHabit ? line("they-will", `You'll ${detail.act} again out of habit`, "Save this for just before you do") : null,
      ];
    case "result":
      return [alone("want-one", `Save this for when you want ${detail.thing}`), line("want-now", `You'll want ${detail.thing} sooner or later`, "Save this for then")];
    case "trigger":
      if (detail.isRegret) return [alone("before", `Save this ${beforeOf(detail)}`), line("rather-have", `You don't want to ${detail.act}`, "Save this instead")];
      return [...shared, line("they-will", `You'll ${detail.act} again`, "Save this for when you do")];
    case "time":
      return [...shared, isNight(detail.time) ? line("nobody", `Nobody remembers this ${detail.time}`, "Save it now") : null];
    case "advice":
      return [
        alone("remember", `Save this so you remember to ${detail.act}`),
        line("mean-to", `You'll mean to ${detail.act}, and you'll forget`, "Save this"),
        line("remind", `You'll need reminding to ${detail.act}`, "Save this"),
      ];
    case "topic":
      return [
        detail.one && COMES_ROUND.test(detail.one) ? alone("next-one", `Save this before your next ${detail.one.replace(/^an? /, "")}`) : null,
        alone("mention", `Save this for the next time somebody ${/^this /.test(detail.topic) ? `shows you ${detail.one} like this` : `brings up ${detail.topic}`}`),
        ...(isForSale(detail.one) ? [alone("tempted", `Save this for the next ${detail.one!.replace(/^an? /, "")} you're tempted by`), line("thinking", `Thinking about paying for ${detail.one}?`, "Save this first")] : []),
      ];
    default:
      return shared;
  }
};

/* ---------------------------- Share -------------------------------------- */

const share: Shapes = (detail) => {
  const you = aboutYou(detail);
  if (you?.who) {
    return [
      alone("to-somebody", `Send this to somebody ${you.who}`),
      line("you-know", `You know somebody ${you.who}`, "Send them this"),
      line("do-you-know", `Do you know anybody ${you.who}?`, "Send them this"),
    ];
  }
  const pair = (who: string, shape = "you-know") => line(shape, `You know somebody ${who}`, "Send them this");
  switch (detail.kind) {
    case "handed":
      return [
        line("just-been", `Somebody you know has just been offered ${detail.thing}`, "Send them this"),
        alone("friend-before", `Send this to a friend before ${detail.giver} offers them ${detail.thing}`),
      ];
    case "claim": {
      const belief = beliefIn(detail);
      return belief
        ? [alone("whoever", `Send this to whoever told you ${belief}`), pair(`who still thinks ${aboutThem(belief)}`)]
        : [alone("friend-before", `Send this to a friend before ${aboutThem(detail.teller)} ${aboutThem(detail.says)}`), pair(`who'd believe ${detail.teller} when it ${detail.says}`.replace(/when it (says) (he|she|they|it)\b/, "saying $2"))];
    }
    case "problem":
      return [pair(`whose ${detail.thing.replace(/^your /, "")} ${detail.state}`), alone("to-somebody", `Send this to somebody whose ${detail.thing.replace(/^your /, "")} ${detail.state}`)];
    case "event":
      return [alone("friend-before", `Send this to a friend before ${detail.happens}`)];
    case "mistake": {
      const still = toThird(detail.act);
      if (!detail.isHabit) return [alone("friend-before", `Send this to a friend before they ${aboutThem(detail.act)}`), pair(`who's about to ${aboutThem(detail.act)}`)];
      return [
        detail.toldBy ? alone("whoever", `Send this to whoever told you to ${detail.act}`) : null,
        still ? alone("to-somebody", `Send this to somebody who still ${aboutThem(still)}`) : null,
        pair(`who'd ${aboutThem(detail.act)}`),
      ];
    }
    case "trigger":
      return [pair(`who'd ${aboutThem(detail.act)}`), alone("friend-before", `Send this to a friend before they ${aboutThem(detail.act)}`)];
    case "having":
      return [
        pair(detail.isTight ? `who's only got ${detail.thing}` : `with ${detail.thing}`),
        alone("to-somebody", `Send this to somebody ${detail.isTight ? "who's only got" : "with"} ${aboutThem(detail.thing)}`),
      ];
    case "share-of":
      return [alone("friend-before", `Send this to a friend before ${detail.count} of theirs are ${detail.what}`)];
    case "time":
      return isNight(detail.time)
        ? [line("just-been", `Somebody you know will be awake ${detail.time}`, "Send them this before then")]
        : [alone("friend-before", `Send this to a friend before ${withoutAt(detail.time)}`)];
    case "advice":
      return [pair(`who won't ${aboutThem(detail.act)}`)];
    case "result":
      return [alone("to-somebody", `Send this to somebody who'd love ${detail.thing}`)];
    case "topic":
      return [alone("whoever", `Send this to whoever ${/^this /.test(detail.topic) ? `showed you ${detail.one} like this` : `you last talked to about ${detail.topic}`}`)];
    default:
      return [];
  }
};

/* ---------------------------- Comment ------------------------------------ */

const comment: Shapes = (detail) => {
  const you = aboutYou(detail);
  if (you) return [alone("tell-if", `Tell me if ${you.are}`), alone("hardest", `If ${you.are}, tell me the hardest part`), line("callout", you.callout, "Tell me how it's going")];
  switch (detail.kind) {
    case "handed":
      return [
        /\d/.test(detail.count) ? line("would-you", `Would you have used all ${detail.count}?`, "Tell me") : null,
        alone("what-would", `Tell me what you'd do with ${detail.thing}`),
      ];
    case "claim": {
      const belief = beliefIn(detail);
      return belief
        ? [alone("who-told", `Tell me who told you ${belief}`), line("honest", `Be honest. Do you think ${belief}?`, "Tell me")]
        : [alone("last-thing", `Tell me the last thing ${detail.teller} promised you`)];
    }
    case "problem": {
      const [verb = "is", state = ""] = detail.state.split(" ");
      return /ing$/.test(state)
        ? [alone("what-is", `Tell me what ${detail.thing} ${verb} doing`)]
        : [line("how-bad", `How ${state} ${verb} ${detail.thing}, honestly?`, "Tell me")];
    }
    case "event":
      return [alone("what-happens", `Tell me what happens at your place when ${detail.happens}`)];
    case "mistake": {
      const past = toPast(detail.act);
      if (!detail.isHabit) return [alone("tell-first", `Tell me before you ${detail.act}`)];
      return [
        line("honest", `Be honest. Do you still ${detail.act}?`, "Tell me"),
        detail.toldBy ? line("who-told", `Somebody taught you to ${detail.act}`, "Tell me who") : null,
        past ? alone("last-time", `Tell me about the last time you ${past}`) : null,
      ];
    }
    case "trigger": {
      const past = toPast(detail.act);
      return [
        past ? alone("last-time", `Tell me about the last time you ${past}`) : null,
        alone("what-happens", `Tell me what happens when you ${detail.act}`),
      ];
    }
    case "having":
      return [alone("what-do", `Tell me what you do when ${only(detail)} ${detail.thing}`)];
    case "share-of":
      return [alone("how-many", `Tell me how many of yours are ${detail.what}`)];
    case "time":
      return [isNight(detail.time) || /o'clock|\bnight|bedtime|school run/i.test(detail.time) ? alone("what-do", `Tell me what you're doing ${detail.time}`) : null];
    case "advice":
      return [line("just-me", `Do you ${detail.act}, or is that just me?`, "Tell me")];
    case "result":
      return [alone("what-give", `Tell me what you'd give for ${detail.thing}`)];
    case "topic":
      return [/^this /.test(detail.topic) ? alone("worst-one", `Tell me about the worst ${detail.topic.replace(/^this /, "")} you've had`) : alone("worst-advice", `Tell me the worst advice you've had about ${detail.topic}`)];
    default:
      return [];
  }
};

/* ---------------------------- Follow ------------------------------------- */

const follow: Shapes = (detail) => {
  const next = "Follow for the next one";
  const you = aboutYou(detail);
  if (you) {
    return [
      line("made-for", `If ${you.are}, you're who I make these for`, next),
      line("for-you-too", `If ${you.are}, the next one's for you too`, "Follow so it finds you"),
      alone("if-you", `If ${you.are}, follow for the next one`),
    ];
  }
  const before = beforeOf(detail);
  switch (detail.kind) {
    case "handed":
    case "claim":
      return [alone("hear-first", `Follow, so you hear from me ${before}`)];
    case "problem":
    case "event":
    case "trigger":
      return [alone("finds-you", `Follow, so the next one finds you ${before}`)];
    case "mistake": {
      const doing = toDoing(detail.act);
      return [doing && detail.isHabit ? line("more-wrong", `There's more to get wrong than ${doing}`, next) : null, alone("before", `Follow ${before}`)];
    }
    case "having":
      return [line("made-for", `If ${only(detail)} ${detail.thing}, you're who I make these for`, next)];
    case "share-of":
      return [alone("before", `Follow ${before}`)];
    case "time":
      return isNight(detail.time) ? [line("look-for", `You won't want to go looking for this ${detail.time}`, "Follow now")] : [];
    case "advice":
      return [line("already-know", `Now you know to ${detail.act}`, next)];
    case "result":
      return [line("right-place", `If you want ${detail.thing}, you're in the right place`, next)];
    case "topic":
      return [line("more-to-say", `I'm not done with ${detail.topic}`, next)];
    default:
      return [];
  }
};

/* ---------------------------- Link and message --------------------------- */

/** The offer in front of a verb: "My free prompt checklist is". */
const offered = ({ offer }: Context) => `${offer.text} ${offer.isPlural ? "are" : "is"}`;

const link: Shapes = (detail, context) => {
  const { offer } = context;
  const when = momentOf(detail);
  const before = beforeOf(detail);
  const tap = "Tap the link in my bio";
  const you = aboutYou(detail);
  const wanted = offer.isAction ? `to ${offer.text}` : `for ${offer.text}`;
  if (you) {
    return [
      line("callout", you.callout, `${tap} ${wanted}`),
      offer.isAction ? null : line("made-for", `If ${you.are}, ${offered(context)} for you`, tap),
      alone("if-you", `If ${you.are}, tap the link in my bio ${wanted}`),
    ];
  }
  if (offer.isAction) return [alone("tap-to", `${tap} to ${offer.text}${before ? ` ${before}` : ""}`), when ? line("then", `Don't wait for ${when.replace(/^(?:at|on) /, "")}`, `${tap} to ${offer.text}`) : null];
  const shared = when
    ? [line("want-it", `You'll want ${offer.text} ${when}`, tap), detail.kind === "time" ? null : line("have-open", `Have ${offer.text} open ${when}`, tap)]
    : [];
  switch (detail.kind) {
    case "time":
      return [line("easier-now", `${offered(context)} easier to find now than ${detail.time}`, tap)];
    case "advice":
      return [line("when-forget", `${offered(context)} there for when you forget to ${detail.act}`, tap)];
    case "result":
      return [line("if-want", `If you'd like ${detail.thing}, start with ${offer.text}`, tap)];
    case "topic":
      return [alone("tap-for", `${tap} for ${offer.text}`)];
    case "mistake":
    case "trigger":
      return [...shared, alone("tap-before", `${tap} for ${offer.text} ${before}`)];
    default:
      return shared;
  }
};

const lead: Shapes = (detail, context) => {
  const { offer } = context;
  const when = momentOf(detail);
  const before = beforeOf(detail);
  const wanted = offer.isAction ? `to ${offer.text}` : `for ${offer.text}`;
  const you = aboutYou(detail);
  if (you) {
    return [
      line("callout", you.callout, `Message me ${wanted}`),
      alone("if-you", `If ${you.are}, message me ${wanted}`),
      line("made-for", `If ${you.are}, you're who I'd like to hear from`, `Message me ${wanted}`),
    ];
  }
  switch (detail.kind) {
    case "advice":
      return [alone("keep-forgetting", `If you keep forgetting to ${detail.act}, message me ${wanted}`)];
    case "result":
      return [alone("if-want", `If you'd like ${detail.thing}, message me ${wanted}`)];
    case "topic":
      return [alone("message-for", `Message me ${wanted}`)];
    case "time":
      return [alone("before", `Message me ${wanted} ${before}`)];
  }
  return [
    before ? alone("before", `Message me ${wanted} ${before}`) : null,
    when && !offer.isAction ? line("want-it", `You'll want ${offer.text} ${when}`, `Message me and ask for ${offer.isPlural ? "them" : "it"}`) : null,
    when && offer.isAction ? alone("when", `Message me ${wanted} ${when}`) : null,
  ];
};

const GOALS: Readonly<Record<CtaGoal, Shapes>> = { save, share, comment, follow, link, lead };

/** Longer than this and it's a speech, not an ask. */
const MAX_WORDS = 34;

export function writeLines(goal: CtaGoal, detail: Detail, context: Context): Line[] {
  return GOALS[goal](detail, context).filter((item): item is Line => item !== null && countWords(`${item.bridge ?? ""} ${item.ask}`) <= MAX_WORDS);
}

/** With nothing in the content to hold on to, the ask has a gap in it that says what's missing. */
export function fillGap(goal: CtaGoal, { offer }: Context): Line {
  const asks: Readonly<Record<CtaGoal, string>> = {
    save: "Save this for [the moment they need it]",
    share: "Send this to [the person you made it for]",
    comment: "Tell me [the one thing you want to know about them]",
    follow: "Follow for [what comes next]",
    link: `Tap the link in my bio ${offer.isAction ? "to" : "for"} ${offer.text}`,
    lead: `Message me ${offer.isAction ? "to" : "for"} ${offer.text}`,
  };
  return line("gap", "", asks[goal]);
}
