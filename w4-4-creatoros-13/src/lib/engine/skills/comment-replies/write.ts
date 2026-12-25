import type { Speaker } from "../../brief/speaker";
import { BAD_DAY, BIG_STEP, BOOKMARKING, GOOD_NEWS, RHETORICAL_PRAISE } from "../../lexicons/inbox";
import { decapitalize, stop, unstop } from "../../text";
import type { CommentIntent, ReplyAdvice } from "../../types";
import { expand } from "../../voice-kit";
import { planAnswer } from "./answer";
import type { CommentReading } from "./classify";
import * as find from "./details";
import * as asks from "./lines/asks";
import { CARE, careKindOf } from "./lines/care";
import * as disagree from "./lines/disagreement";
import * as praise from "./lines/praise";
import * as stories from "./lines/stories";
import { fillLines, poolOf, type Details, type Lines, type Manner, type Pool } from "./manner";
import type { Message } from "./message";
import { evidenceFor, methodIn, momentIn, type Reel } from "./reel";

/** One comment, with everything a writer needs to answer it. */
export interface Situation {
  message: Message;
  reading: CommentReading;
  author: string;
  /** Where to look for an answer: the reel it was left on, or for a message, the creator's own quotes. */
  reel: Reel | null;
  source: "reel" | "profile";
  manner: Manner;
  speaker: Speaker;
  /** Something the creator tells people to do in the reel. */
  advice: string | null;
  /** The point of the reel in one line, for people who missed it. */
  gist: string | null;
}

export interface Plan {
  /** Null when no reply is the better reply. */
  pool: Pool | null;
  /** For the creator, never for the person who wrote. */
  note: string;
  advice?: ReplyAdvice;
  /** Offer only one wording. */
  onlyOne?: boolean;
}

const has = (message: Message, pattern: RegExp) => pattern.test(message.tidy);

/** Lines about this exact thing first, then the ones that always work. */
function plan(situation: Situation, details: Details, note: string, ...banks: Lines[]): Plan {
  return { pool: poolOf(situation.manner, details, ...banks), note };
}

/* ---------------------------- Praise ----------------------------------- */

const THANKS: Record<string, string> = {
  Spanish: "Muchas gracias", Portuguese: "Valeu", French: "Merci beaucoup", German: "Vielen Dank", Italian: "Grazie mille",
  Arabic: "\u0634\u0643\u0631\u064B\u0627", Japanese: "\u3042\u308A\u304C\u3068\u3046", Chinese: "\u8C22\u8C22", Korean: "\uAC10\uC0AC\uD569\uB2C8\uB2E4",
  Hebrew: "\u05EA\u05D5\u05D3\u05D4", Greek: "\u0395\u03C5\u03C7\u03B1\u03C1\u03B9\u03C3\u03C4\u03CE", Hindi: "\u0927\u0928\u094D\u092F\u0935\u093E\u0926", Thai: "\u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13",
  "Russian or another Cyrillic language": "\u0421\u043F\u0430\u0441\u0438\u0431\u043E",
};

