import type { Speaker } from "../../brief/speaker";
import { isVerb, verbForm } from "../../brief/verbs";
import { capitalize } from "../../text";
import type { DmIntent, ReplyAdvice, VoiceProfile } from "../../types";
import { planAnswer } from "../comment-replies/answer";
import * as find from "../comment-replies/details";
import { fillLine, poolOf, type Details, type Lines, type Manner, type Pool } from "../comment-replies/manner";
import type { Message } from "../comment-replies/message";
import { readQuestion } from "../comment-replies/questions";
import { readReel, type Reel } from "../comment-replies/reel";
import { echo, said, slot, toYou } from "../comment-replies/wording";
import { planCare } from "../comment-replies/write";
import type { DmReading } from "./classify";
import { cautionsIn, dealChecklist, readOffer, type OfferKind } from "./deal";
import * as lines from "./lines";

export interface DmSituation {
  message: Message;
  reading: DmReading;
  from: string;
  /** The creator's own quotes, in case the answer is something they've said. */
  quotes: Reel | null;
  manner: Manner;
  speaker: Speaker;
}

export interface DmPlan {
  /** Null when no reply is the better reply. */
  pool: Pool | null;
  note: string;
  checklist: string[];
  redFlags: string[];
  advice?: ReplyAdvice;
  onlyOne?: boolean;
}

/** Everything the profile quotes, so "how often do you water?" can be answered with what they said. */
export function quotesFrom(voice: VoiceProfile): Reel | null {
  const said = [
    ...voice.phrases.map((phrase) => phrase.example),
    ...voice.habits.map((habit) => habit.example),
    ...voice.facts.map((fact) => fact.quote),
    ...voice.humor.examples,
  ];
  const text = [...new Set(said.map((quote) => quote.trim()).filter(Boolean))].join("\n");
  return text ? readReel({ title: voice.niche.label, text }) : null;
}

/* ---------------------------- Who wrote it ----------------------------- */

const NOT_A_NAME = /^(?:The|A|An|We|I|You|Our|My|Your|So|Just|Not|Very|Really|Looking|Writing|Reaching|Interested|Here|Sorry|Hoping|New|From|Also|Still|Trying|Dr|Mr|Mrs|Instagram|Meta|Hello|Hi|Hey|Is|It|This|That)$/;