function planPraise(situation: Situation): Plan {
  const { message, reel, advice, speaker } = situation;
  if (message.language) {
    const thanks = THANKS[message.language] ?? null;
    const details = { thanks, thanksLower: thanks && decapitalize(thanks), language: message.language };
    return plan(situation, details, `Written in ${message.language}. Check you're happy with the thank you before you use it.`, praise.KIND_WORDS_ABROAD);
  }
  if (message.emoji.only) {
    return plan(situation, { emoji: find.countedEmoji(message) }, "Only emoji. A short answer is plenty, and no answer is fine too.", praise.EMOJI_ONLY, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  }

  const praised = find.praisedThing(message);
  if (praised) return plan(situation, { praised }, `They noticed ${praised}, so the reply does too.`, praise.PRAISED_THING, praise.KIND_WORDS, praise.MORE_KIND_WORDS);

  const times = find.rewatched(message);
  if (times) return plan(situation, { times }, `They came back to it ${times}, which says more than the words do.`, praise.WATCHED_AGAIN, praise.KIND_WORDS, praise.MORE_KIND_WORDS);

  const sharedWith = find.sharedWith(message);
  if (sharedWith) return plan(situation, { sharedWith }, "They passed it on. That's worth more than a like, so say so.", praise.PASSED_ON, praise.KIND_WORDS, praise.MORE_KIND_WORDS);

  if (has(message, /\b(?:follow\w*|subscrib\w+)\b/)) return plan(situation, {}, "A new follower. Say hello and leave it there.", praise.FOLLOWED);
  if (has(message, /^(?:saved|saving|bookmark\w*)\b/)) {
    return plan(situation, { moment: reel && momentIn(reel) }, "They saved it. The reply reminds them what it's for.", praise.SAVED_IT);
  }
  if (has(message, /\b(?:10|100)\/10\b|\bno notes\b|\bfull marks\b/)) return plan(situation, {}, "Full marks from a stranger. Enjoy it briefly.", praise.FULL_MARKS, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  if (RHETORICAL_PRAISE.test(message.tidy)) return plan(situation, {}, "Shaped like a question, but it's a compliment.", praise.TOO_GOOD, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  if (has(message, /\b(?:best|only|favourite) (?:\w+ )?(?:account|page|channel|creator|person)\b|\bunderrated\b|\bdeserves?\b|\btop tier\b/)) {
    return plan(situation, {}, "Big praise and nothing specific in it, so the reply stays light.", praise.TOP_OF_THE_LIST, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  }
  const cheered = find.cheered(message);
  if (cheered || has(message, /\bneeded this\b|\bneed this in my life\b|\bheal(?:ed|ing)\b|\bcalm\w*\b/)) {
    return plan(situation, { cheered }, "It landed at the right moment for them.", praise.CHEERED_THEM, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  }
  if (has(message, /\b(?:helpful|useful|learn\w*|clear|informative|good tip|great tip|well explained|thank you|thanks|gets? to the point|facts|so true)\b/)) {
    const saidWhy = message.tidy.split(" ").length > 3;
    const details = { advice, adviceLower: advice && decapitalize(advice), signOff: saidWhy && speaker.signOff ? stop(speaker.signOff.text) : null };
    return plan(situation, details, "It helped them. The reply points at the next step instead of only saying thank you.", praise.HELPED_THEM, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  }
  const quality = find.calledIt(message);
  if (quality) return plan(situation, { quality }, `They called it ${quality}. The reply picks that up.`, praise.CALLED_IT, praise.KIND_WORDS, praise.MORE_KIND_WORDS);
  const word = find.strongWord(message);
  return plan(
    situation,
    { word, wordLower: word && decapitalize(word) },
    "Kind but general, so a short reply is plenty.",
    ...(word ? [praise.ONE_BIG_WORD] : []),
    praise.KIND_WORDS,
    praise.MORE_KIND_WORDS,
  );
}

/* ---------------------------- Stories ---------------------------------- */

function lastIndex(text: string, pattern: RegExp): number {
  return Array.from(text.matchAll(new RegExp(pattern, "g"))).at(-1)?.index ?? -1;
}

const STILL_GOING = /\b(?:about to|starting|trying to|hoping|fingers crossed|waiting|wish me luck|on day|week (?:one|two|three|\d)|tomorrow|just (?:started|sent|booked|handed|ordered|signed|applied))\b/;

function planStory(situation: Situation): Plan {
  const { message, speaker } = situation;
  const { tidy } = message;
  const good = lastIndex(tidy, GOOD_NEWS);
  const bad = lastIndex(tidy, BAD_DAY);

  if (bad > good) {
    const whoElse = find.whoElse(message);
    const details = {
      wish: find.wishedTo(message),
      lost: find.lostThing(message),
      feeling: find.stillFeels(message),
      whoElse,
      whoElseDid: find.whatTheyDid(message),
      signOff: speaker.signOff && stop(speaker.signOff.text),
    };
    return plan(situation, details, "Something went wrong for them. The reply stays with that and skips the advice.", stories.BAD_NEWS);
  }
  if (good >= 0) {
    const news = find.goodNews(message);
    return plan(situation, { news: news && situation.manner === "formal" ? expand(news) : news }, "Good news. Let them have the moment, and don't make it about you.", stories.GOOD_NEWS_LINES);
  }
  if (BIG_STEP.test(tidy)) {
    return plan(situation, {}, "A big step, and it doesn't say if it's a happy one. The reply asks.", stories.BIG_MOMENT);
  }
  const relative = find.relativeIn(message);
  if (relative) {
    const details = { relative: relative.who, she: relative.she, woman: relative.woman };
    const lines = relative.past ? stories.FAMILY_MEMORY : stories.FAMILY_NOW;
    return plan(situation, details, `They're telling you about ${relative.who.replace(/^your/, "their")}, not asking for anything.`, lines);
  }
  const since = find.sinceYear(message);
  if (since) return plan(situation, { since }, "A story, not a question. A line back is enough.", stories.LONG_SERVICE);
  if (STILL_GOING.test(tidy)) return plan(situation, {}, "Their story isn't finished, so the reply asks.", stories.UNFINISHED_STORY, stories.THEIR_STORY);
  return plan(situation, { howLong: find.howLong(message) }, "Their own story. A line back is enough.", stories.THEIR_STORY);
}

/* ---------------------------- Jokes and friends ------------------------ */

function planJoke(situation: Situation): Plan {
  const { message, reel } = situation;
  const joke = find.funnyThing(message, reel);
  if (joke) return plan(situation, { joke }, "They're quoting the funny part back at you. Play along once.", stories.LAUGHED_AT_A_LINE, stories.ANY_JOKE);
  const note = "They're joking. One line back is enough.";
  if (find.caughtDoing(message)) return plan(situation, {}, note, stories.CAUGHT, stories.ANY_JOKE);
  if (find.feelsAttacked(message)) return plan(situation, {}, note, stories.FELT_SEEN, stories.ANY_JOKE);
  const relative = find.relativeIn(message);
  if (relative && !relative.past) return plan(situation, { relative: relative.who }, note, stories.FAMILY_NOW, stories.ANY_JOKE);
  const mine = find.ownThing(message);
  return plan(situation, { mine }, note, ...(mine ? [stories.LAUGHED_AT_THEMSELVES] : []), stories.ANY_JOKE);
}

function planTag(situation: Situation, creatorHandle: string): Plan {
  const { message } = situation;
  const friends = message.handles.filter((handle) => handle.toLowerCase() !== creatorHandle.toLowerCase());
  const when = find.planned(message);
  const details = { friend: `@${friends[0] ?? "you"}`, when, whenCapital: when && when.replace(/^on /, "") };
  const note = "They're talking to each other. A hello is plenty, and no reply is fine too.";
  if (friends.length > 1) return plan(situation, details, note, stories.BROUGHT_EVERYONE);
  return plan(situation, details, note, ...(find.asksFriend(message) ? [stories.ASKED_A_FRIEND] : []), stories.BROUGHT_A_FRIEND);
}

/* ---------------------------- Requests --------------------------------- */

const ASKS_FOR_MORE = /\bpart (?:2|two|ii|3|three)\b|\blonger (?:version|video)\b|\bsequel\b|\bfull (?:tutorial|version|video)\b/;

function planRequest(situation: Situation): Plan {
  const { message, reel, speaker } = situation;
  const access = find.accessAsk(message);
  if (access) return plan(situation, { access }, "A small thing that lets more people in. Only say yes if you'll do it.", asks.WANTS_TO_GET_IN);

  const stuff = find.wantedFile(message);
  if (stuff) {
    const method = reel && /\b(?:recipe|ingredients|measurements|list)\b/.test(stuff) ? methodIn(reel) : null;
    const landing = speaker.landings.at(-1)?.text;
    const slot = `[where to find ${stuff}]`;
    const note = method
      ? "Taken straight from the reel. Add anything you left out."
      : `Decide if you're happy to share it, and where, before you fill in ${slot}.`;
    const { pool } = plan(situation, { stuff, slot, answer: method, landing: landing && stop(landing) }, note, asks.WANTS_THE_THING);
    return { pool: pool && method ? { ...pool, fact: method } : pool, note };
  }
  if (has(message, ASKS_FOR_MORE)) {
    const third = has(message, /\bpart (?:3|three)\b/);
    return plan(situation, { part: third ? "part three" : "part two" }, "They want more of this one. Good sign for a follow-up.", asks.WANTS_PART_TWO);
  }

  const wanted = find.wantedPost(message);
  if (!wanted && has(message, /\bmore\b/)) return plan(situation, {}, "They want more like this. Nothing to promise.", asks.WANTS_MORE);
  return plan(situation, { wanted }, "This says yes without a date. If it's really a no, say no.", asks.WANTS_A_POST);
}

/* ---------------------------- Disagreement ----------------------------- */

/** What is true about their side, the most particular thing first. */
function grantsFor({ message, manner }: Situation): { grants: string[]; trade: string | null } {
  const trade = find.theirTrade(message);
  const run = find.theirRun(message);
  const exception = find.theirException(message);
  const details = { trade, run, exception };
  const specific = [
    trade ? disagree.GRANTS_THEIR_TRADE : null,
    run ? disagree.GRANTS_THEIR_RUN : null,
    exception ? disagree.GRANTS_THE_EXCEPTION : null,
    find.sharesWorry(message) ? disagree.GRANTS_IT_IS_NOT_FOR_ALL : null,
  ].flatMap((lines) => (lines ? fillLines(lines[manner], details) : []));
  return { grants: [...specific, ...disagree.GRANTS_ANYTHING[manner]], trade };
}

function planPushback(situation: Situation): Plan {
  const { message, reel, manner } = situation;
  const { grants, trade } = grantsFor(situation);
  const evidence = reel && evidenceFor(reel, message.tidy);
  const details: Details = {
    grant: grants[0],
    grant2: grants[1],
    evidence: evidence?.text,
    evidenceLower: evidence && decapitalize(evidence.text),
  };

  if (trade) {
    return plan(situation, details, `They say they're ${trade}. If they're right, the reel may need a correction.`, disagree.ASKS_THE_EXPERT, disagree.HOLDS_LIGHTLY);
  }
  if (find.asksSource(message)) {
    const slot = "[where you got this from]";
    const tested = evidence?.tested ? details : { ...details, evidence: null };
    return plan(
      situation,
      { ...tested, slot, grant: disagree.GRANTS_THE_QUESTION[manner][0] },
      evidence?.tested ? "Your source is your own test, so the reply says so." : `If there's a source, name it in ${slot}. If it was your own test, say that.`,
      disagree.SHOWS_THE_SOURCE,
    );
  }
  if (evidence) {
    const lines = evidence.tested ? disagree.HOLDS_WHAT_THEY_SAW : disagree.HOLDS_WHAT_THEY_SAID;
    return plan(situation, details, `Grants their side, then holds what you said: "${unstop(evidence.line)}".`, lines, disagree.HOLDS_LIGHTLY);
  }
  return plan(situation, details, "The reel doesn't answer this one, so the reply doesn't pretend it does.", disagree.HOLDS_LIGHTLY);
}

/* ---------------------------- Complaints ------------------------------- */

function planCriticism(situation: Situation): Plan {
  const { message, reading, gist } = situation;
  if (reading.hostile) {
    return {
      ...plan(situation, {}, "Aimed at you, not at the reel. Not answering is a good answer too.", disagree.HOSTILE_TO_THEM),
      advice: "your-call",
    };
  }
  const likedIt = reading.also.includes("praise") || message.emoji.warm;
  const details: Details = {
    thanks: likedIt ? "Thank you." : null,
    gist,
    gistLower: gist && decapitalize(gist),
    blocker: find.getsInTheWay(message),
  };
  const kindly = likedIt ? "They like the reel and had one note." : "A complaint about the reel, not about you.";

  switch (reading.complaint) {
    case "pace":
      return plan(situation, details, `${kindly} The reply takes the note.`, has(message, /\b(?:slow|slowly|speed)\b/) && !has(message, /\bslow down\b|\bfast\b/) ? disagree.TOO_SLOW : disagree.TOO_FAST);
    case "sound":
      return plan(situation, { ...details, blocker: details.blocker ?? "the sound" }, `${kindly} They may have missed what you said, so tell them.`, disagree.COULD_NOT_HEAR);
    case "screen":
      return plan(situation, { ...details, blocker: details.blocker ?? "the picture" }, `${kindly} Easy to fix next time.`, disagree.COULD_NOT_SEE);
    case "length":
      return plan(situation, details, "They wanted it shorter, so the reply is.", disagree.WENT_ON_TOO_LONG);
    case "missing":
      return planMissing(situation, details);
    case "honesty":
      return planHonesty(situation, details);
    case "style":
      return planStyle(situation, details);
    default:
      return has(message, /\b(?:nobody|no one|who) asked\b/)
        ? plan(situation, details, "Nothing to argue with. A light line, or leave it.", disagree.NOBODY_ASKED)
        : { ...plan(situation, details, "There's nothing in here to act on, so leaving it is fine too.", disagree.NOT_FOR_THEM), advice: "your-call" };
  }
}

function planMissing(situation: Situation, details: Details): Plan {
  if (has(situation.message, /\b(?:answer|reply|respond)\w*\b.{0,20}\b(?:comments?|questions?|anyone|dms?|messages?)\b/)) {
    return plan(situation, details, "They asked something before and heard nothing. Worth finding it.", disagree.NEVER_ANSWERS);
  }
  const leftOut = find.leftOut(situation.message);
  if (!leftOut) return plan(situation, details, "It didn't land for them. The reply asks which part.", disagree.DID_NOT_FOLLOW);
  const slot = `[${leftOut.replace(/^the most important step$/, "the step you skipped")}]`;
  return plan(situation, { ...details, leftOut, slot }, `If ${leftOut} is in the reel, tell them where. If it isn't, fill in ${slot}.`, disagree.LEFT_SOMETHING_OUT);
}

function planHonesty(situation: Situation, details: Details): Plan {
  const { message } = situation;
  if (has(message, /\b(?:ads?|adverts?|sponsored|gifted|paid|pay|sell(?:ing)?|sellout|sales pitch|plug|promo\w*|shill\w*|money grab|cash grab)\b/)) {
    const slot = "[whether any of it was paid or gifted]";
    return {
      ...plan(situation, { ...details, slot }, "Only the truth works here. If any of it was paid or gifted, say so and label the post as a paid partnership.", disagree.SAYS_IF_PAID),
      advice: "your-call",
    };
  }
  if (has(message, /\b(?:not your (?:idea|video)|credit|copied|stole\w*)\b/)) {
    const slot = "[who the idea came from]";
    return {
      ...plan(situation, { ...details, slot }, "If the idea came from somebody else, name them here and in the caption.", disagree.GIVES_CREDIT),
      advice: "your-call",
    };
  }
  if (has(message, /\boriginal\b/)) return plan(situation, details, "A jab, not a question. A light line, or leave it.", disagree.NOT_FOR_THEM);
  return plan(situation, details, "They expected something else. Worth a look at the title.", disagree.PROMISED_TOO_MUCH);
}

function planStyle(situation: Situation, details: Details): Plan {
  const { message } = situation;
  const overused = find.overusedWord(message);
  if (overused) return plan(situation, { ...details, overused }, "Harmless, and probably true. Laugh at it with them.", disagree.SAYS_A_WORD_TOO_MUCH);
  if (has(message, /\b(?:shout\w*|yell\w*|scream\w*)\b/)) return plan(situation, details, "A fair note on the volume, not on you.", disagree.TOO_LOUD);
  if (has(message, /\b(?:unfollow\w*|unsubscrib\w*)\b/)) return plan(situation, details, "They're going. Be kind about it, or say nothing.", disagree.LEAVING);
  if (has(message, /\b(?:again|already|times|repost\w*|recycled|running out of ideas|same (?:video|joke|content|tip|thing))\b/)) {
    return plan(situation, details, "They've seen this one from you before. Ask what's missing instead.", disagree.SEEN_IT_BEFORE);
  }
  if (has(message, /\b(?:old videos|used to be|the same|repetitive|downhill|miss your)\b/)) {
    return plan(situation, details, "A long-time viewer telling you what they liked. Worth asking for more.", disagree.MISSES_THE_OLD_ONES);
  }
  return plan(situation, details, "Taste, mostly. The reply asks what they'd rather see.", disagree.NOT_FOR_THEM);
}

/* ---------------------------- Care, spam and the rest ------------------ */

export function planCare(message: Message, reading: Pick<CommentReading, "sensitive" | "confidence"> & { orElse?: string | null }, manner: Manner): Plan {
  // A rule names the trouble. Without one there is only a feeling that something is wrong.
  const hunch = reading.confidence === "high" ? undefined : { mayBeJoking: reading.orElse === "joke" };
  const kind = careKindOf(reading.sensitive ?? "health", message, hunch);
  const { lines, note, second } = CARE[kind];
  const own = fillLines(lines, { person: find.closePerson(message) });
  return { pool: { own: manner === "formal" ? own.map(expand) : own, spare: [] }, note, advice: "your-call", onlyOne: !second };
}

function planOther(situation: Situation): Plan {
  const { message } = situation;
  const from = find.sayingHiFrom(message);
  if (from) return plan(situation, { from }, "Just saying hello. Say it back.", stories.HELLO_FROM);
  const place = /^(first|second|third|1st|2nd|3rd|4th|5th)\b/.exec(message.tidy)?.[1];
  if (place && message.tidy.length < 14) return plan(situation, { place }, "Nothing to answer. Play along, or leave it.", stories.CAME_FIRST);
  if (has(message, /^(?:hi+|hello+|hey+|hiya|morning|good (?:morning|evening|afternoon))\b/)) return plan(situation, {}, "Just saying hello. Say it back.", stories.SAID_HELLO);
  if (BOOKMARKING.test(message.tidy)) {
    return plan(situation, {}, "They're leaving themselves a bookmark. Reply only if you feel like it.", stories.LEAVING_A_MARKER);
  }
  if (/^\s*[\u{1F914}\u{1F9D0}\u{1F440}\s]+$/u.test(message.typed) || has(message, /^hm+\b[.? ]*$/)) {
    return plan(situation, {}, "They haven't said what they think yet. The reply asks.", stories.THINKING_ABOUT_IT);
  }
  if (message.language) return { pool: null, note: `Written in ${message.language}, and it isn't clear what they want. Read it with a translator you trust before you decide.` };
  return { pool: null, note: "Nothing here to answer.", advice: "leave" };
}

const PLANNERS: Readonly<Record<Exclude<CommentIntent, "spam" | "sensitive" | "tag">, (situation: Situation) => Plan>> = {
  question: planAnswer,
  request: planRequest,
  praise: planPraise,
  story: planStory,
  joke: planJoke,
  pushback: planPushback,
  criticism: planCriticism,
  other: planOther,
};

const CALLED: Readonly<Record<CommentIntent, string>> = {
  question: "a question", request: "a request", praise: "praise", story: "their own story", joke: "a joke", tag: "a note to a friend",
  pushback: "pushback", criticism: "a complaint", sensitive: "something serious", spam: "spam", other: "nothing in particular",
};

const FRIENDLY = new Set<CommentIntent>(["praise", "joke", "story"]);

/** Not sure how they mean it, so the draft suits either reading and a person decides. */
function hedge({ reading, manner }: Situation, { pool, note, ...plan }: Plan): Plan {
  if (!pool) return { pool, note, ...plan };
  const { intent, orElse } = reading;
  const either = orElse ? `${CALLED[intent]} or ${CALLED[orElse]}` : CALLED[intent];
  // A light line is fine for a joke or for praise. It isn't if this turns out to be a complaint.
  const isSafe = FRIENDLY.has(intent) && (orElse === null || FRIENDLY.has(orElse));
  return {
    ...plan,
    pool: isSafe ? pool : { ...pool, own: [...stories.EITHER_READING[manner], ...pool.own] },
    note: `Hard to tell how they mean this. It could be ${either}, so read it yourself first.`,
    advice: "your-call",
  };
}

export function planReply(situation: Situation, creatorHandle: string): Plan {
  const plan = planFor(situation, creatorHandle);
  const isGuess = situation.reading.confidence === "low" && situation.reading.intent !== "other";
  return isGuess ? hedge(situation, plan) : plan;
}

function planFor(situation: Situation, creatorHandle: string): Plan {
  const { reading, message } = situation;
  if (reading.intent === "spam") {
    const [flag] = reading.flags;
    return { pool: null, note: `${flag ?? "Reads like spam"}. Don't reply and don't click. Report it yourself if you want to.`, advice: "leave" };
  }
  if (reading.intent === "sensitive") return planCare(message, reading, situation.manner);
  if (reading.intent === "tag") return planTag(situation, creatorHandle);
  return PLANNERS[reading.intent](situation);
}