/** "Priya", from "Hi, I'm Priya from Oat Press" or "Tom from Harbour Coffee here". */
function senderName(message: Message): string | null {
  const name =
    /\b(?:I'm|I am|i'm|my name is|My name is|My name's|It's|it's|this is|This is) (\p{Lu}\p{Ll}{1,14})(?=,| from\b| at\b| and\b| here\b|\.|!|$)/u.exec(message.typed)?.[1] ??
    /(?:^|[.!?,] )(\p{Lu}\p{Ll}{1,14}) (?:from|at) [\p{Lu}][^.!?]{1,40}? here\b/u.exec(message.typed)?.[1] ??
    /\n(\p{Lu}\p{Ll}{1,14})\s*$/u.exec(message.typed)?.[1];
  return name && !NOT_A_NAME.test(name) ? name : null;
}

function greetings(message: Message): Details {
  const name = senderName(message);
  return { hi: name ? `hi ${name}` : "hi", hello: name ? `hello ${name}` : "hello" };
}

/* ---------------------------- Offers ----------------------------------- */

const OFFER_LINES: Readonly<Record<OfferKind, Lines>> = {
  brand: lines.BRAND,
  creator: lines.FELLOW_CREATOR,
  press: lines.PRESS_AND_EVENTS,
  footage: lines.WANTS_THE_FOOTAGE,
  agency: lines.WANTS_TO_REPRESENT,
};

const OFFER_NOTES: Readonly<Record<OfferKind, string>> = {
  brand: "This says thank you and asks what you need to know. It doesn't agree to anything.",
  creator: "Another creator with an idea. This asks how it would work and leaves you free to say no.",
  press: "Somebody wants your time, not your page. This asks for the date and the questions first.",
  footage: "They want to use something you made. This asks for the terms before you agree.",
  agency: "They'd like to represent you. This asks the questions worth asking before a call.",
};

/** Tidies the gap an empty detail leaves behind: "Hi.  Before" is "Hi. Before". */
const closeGaps = (pool: Pool): Pool => {
  const tidy = (text: string) => text.replace(/ {2,}/g, " ").trim();
  return { ...pool, own: pool.own.map(tidy), spare: pool.spare.map(tidy) };
};

function planOffer({ message, manner }: DmSituation): DmPlan {
  const offer = readOffer(message, manner);
  const wording = (who: Manner): Details => {
    const { gift, giftOnly, asks } = readOffer(message, who);
    const remark = giftOnly && gift ? fillLine(lines.GIFT_IS_NOT_A_FEE[who][0]!, { thing: gift }) : null;
    return { ...greetings(message), asks, asksCapital: asks, gift: remark ?? " " };
  };
  return {
    pool: { ...closeGaps(poolOf(manner, wording, OFFER_LINES[offer.kind])), fact: offer.asks },
    note: OFFER_NOTES[offer.kind],
    checklist: dealChecklist(offer.kind),
    redFlags: cautionsIn(message, offer),
    advice: "your-call",
  };
}

/* ---------------------------- People who want to buy ------------------- */

const EVENT = /\b(?:wedding|married|party|birthday|\w+(?:st|nd|rd|th)\b.{0,20}\bpeople|talk at|speak at|speaker|conference|school|lunch and learn|event|table for|private (?:class|session|dinner)|cater\w*|hen do|festival)\b/;
const PRODUCT = /\b(?:presets?|prints?|mugs?|templates?|books?|guide|merch|planner|quilts?|jumpers?|candles?|gift|vouchers?|ship|postage|in stock|sold out|size \d+|download|recipe book|biscuits|cards?)\b/;
const MADE_TO_ORDER = /\b(?:commission|logo|portrait|mural|cake|menu|custom|bespoke|branding|business cards?|illustrat\w+|paint my|draw my|design (?:a|an|my|our|us)|website|cv|made to order|invitations?)\b/;
const SLOT = /\b(?:slots?|appointments?|full set|book (?:me )?in|fit (?:me|us|her|him) in|squeeze (?:me|us|her|him) in|openings?)\b/;
const PLACE = /\b(?:course|class|classes|workshop|spaces?|places?|waitlist|waiting list|sign up|enrol|lessons?|retreat|membership|trip|tour|beginner|teach\w*)\b/;
const JOB = /\b(?:consult\w*|help|fix\w*|set(?:ting)? (?:\w+ )?up|sort (?:out|our|my)|advice|audits?|manage|hire|services?|freelance\w*|someone (?:to|who)|somebody (?:to|who)|projects?|clients?)\b/;
const PRICE = /\b(?:how much|price|prices|pricing|price list|cost|costs|fees?|charge|rates|quote|discount)\b/;

/** "Do you do consulting?" becomes a gap that names the thing: "[whether you do consulting]". */
function leadSlot(message: Message, from: string): string {
  const question = readQuestion(message, from);
  const usable = question.kind !== "unclear" && !question.slot.startsWith("[your answer to");
  return usable ? question.slot : slot("whether you can take this on, and what it costs");
}

/** "setting up AI tools", from "we want someone to set up AI tools for us". */
function needIn(message: Message): string | null {
  const match = /\b(?:want|need|looking for|find|after) (?:someone|somebody|a person|help)(?: who can| to| with)? (.+?)(?= for (?:us|me|my|our)\b|[.!?,\n]| and (?:we|i)\b|$)/.exec(message.tidy);
  if (!match?.[1]) return null;
  const start = match.index + match[0].lastIndexOf(match[1]);
  const [first = "", ...rest] = said(message, start, start + match[1].length).split(" ");
  const doing = isVerb(first, "base") ? verbForm(first, "ing") : isVerb(first, "ing") ? first : null;
  const yours = doing && rest.length > 0 ? toYou([doing, ...rest].join(" ")) : null;
  return yours && echo(yours, 7);
}

/** What a line asks for, and how to tell they've already said. */
const ALREADY_SAID: readonly (readonly [asks: RegExp, said: RegExp])[] = [
  [/\bhow many\b/i, /\b(?:\d+|two|three|four|five|six|eight|ten|twelve|twenty|thirty|forty|fifty) (?:of us|people|guests|kids|adults|friends)\b/],
  [/\bwhen(?:'s| is| do| would| were)\b|\bwhich day\b|\bdeadline\b/i, /\b(?:before|by) the \d|\b(?:by|on|in|for|next|this|before) (?:the )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|autumn|winter|week|month|weekend|christmas)\b|\basap\b|\btomorrow\b/],
  [/\bwhere (?:is it|will it)\b|\bwhere is it happening\b/i, /\b(?:at|in) (?:our|my|the) (?:school|office|house|garden|hall|church|barn|cafe|studio|village)\b/],
  [/\bis it (?:for you|a gift|a present)\b|\bfor you or a present\b|\bsomething special\b/i, /\b(?:gift|present|for my|birthday|wedding|party|anniversary)\b/],
  [/\bjust you\b|\bonly (?:be )?you\b|\bjust for you\b|\bbe only you\b/i, /\b(?:for (?:my|our) \w+|we|us|my (?:son|daughter|mum|mom|dad|husband|wife|partner|friend|sister|brother))\b/],
  [/\bdone (?:one|anything)\b|\bbeen before\b/i, /\bbeginner\b|\bnever (?:done|been|tried)\b|\bfirst time\b/],
];

function withoutAskingAgain(pool: Pool, tidy: string): Pool {
  const known = ALREADY_SAID.filter(([, said]) => said.test(tidy)).map(([asks]) => asks);
  const isNew = (line: string) => !known.some((asks) => asks.test(line));
  const own = pool.own.filter(isNew);
  return { ...pool, own: own.length > 0 ? own : pool.own, spare: pool.spare.filter(isNew) };
}

function planLead(situation: DmSituation): DmPlan {
  const { message, manner, from } = situation;
  const { tidy } = message;
  const banks: [RegExp, Lines][] = [
    [SLOT, lines.WANTS_A_SLOT],
    [MADE_TO_ORDER, lines.WANTS_SOMETHING_MADE],
    [EVENT, lines.WANTS_A_DATE],
    [PLACE, lines.WANTS_A_PLACE],
    [PRODUCT, lines.WANTS_TO_BUY],
    [PRICE, lines.WANTS_A_PRICE],
    [JOB, lines.WANTS_HELP],
  ];
  const bank = banks.find(([test]) => test.test(tidy))?.[1] ?? lines.WANTS_TO_KNOW_MORE;
  const gap = leadSlot(message, from);
  const pool = poolOf(manner, { ...greetings(message), slot: gap, need: needIn(message) }, bank);
  const budget = /(?:budget|around|about|up to)[^.!?]{0,20}?([$\u00A3\u20AC] ?\d[\d,.]*k?)/i.exec(message.typed)?.[1]?.replace(/[.,]$/, "");
  return {
    pool: withoutAskingAgain(pool, tidy),
    note: budget
      ? `They've told you their budget is about ${budget}. Work out if that covers it before you answer.`
      : `Someone who might pay you. Fill in ${gap} yourself, this never guesses a price or says you're free.`,
    checklist: [
      "Check you have room for it",
      budget ? `Decide what you'd do for ${budget}` : "Know your price before you answer, they'll ask next",
      "Decide if it's work you want",
    ],
    redFlags: [],
  };
}

/* ---------------------------- Something went wrong --------------------- */

interface Trouble {
  test: RegExp;
  lines: Lines;
  slot: string;
  checklist: string[];
  /** For when nothing has gone wrong. */
  note?: string;
}

const TROUBLES: readonly Trouble[] = [
  {
    test: /\b(?:move|change|reschedule|rebook|rearrange|swap|postpone) (?:my|our|the) (?:\w+ )?(?:appointment|booking|slot|session|lesson|call|class|place)\b|\bcan't make (?:it|my|our|the)\b/,
    lines: lines.WANTS_ANOTHER_DAY,
    slot: "[the other times you have]",
    checklist: ["Look at your diary before you offer anything", "Check if your terms say anything about late changes"],
    note: "Nothing has gone wrong, they need another day. Fill in [the other times you have] from your own diary.",
  },
  {
    test: /\bwaiting room\b|\b(?:class|call|session|workshop|lesson|webinar) (?:has |was |had )?(?:started|starts|begun|began|is on)\b|\bnobody(?:'s| is| has) (?:here|joined|let)\b/,
    lines: lines.WAITING_RIGHT_NOW,
    slot: "[the link, or what to do now]",
    checklist: ["Answer this one first, they're waiting now", "If the session is over, decide what you'll offer before you write back"],
  },
  {
    test: /\bcancel|\bunsubscribe\b|\bend my (?:membership|subscription)\b/,
    lines: lines.WANTS_OUT,
    slot: "[how to cancel, or that you've done it]",
    checklist: ["Cancel it, or find out how they can", "Check if anything is owed either way"],
  },
  {
    test: /\bcharged\b|\bovercharged\b|\bpaid twice\b|\brenewed\b/,
    lines: lines.WAS_CHARGED_WRONG,
    slot: "[what happens with the extra payment]",
    checklist: ["Find the payments before you reply", "Decide what you'll do about the extra one, and only say it once it's true"],
  },
  {
    test: /\brefund\b.{0,60}\b(?:when|still|yet|come through|days|weeks|waiting|no sign|where)\b|\b(?:when|where|still|no sign of|waiting for)\b.{0,40}\brefund\b/,
    lines: lines.REFUND_IS_LATE,
    slot: "[when the refund went out]",
    checklist: ["Check if the refund really went out", "Tell them the date it left, not the date you hope it lands"],
  },
  {
    test: /\brefund\b|\bmoney back\b|\bdisappointed\b|\bisn't what i expected\b|\bnot what i expected\b/,
    lines: lines.WANTS_MONEY_BACK,
    slot: "[what your refund policy is]",
    checklist: ["Find their order", "Check what you promised when they bought it", "Decide before you reply, and don't promise a refund you haven't agreed"],
  },
  {
    test: /\b(?:broken|broke|smashed|damaged|leaked|snapped|pieces|wrong (?:size|item|colour|color|one)|missing|someone else's|too small|too big|there's only|incomplete|half of it)\b/,
    lines: lines.CAME_BROKEN,
    slot: "[what you'll do about it]",
    checklist: ["Find their order", "Decide if you'll replace it, refund it or fix it", "Ask for a photo if you need one"],
  },
  {
    test: /\b(?:log ?in|access|password|download|link|open|load|won't play|crash\w*|blank|file|pdf|corrupted|expired|recogni[sz]ed|zoom|code)\b/,
    lines: lines.CANNOT_GET_IN,
    slot: "[what they should try next]",
    checklist: ["Test the link or the login yourself first", "Have another way to send it ready"],
  },
  {
    test: /\b(?:arrived?|waiting|parcel|delivery|delivered|order(?:ed)?|processing|dispatched|tracking|shipped|on its way|never (?:got|received)|hasn't|haven't (?:received|got|had))\b/,
    lines: lines.HAS_NOT_ARRIVED,
    slot: "[what happens next]",
    checklist: ["Look up the tracking before you reply", "Decide what you'll do if it's lost", "Don't give a delivery date you can't be sure of"],
  },
];

const ANY_TROUBLE: Omit<Trouble, "test"> = {
  lines: lines.NEEDS_FIXING,
  slot: "[what happens next]",
  checklist: ["Find out what went wrong first", "Decide what you'll do about it before you reply"],
};

function planTrouble({ message, manner }: DmSituation): DmPlan {
  const trouble = TROUBLES.find((item) => item.test.test(message.tidy)) ?? ANY_TROUBLE;
  const order = /\border (?:number |no\.? ?|#)?(\d{3,})\b/i.exec(message.typed)?.[1];
  return {
    pool: poolOf(manner, { slot: trouble.slot, ref: order ? `order ${order}` : "the payments" }, trouble.lines),
    note: trouble.note ?? `They paid you, or they will. This says sorry once and says what happens next. Fill in ${trouble.slot} with something you've decided.`,
    checklist: trouble.checklist,
    redFlags: [],
  };
}

/* ---------------------------- Kindness --------------------------------- */

const HARD_TIME = /\b(?:got me through|helped me through|(?:horrible|awful|hard|rough|worst|difficult|tough) (?:winter|year|week|month|time|day|night|few)|felt less alone|feel less alone|recovery|newborn|kept me company|at \d ?am|dark (?:time|place))\b/;

/** "You're fishing again" is guesswork. "You got back into fishing with your grandson" is what they said. */
function gotBackInto(message: Message): string | null {
  const match = /\bgot me (back into|into|through|out of) ([^.!?,\n]+)/.exec(message.tidy);
  if (!match || match[1] === "through") return null;
  const start = match.index + match[0].lastIndexOf(match[2]!);
  const what = toYou(said(message, start, start + match[2]!.length));
  const short = what && echo(what, 7);
  return short ? `You got ${match[1]} ${short}` : null;
}

/** "You did the knot", from "I did the knot!!! took me an hour". */
function theyDidIt(message: Message): string | null {
  const match = /(?:^|[.!?,] ?)(i (?:finally |actually )?(?:did|made|finished|nailed|built|cooked|baked|sewed|planted|tried) (?:the|your|my first) [^.!?,\n]+)/.exec(message.tidy);
  if (!match) return null;
  const start = match.index + match[0].lastIndexOf(match[1]!);
  // "I made your soup" is their own cooking, so "your" is the creator's here.
  const words = said(message, start, start + match[1]!.length).replace(/\byour\b/gi, "the").replace(/ (?:and|but|so|for|with)\b.*$/i, "");
  const yours = toYou(words);
  return yours && capitalize(echo(yours, 7) ?? "") || null;
}

/** "You finally posted something after 8 months", from "your reel is the reason I finally…". */
function creditedTo(message: Message): string | null {
  const match = /\b(?:the reason (?:that |why )?|because of (?:you|your \w+),? |thanks to (?:you|your \w+),? )(i [^.!?\n]+)/.exec(message.tidy);
  if (!match?.[1]) return null;
  const start = match.index + match[0].lastIndexOf(match[1]);
  const yours = toYou(said(message, start, start + match[1].length).replace(/ (?:thank you|thanks).*$/i, ""));
  return yours && !/\b(?:love|like|follow|watch)\b/.test(yours) ? capitalize(echo(yours, 10) ?? "") || null : null;
}

function planFan({ message, manner }: DmSituation): DmPlan {
  const news = creditedTo(message) ?? gotBackInto(message) ?? theyDidIt(message) ?? find.goodNews(message);
  const relative = find.relativeIn(message);
  const details: Details = { news, newsLower: news && news.charAt(0).toLowerCase() + news.slice(1), relative: relative?.who };
  const bank = /\bno need to (?:reply|respond|answer)\b|\bdon't (?:need|have) to (?:reply|respond|answer)\b/.test(message.tidy)
    ? lines.SAID_NO_NEED_TO_REPLY
    : HARD_TIME.test(message.tidy)
      ? lines.HELPED_THROUGH_IT
      : news
        ? lines.TOLD_GOOD_NEWS
        : relative && /\b(?:laugh\w*|smile\w*|loves?|enjoy\w*|watch\w*)\b/.test(message.tidy)
          ? lines.MADE_SOMEONE_LAUGH
          : null;
  return {
    pool: poolOf(manner, details, ...(bank ? [bank] : []), lines.KIND_MESSAGE),
    note: "They want nothing from you. Say thank you and stop there, no links and no offers.",
    checklist: [],
    redFlags: [],
  };
}

/* ---------------------------- The rest --------------------------------- */

function planDmQuestion({ message, reading, from, quotes, manner, speaker }: DmSituation): DmPlan {
  const { pool, note } = planAnswer({
    message,
    reading: {
      intent: "question",
      confidence: reading.confidence,
      signals: reading.signals,
      also: /\b(?:love|clean|great|amazing|brilliant|thank)\b/.test(message.tidy) ? ["praise"] : [],
      orElse: null,
      sensitive: null,
      complaint: null,
      hostile: false,
      flags: [],
    },
    author: from,
    reel: quotes,
    source: "profile",
    manner,
    speaker,
    advice: null,
    gist: null,
  });
  return { pool, note, checklist: [], redFlags: [] };
}

function planOther({ message, manner }: DmSituation): DmPlan {
  const done = { checklist: [], redFlags: [] };
  const { tidy } = message;
  if (/\bwrong (?:person|chat|number)\b|\bwasn't for you\b|\bdidn't mean to\b/.test(tidy)) {
    return { ...done, pool: poolOf(manner, {}, lines.WRONG_PERSON), note: "Not meant for you. A line back is polite, and no reply is fine." };
  }
  if (/\b(?:get|see|read) my (?:last )?(?:message|email|dm)\b|\bsent you\b|\bfollowing up\b/.test(tidy)) {
    return { ...done, pool: poolOf(manner, {}, lines.LOOKS_FOR_IT), note: "They're chasing something. Look for it before you use this." };
  }
  const saidNothing = !/\p{L}/u.test(message.typed) ? !/\u{1F44B}/u.test(message.typed) : /^(?:ok|okay|thanks|yes|no|lol|haha\w*|sent|seen|done|cool|great)\W*$/.test(tidy);
  if (saidNothing) return { ...done, pool: null, note: "Nothing here to answer.", advice: "leave" };
  return { ...done, pool: poolOf(manner, {}, lines.ASKS_WHAT_THEY_NEED), note: "They haven't said what they want yet, so this asks." };
}

const SPAM_CHECKLIST = [
  "Don't click the link, open the file or send a code",
  "If you're worried about your account, open the app yourself and look there",
];

/** "One thing, and another." Each flag is its own point, once. */
const tidyFlags = (flags: readonly string[]) => [...new Set(flags)].slice(0, 5);

const CALLED: Readonly<Record<DmIntent, string>> = {
  collab: "an offer to work together", lead: "someone who wants to hire you", question: "a question", support: "a customer with a problem",
  fan: "a kind message", sensitive: "something serious", spam: "spam", other: "nothing in particular",
};

export function planDm(situation: DmSituation): DmPlan {
  const { reading } = situation;
  const plan = planFor(situation);
  if (reading.confidence !== "low" || !plan.pool || reading.intent === "other") return plan;
  const either = reading.orElse ? `${CALLED[reading.intent]} or ${CALLED[reading.orElse]}` : CALLED[reading.intent];
  return { ...plan, advice: "your-call", note: `Hard to tell what they want. It could be ${either}, so read it yourself first.` };
}

function planFor(situation: DmSituation): DmPlan {
  const { message, reading, manner } = situation;
  switch (reading.intent) {
    case "spam": {
      const flags = tidyFlags(reading.flags);
      return { pool: null, note: "Don't reply, not even to say no. Any answer tells them somebody is there.", advice: "leave", checklist: SPAM_CHECKLIST, redFlags: flags.length > 0 ? flags : ["Reads like a message that was sent to thousands of people"] };
    }
    case "sensitive": {
      const { pool, note, onlyOne } = planCare(message, reading, manner);
      return { pool, note, onlyOne, advice: "your-call", checklist: ["Read it yourself and answer in your own words", "If somebody could be in danger, act on it now and don't wait for a draft"], redFlags: [] };
    }
    case "collab":
      return planOffer(situation);
    case "lead":
      return planLead(situation);
    case "support":
      return planTrouble(situation);
    case "fan":
      return planFan(situation);
    case "question":
      return planDmQuestion(situation);
    case "other":
      return planOther(situation);
  }
}
