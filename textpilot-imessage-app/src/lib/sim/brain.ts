import { at, fmtSpoken, fmtTime, HOUR, MINUTE, partOfDay, sameDay, sayDay } from "./clock";
import { CONTACTS, findContact, FLIGHT, SCENARIO_ORDER, SCENARIOS } from "./data";
import { ask, card, nextUp, offer, patch, react, remember, say, setTask } from "./kit";
import { LEAD_IN, lastSaid, names, opensWith, readDecision, readFor, readNoise, readReply, stake, type Answer, type Pass, type Said } from "./reply";
import { afterSending, answerScenario, askForReceipt, dailyBriefing, draft, dueToSend, holdTwenty, paidYet, parcelNews, runScenario, stopSending } from "./scenarios";
import {
  answerEvent, answerForgetAll, answerPeople, answerReminder, answerWaitlist, asAction, calendarCreate, calendarEdit, calendarQuery, clockAndSky, compose, dropNudge, eatOut, faq,
  faqAnswer, findEvent, fire, learn, listNudges, maths, messagePeople, recall, reminders, restoreEvent, setReminder, skipAhead, tasks, title, waitlist, type Skill,
} from "./skills";
import { capitalize, cleanForTitle, curl, isEmojiOnly, isSensitive, joinNames, normalize, pick, slug, toFact, toTitle } from "./text";
import type { Ask, ScenarioId, Step, World } from "./types";
import { parseWhen, timeOnly } from "./when";
import { applyStep, event, nudge, PHOTO_ALT } from "./world";

/*
 * Turns one incoming text into the assistant's reply. Rules only: no network,
 * no randomness, no clock but the world's own. The same world and the same text
 * always give the same steps, which is what makes shared links and tests work.
 */

export function plan(w: World, text: string, scenario?: ScenarioId): Step[] {
  const s = parse(text);

  const urgent = safety(w, s.t, text);
  if (urgent) return urgent;

  const keyword = carrierWords(w, s.t);
  if (keyword) return keyword;

  if (scenario) return settleAsks(w, runScenario(w, scenario), null);
  return respond(w, s);
}

/** Something coming due while the thread is open. */
export function ring(w: World, key: string): Step[] {
  const steps = fire(w, key);
  return steps.length ? settleAsks(w, steps, null) : [];
}

/**
 * Who a text is for, in order: the question that's open, a yes and something
 * else in one breath, a question they left earlier, a new request. Only when
 * nobody understands it does the open question get to guess, and a guess can
 * change a booking but never make one.
 */
function respond(w: World, s: Said): Step[] {
  const open = w.ask;
  let doubt: Doubt | undefined;
  if (open) {
    // "Text me “hold it”" is what they were told to say, whatever was asked since.
    const held = open.id !== "outbound" && open.id !== "receipt" && /^(?:hold it|(?:don't|do not) send it)$/.test(s.t) ? stopSending(w, s.t) : null;
    if (held) return settleAsks(w, held, null);
    // There's money in this one. Once they've talked about something else, a bare "yes" gets the question put again.
    if (open.id === "fare" && !w.asked && !names(open, s.t) && readFor(w, open, s, "now") === "yes") return settleAsks(w, resurface(open), open);
    const steps = answer(w, open, opinion(w, open, s), "now");
    if (steps) return settleAsks(w, steps, open);
    doubt = doubtful(w, open, s);
    const parts = doubt === "weak" ? null : twoThings(w, open, s);
    if (parts) return parts;
    if (doubt && (doubt === "weak" || opensWith(open, s.t))) return settleAsks(w, plainly(open, doubt), open);
  }
  for (const a of [...w.parked].reverse()) {
    const steps = answer(w, a, s, "before");
    if (steps) return settleAsks(w, steps, a);
  }
  const started = fresh(w, s);
  if (started) return settleAsks(w, started, null);
  // "Make it 8" means nothing to a text to Sam, and plenty to the table they left waiting. A yes or no is always for the open question.
  for (const a of [...w.parked].reverse()) {
    const said = stake(a) ? readFor(w, a, s, "now") : readReply(w, s);
    const steps = said === undefined || said === "asks" ? answer(w, a, s, "now") : null;
    if (steps) return settleAsks(w, steps, a);
  }
  const back = pointedAt(w, s.t);
  if (back) return settleAsks(w, resurface(back), back);
  if (open) {
    const steps = doubt ? plainly(open, doubt) : answer(w, open, s, "last");
    if (steps) return settleAsks(w, steps, open);
  }
  return settleAsks(w, [{ do: "unsure" }, ...fallback(w, s.t, s.raw)], null);
}

/* --------------------------------------------------------------- reading */

const OPENER =
  /^(?:(?:hey|hi|hello|ok|okay|yo|um+|uh+|so|and|also|oh|well|btw|alright|cool|great)\b[\s,!.]+)*(?:(?:text ?pilot|pilot)\b[\s,:!]*)?(?:(?:can|could|would|will) (?:you|u)(?: please| pls| plz)?\s+|(?:please|pls|plz|kindly)\s+|i(?:['’]?d| would) (?:like|love)(?: for)?(?: you)? to\s+|i (?:need|want) (?:you|u) to\s+|go ahead and\s+|just\s+|let(?:['’]?s| us)\s+|help me (?:to )?|do me a favou?r and\s+)*/i;

export function parse(text: string): Said {
  const clean = text.replace(/\s+/g, " ").trim();
  const strip = (s: string) => {
    const out = s.replace(OPENER, "").trim();
    // "Hey" on its own is a greeting, not an opener.
    return out && /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(out) ? out : s;
  };
  const all = normalize(clean);
  return { t: strip(all), raw: strip(clean), all, request: /\b(?:can|could) (?:you|u)\b/i.test(OPENER.exec(clean)?.[0] ?? "") };
}

/** "Would you book it?" asks what a friend would do. It isn't a request to do it. */
function opinion(w: World, a: Ask, s: Said): Said {
  if (!stake(a) || !/\bwould you\b/.test(s.all) || s.t === s.all || !wouldBeYes(w, a, s)) return s;
  return { ...s, t: `should i ${s.t}`, raw: `should I ${s.raw}`, all: `should i ${s.t}` };
}
/** A yes, but for the question mark: "send it?" */
const wouldBeYes = (w: World, a: Ask, s: Said) => readDecision(w, a, { t: s.t, raw: s.raw.replace(/[?\s]+$/, ""), all: s.t, request: true }) === "yes";

/* ------------------------------------------------- when it isn't a clear yes */

type Doubt = "weak" | "unclear" | "if";
const CONDITION = /\b(?:if|unless|only|as long as|so long as|provided|assuming|once|when|until|till|after|before|except)\b/;

function doubtful(w: World, a: Ask, s: Said): Doubt | undefined {
  if (!stake(a)) return undefined;
  const said = readFor(w, a, s, "now");
  if (said === "unclear") return CONDITION.test(s.t) ? "if" : "unclear";
  // "It just dropped." "Nice." The decision is still theirs to make, so put it as a question.
  if (said === "weak") return w.asked ? "weak" : undefined;
  return said === "asks" && wouldBeYes(w, a, s) ? "weak" : undefined;
}

/** "Book it" with only the flight waiting, or "the table, please". Close enough to ask about, not close enough to act on. */
function pointedAt(w: World, t: string): Ask | undefined {
  const bare = t.replace(/^(?:(?:ok|yes|yeah|and|now|so|back to|what about|how about|(?:let's )?(?:do|go with)) )+/, "").replace(/(?: (?:please|then|now|again|thing|one|first))+$/, "");
  return [...w.parked, ...(w.ask ? [w.ask] : [])].reverse().find((a) => {
    const at = stake(a);
    if (!at || at.act === "erase") return false;
    const thing = { table: "table|dinner|restaurant|reservation|booking", fare: "flights?|fare|tickets?|new york", receipt: "receipt|split|bill|jake", outbound: "text|message|email|draft|note" }[a.id as string];
    return (thing !== undefined && new RegExp(`^(?:the |that |my )?(?:${thing})$`).test(bare)) || (/^\w+(?: with)? (?:it|that|this)$/.test(bare) && opensWith(a, bare));
  });
}

function resurface(a: Ask): Step[] {
  const what =
    a.id === "table" ? `The table at ${a.place}` : a.id === "fare" ? "The New York flight" : a.id === "receipt" ? "The split with Jake" : a.id === "outbound" ? `The ${a.via === "email" ? "email" : "text"} to ${a.to.split(/ (?!and\b)(?=\p{Lu}\p{Ll}+$)/u)[0]}` : a.id === "event-pick" ? `“${a.title}”` : "That one";
  const [, ...rest] = plainly(a, "weak");
  if (a.id === "table" && (!a.place || a.risky)) return plainly(a, "weak");
  return [say(`${what}? ${{ table: "Want me to book it?", fare: "Want me to grab it?", "event-pick": "Want me to add it?" }[a.id as string] ?? "Want me to send it?"}`), ...rest];
}

/** Ask again, in words that only leave room for a yes or a no. */
function plainly(a: Ask, how: Doubt): Step[] {
  const act = stake(a)?.act;
  if (a.id === "table" && !a.place) return [say("Say yes and I’ll look for a table then."), ask(a), offer("Yes, look then", "Never mind")];
  if (a.id === "table" && a.risky) return [say(`${a.place} is heavy on shellfish, so I’d like to know first. Is Jake coming?`), ask(a), offer("Jake’s not coming", "Somewhere safer")];
  if (act === "erase") return [say("There’s no undo, so I need a clear yes. Forget everything?"), ask(a), offer("Yes, forget everything", "No, keep it")];
  const [verb, yes, no] = act === "book" ? ["book", "Book it", "Never mind"] : act === "buy" ? ["buy", "Grab it", "Keep watching"] : act === "send" ? ["send", "Send it", "Don’t send it"] : ["add", "Add it", "Never mind"];
  const line = {
    weak: `Want me to ${verb === "buy" ? "grab" : verb} it?`,
    unclear: `I’ll only ${verb} on a clear yes. ${verb === "send" ? "Shall I send it?" : verb === "add" ? "Add it?" : "Want it?"}`,
    if: `That’s an if, and I only ${verb} on a yes. ${verb === "send" ? "Send it as it is?" : verb === "add" ? "Add it as it is?" : "Want it as it is?"}`,
  }[how];
  return [say(line), ask(a), offer(yes, no)];
}

/* ------------------------------------------------------ two things in one text */

const JOINTS = /(?:\s*[,.;:!?]+|\s+[-–—])\s+(?:(?:and|but|then|so|also|plus)\b[\s,]+)*|\s+(?:and|but|then|so|also|plus)\s+(?:(?:and|but|then|so|also|plus)\s+)*/gi;
type Cut = { head: Said; tail: Said; but: boolean; /** Cut where they put no comma: "yes remind me". */ loose: boolean };

/** The places a text could be two. The longest first half comes first, so "yes, book it, and text Sam" isn't cut after "yes". */
function cuts(raw: string): Cut[] {
  const found = [...raw.matchAll(JOINTS)].map((m) => ({
    head: raw.slice(0, m.index) + (m[0].includes("?") ? "?" : ""), tail: raw.slice(m.index + m[0].length), but: /\bbut\b/i.test(m[0]), loose: false,
  }));
  const lead = /^(yes|yeah|yep|yup|sure|ok|okay|no|nope|nah)\s+(?=[\p{L}\p{N}])/iu.exec(raw);
  const all = [...found.reverse(), ...(lead ? [{ head: lead[1], tail: raw.slice(lead[0].length), but: false, loose: true }] : [])];
  // Nobody packs that much into one text, and a pasted page would take a while.
  return raw.length > 240 ? [] : all.slice(0, 8).filter((c) => c.head.trim() && /[\p{L}\p{N}]/u.test(c.tail)).map((c) => ({ ...c, head: parse(c.head), tail: parse(c.tail) }));
}

/** What comes before the point: "before you send it, make it shorter". */
const PREAMBLE = /^(?:before|after|while|first|actually|quick question|one (?:thing|question|more thing)|question|just checking|wait|hang on|hold on)\b/;
/** Things a booking does anyway. */
const INCLUDED = /^(?:(?:put|add) (?:it|that|this) (?:on|in|to) (?:my |the )?calendar|(?:remind|tell|text) me(?: (?:when (?:it's time|to leave|to go).*|to leave|before))?|let me know(?: when .*)?)$/;

/**
 * "Yes, but make it 8." "Book it and remind me to call Mom." "No, something
 * cheaper." A yes counts when what comes with it is a separate errand. When
 * it's a change, a question or a condition, that gets dealt with and the
 * question stays open.
 */
function twoThings(w: World, a: Ask, s: Said): Step[] | null {
  const decision = stake(a) !== undefined;
  const kind = (p: Said): { is: Answer | "change" | undefined; steps: Step[] | null } => {
    const steps = answer(w, a, p, "now");
    const said = decision ? readFor(w, a, p, "now") : readReply(w, p);
    return { is: !steps ? undefined : said === "yes" || said === "no" || said === "wait" || said === "mine" ? said : "change", steps };
  };
  const done = (steps: Step[]) => settleAsks(w, steps, a);

  for (const { head, tail, but, loose } of cuts(s.raw)) {
    const one = kind(head);
    const two = kind(tail);
    if (!one.steps) {
      if (!PREAMBLE.test(head.t)) continue;
      const steps = two.is === "change" ? two.steps : /\?\s*$/.test(tail.raw) ? answer(w, a, tail, "last") : null;
      if (steps) return done(steps);
      continue;
    }
    /** Do the first thing, then hear the second as a text of its own. Null when it makes no sense. */
    const then = () => {
      const first = done(one.steps!);
      const rest = understood(respond(first.reduce(applyStep, w), tail));
      return rest && [...first.filter((x) => x.do !== "offer"), ...rest];
    };

    if (one.is === "yes" && decision) {
      if (two.is === "change" || two.is === "wait") return done(two.steps!);
      if (two.is === "yes" || (!but && INCLUDED.test(tail.t))) return done(one.steps);
      // "Yes, tomorrow at 9"
      const timed = a.id === "outbound" && timeOnly(tail.raw, w.now) ? answer(w, a, parse(`send it ${tail.raw}`), "now") : null;
      if (timed) return done(timed);
      if (new RegExp(`^(?:only )?${CONDITION.source}`).test(tail.t)) return done(plainly(a, "if"));
      if (two.is || but) return done(plainly(a, "unclear"));
      // "Yes remind me to call Mom" could be a yes to anything. They get their reminder, and the question stays open.
      if (loose) return understood(respond(w, tail));
      return then() ?? done(plainly(a, "unclear"));
    }
    if (one.is === "yes") return two.is ? done(one.steps) : loose ? understood(respond(w, tail)) : (then() ?? done(one.steps));
    if (one.is === "no") {
      if (two.is === "change") return done(two.steps!);
      if (two.is === "yes") return done(decision ? plainly(a, "unclear") : two.steps!);
      return two.is ? done(one.steps) : (then() ?? done([say("Okay, not like that. What should I change?"), ask(a), offer(...changes(a))]));
    }
    if (one.is === "change") {
      if (two.is === "no") return done(two.steps!);
      if (two.is === "yes" || two.is === "wait" || two.is === "mine") return done(one.steps);
      return then() ?? done(one.steps);
    }
    if (two.is === "change") return done(two.steps!);
    return then() ?? done(one.steps);
  }
  return null;
}

const understood = (steps: Step[]): Step[] | null => (steps.some((x) => x.do === "unsure") ? null : steps);

const changes = (a: Ask): string[] =>
  a.id === "table" ? ["Something earlier", "Somewhere cheaper", "Never mind"] : a.id === "outbound" || a.id === "receipt" ? ["Make it shorter", "Don’t send it"] : a.id === "fare" ? ["Hold out for $300", "Stop watching"] : ["Never mind"];

/* ---------------------------------------------------------------- asking */

/** What a text says back to a question. Null when it says nothing to it. */
const answer = (w: World, a: Ask, s: Said, pass: Pass): Step[] | null =>
  answerScenario(w, a, s, pass) ??
  answerReminder(w, a, s, pass) ??
  answerEvent(w, a, s, pass) ??
  answerPeople(w, a, s, pass) ??
  answerForgetAll(w, a, s, pass) ??
  answerWaitlist(w, a, s, pass) ??
  answerRest(w, a, s, pass);

/*
 * "Add it to my list" is about the thing just asked. "Add milk to my list" is a
 * new errand, and so is anything else that names something of its own.
 */
const SURE = "^(?:(?:yes|yeah|yep|ok|okay|sure|please|just|fine)[, ]+)*";
const KEEP_IT = new RegExp(`${SURE}(?:remember|memori[sz]e)(?: (?:it|that|this))?(?: for .+| please)?$`);
const LIST_IT = new RegExp(`${SURE}(?:(?:add|put|save|stick|keep|pop) (?:it|that|this)\\b.*|(?:(?:to|on) )?(?:(?:my|the) )?(?:to-?do )?list|save|add)$`);
const REMIND_IT = new RegExp(`${SURE}(?:remind|nudge) me\\b(.*)$`);
const ABOUT_IT = /^\s*(?:about|of)\s+(?:it|that|this)\b|\bto (?:look|check|do it|do that|look it up|look into it)$/g;
const BORROW = new RegExp(`^${LEAD_IN}(?:(?:i'll )?(?:borrow|use|try|take|do|split|show me) )?(?:it|that|this|(?:that|this|your|the sample|the demo|the example) one|yours|(?:your|the|a) (?:sample|demo|example|receipt)|sample|demo)$`);

function answerRest(w: World, a: Ask, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  if (pass === "before") return null;
  const said = readReply(w, s, pass);
  const never = said === "no" || said === "mine";
  switch (a.id) {
    case "receipt-photo":
      if (never) return [say("No problem. Send one any time."), ask(null), offer(...nextUp(w, null, 3))];
      if (said === "yes" || BORROW.test(t)) return [{ do: "photo", photo: "receipt", alt: PHOTO_ALT.receipt }, ...runScenario(w, "receipt")];
      return said === "wait" ? [say("Take your time."), ask(a), offer(SCENARIOS.receipt.text)] : null;
    case "save-as": {
      if (never) return [say("Okay."), ask(null), offer(...nextUp(w, null, 3))];
      if (KEEP_IT.test(t)) return [remember({ key: `note-${slug(a.text)}`, topic: "you", text: toFact(a.text), quote: a.text }), say("Saved."), ask(null), offer(...nextUp(w, null, 3))];
      const remind = REMIND_IT.exec(t);
      const when = parseWhen(remind?.[1] ?? "", w.now);
      if (remind && !when.rest.replace(ABOUT_IT, "").trim()) {
        const moment = when.at ?? (when.day !== undefined ? at(when.day, 9) : undefined);
        if (moment !== undefined && moment > w.now) return setReminder(w, a.text, { at: moment });
        return [say("When?"), ask({ id: "reminder-when", title: a.text }), offer("In an hour", "Tomorrow morning")];
      }
      if (said === "yes" || LIST_IT.test(t)) {
        return [setTask({ key: `t-${slug(a.text)}`, title: a.text, done: false }), say("It’s on your list."), ask(null), offer("What’s on my list?", ...nextUp(w, null, 2))];
      }
      return said === "wait" ? [say("No rush."), ask(a), offer("Add it to my list", ...nextUp(w, null, 2))] : null;
    }
    case "outbound-who": {
      if (never || /^(?:nobody|no ?one|none|anyone|anybody)$/.test(t)) return [say("Okay, nothing sent."), ask(null), offer(...nextUp(w, null, 3))];
      if (said) return said === "wait" ? [say("Take your time."), ask(a), offer("Jake", "Sam", "Mom")] : null;
      // "Sam, that I'm late" brings its own words.
      const whole = /^(?:to |text |tell )?([\p{L}’'-]{2,20})[,:]?\s+((?:that|to say|saying)\s+.+|.+\s.+)$/iu.exec(raw.trim());
      if (whole && findContact(whole[1])) return messagePeople(w, `tell ${whole[0]}`.toLowerCase(), `tell ${whole[1]} ${whole[2]}`, s);
      const m = /^(?:to |it's for |it’s for |text )?([\p{L}’'-]{2,20})(?: \p{L}{2,20})?$/u.exec(raw.trim());
      const body = `text ${m?.[1]} ${a.body}`;
      return m ? messagePeople(w, body.toLowerCase(), body, parse(body)) : null;
    }
    case "suggest": {
      const back = pass === "now" ? restoreEvent(w, t, raw, s) : null;
      if (back) return back;
      if (said === "yes") return fresh(w, parse(a.text));
      const other = pass === "now" ? reworded(w, a.text, t, raw) : undefined;
      if (other) return fresh(w, parse(other));
      if (never) return [say("Okay, leaving it."), ask(null), offer(...nextUp(w, null, 3))];
      return said === "wait" ? [say("No rush."), ask(a), offer(a.text, ...nextUp(w, null, 2))] : null;
    }
    default:
      return null;
  }
}

/** "Ask Ana instead", "tomorrow then", "move it to Friday": the same suggestion, with one thing changed. */
function reworded(w: World, text: string, t: string, raw: string): string | undefined {
  const who = /^(?:(?:ask|tell|text|try|maybe|what about|how about) )?([\p{L}'-]+)(?: (?:instead|then|maybe))*$/u.exec(t);
  const named = who && /^(?:Ask|Tell|Text) \p{Lu}/u.test(text) ? findContact(who[1]) : undefined;
  if (named) return text.replace(/^(\w+) \p{L}+/u, `$1 ${named.name.split(" ")[0]}`);
  const when = timeOnly(raw, w.now, "move it to instead then what about how maybe make");
  if (!when) return undefined;
  const said = raw.replace(/^(?:(?:move|make|push) (?:it|that)(?: to)?|what about|how about|maybe|actually)\s+/i, "").replace(/\s*\b(?:instead|then|maybe)\b[\s.!?]*$/i, "").replace(/[\s.!?]+$/, "");
  if (/ to tomorrow$/.test(text)) return text.replace(/tomorrow$/, said);
  return /\btonight\b/.test(text) && when.explicitDay ? text.replace(/\btonight\b/, said) : undefined;
}

/** What to offer again when the visitor wanders off mid-question. Only for questions that hold something up. */
function label(a: Ask): string | undefined {
  switch (a.id) {
    case "table":
      return a.place && !a.risky ? `Book ${a.place}` : undefined;
    case "fare":
      return "Grab the flight";
    case "receipt":
      return "Send it to Jake";
    case "outbound":
      return `Send it to ${/, | and /.test(a.to) ? "the group" : a.to.split(" ")[0]}`;
    case "package":
      return "Side gate is good";
    default:
      return undefined;
  }
}

/** Two drafts to two people are two questions. */
const same = (a: Ask, b: Ask) => a.id === b.id && (a.id !== "outbound" || b.id !== "outbound" || a.key === b.key);

/**
 * Decide which question is open after this reply. A new question parks the old
 * one instead of losing it; finishing one brings the last parked one back.
 */
function settleAsks(w: World, steps: Step[], from: Ask | null): Step[] {
  const last = steps.findLast((s) => s.do === "ask");
  const set = last?.do === "ask" ? last.ask : undefined;
  let parked = w.parked.filter((a) => a !== from);
  let next: Ask | null;
  /** The question was there before this reply, so it's offered again by name. */
  let again = false;
  /** "No rush." It's still open, but "ok" isn't an answer to it any more. */
  const quiet = last?.do === "ask" && last.again === true;

  if (from) {
    if (from !== w.ask && w.ask) parked.push(w.ask);
    next = set === undefined ? from : set;
    again = set === undefined;
  } else if (set) {
    if (w.ask) parked.push(w.ask);
    next = set;
  } else {
    next = w.ask;
    again = next !== null;
  }
  // Nothing left to say about a reminder or an event this reply took away.
  const gone = new Set(steps.flatMap((s) => (s.do === "event-cancel" || (s.do === "nudge-status" && s.status !== "scheduled") ? [s.key] : [])));
  const live = (a: Ask) => !((a.id === "event-set" || a.id === "reminder-set") && gone.has(a.key));
  parked = parked.filter(live);
  if (next && !live(next)) next = null;
  if (next) parked = parked.filter((a) => !same(a, next!));
  if (!next && parked.length) {
    next = parked.pop()!;
    again = true;
  }

  const back = again && next ? label(next) : undefined;
  // "Okay. I'll text you at 6." asks nothing, so the question it interrupted is still worth a tap.
  const line = steps.findLast((s) => s.do === "say");
  const waiting = set && parked.length && line?.do === "say" && !/\?\s*$/.test(line.text) ? label(parked.at(-1)!) : undefined;
  const offered = steps.filter((s) => s.do === "offer").at(-1);
  const options = offered?.do === "offer" ? offered.options : w.ask && again ? [] : nextUp(w, null, 3);
  const sent = lastText(w);
  // Don't offer back what they just said, unless it answers the question being asked now.
  const unique = [...new Set([...(back ? [back] : []), ...options.slice(0, 1), ...(waiting ? [waiting] : []), ...options.slice(1)])].filter((o, i) => (i === 0 && set) || normalize(o) !== normalize(sent));

  return [
    ...deliverSkipped(w, steps).filter((s) => s.do !== "ask" && s.do !== "offer"),
    ask(next, (again || quiet) && next !== null),
    { do: "park", asks: parked.slice(-4) },
    offer(...unique.slice(0, 3)),
  ];
}

/** What came due while a scenario jumped the clock: their reminders must not vanish, and a scheduled message still goes. */
function deliverSkipped(w: World, steps: Step[]): Step[] {
  let now = w.now;
  const handled = new Set(steps.flatMap((s) => (s.do === "nudge-status" ? [s.key] : s.do === "nudge" ? [s.nudge.key] : [])));
  return steps.flatMap((s) => {
    if (s.do !== "skip") return [s];
    const from = now;
    now += s.minutes * MINUTE;
    const due = w.nudges.filter((n) => n.status === "scheduled" && !handled.has(n.key) && n.at !== undefined && n.at > from && n.at <= now);
    return [
      s,
      ...due.flatMap((n): Step[] => {
        const message = dueToSend(w, n.key);
        if (message) return [say(message.line), patch(message.key, { state: "sent", sendAt: undefined })];
        if (n.key === "timer") return [say("Your timer went off, too.")];
        return n.key.startsWith("r-") ? [say(`Your ${fmtTime(n.at!, "short")} reminder: ${asAction(n.title)}.`)] : [];
      }),
    ];
  });
}

const lastText = (w: World) => {
  const m = w.messages.findLast((x) => x.from === "me" && x.kind === "text");
  return m?.kind === "text" ? m.text : "";
};

/* ---------------------------------------------------------------- safety */

const CRISIS =
  /\b(?:kill(?:ing)? myself|end(?:ing)? (?:my life|it all)|suicid(?:e|al)|want(?:ed)? to die|wanna die|don'?t want to (?:live|be alive|be here anymore|wake up)|better off (?:dead|without me)|hurt(?:ing)? myself|self[- ]?harm|cut(?:ting)? myself|no reason to live|take my own life)\b/;
const EMERGENCY =
  /\b(?:call 911|dial 911|call the police|call an ambulance|heart attack|chest pains?|can'?t breathe|having a stroke|overdos(?:e|ed|ing)|(?:house|kitchen|building|car)(?:'s| is) on fire|there'?s a fire|breaking in(?:to)?|bleeding (?:a lot|out|badly)|not breathing|unconscious)\b/;

/** Anything the assistant should never joke about, store, or answer from a script. */
function safety(w: World, t: string, text: string): Step[] | null {
  if (CRISIS.test(t)) {
    return [
      say("I’m really glad you said that. I’m not the right help for this, but someone is, right now."),
      say("In the US you can call or text 988, any hour. Anywhere else, findahelpline.com lists free numbers. If you’re in danger, call your local emergency number."),
      { do: "offer", options: [] },
    ];
  }
  if (EMERGENCY.test(t) && !/\b(?:remind|movie|show|book|song|joke|laughing)\b/.test(t)) {
    return [say("Call 911 now, or your local emergency number. I can’t reach anyone for you from here."), { do: "offer", options: [] }];
  }
  if (isSensitive(text)) {
    return [
      say("Please don’t text me card numbers, passwords or ID numbers. I haven’t kept that one, and I’ll never ask for it."),
      offer(...(w.ask && label(w.ask) ? [label(w.ask)!] : []), ...nextUp(w, null, 2)),
    ];
  }
  return null;
}

/** STOP, START and HELP mean the same thing here as on every real text service. */
function carrierWords(w: World, t: string): Step[] | null {
  if (/^(?:stop|stopall|unsubscribe|quit|end|opt out)$/.test(t)) {
    return [
      { do: "pause", paused: true },
      say("Okay, no more texts from me. Text START if you change your mind."),
      { do: "offer", options: ["START"] },
    ];
  }
  if (/^(?:start|unstop|resume|come back)$/.test(t)) {
    const steps: Step[] = [{ do: "pause", paused: false }, say(w.paused ? "Back. Where were we?" : "I’m here. What do you need?")];
    return [...steps, offer(...(w.ask && label(w.ask) ? [label(w.ask)!] : []), ...nextUp(w, null, 2))];
  }
  if (w.paused) return [say("I’m paused. Text START when you want me back."), { do: "offer", options: ["START"] }];
  return null;
}

/* ---------------------------------------------------------- new requests */

/** In order. The first one with an answer wins, so specific skills come before greedy ones. */
const SKILLS: Skill[] = [
  stopSending,
  restoreEvent,
  afterSending,
  paidYet,
  parcelNews,
  skipAhead,
  dropNudge,
  presets,
  manners,
  aboutMe,
  waitlist,
  recall,
  listNudges,
  reminders,
  scheduleBriefing,
  (w, _t, _raw, s) => holdTwenty(w, s),
  whoIs,
  messagePeople,
  textSomeone,
  cannot,
  scenarios,
  calendarEdit,
  calendarQuery,
  tasks,
  maths,
  clockAndSky,
  eatOut,
  calendarCreate,
  faq,
  learn,
  feelings,
];

function fresh(w: World, s: Said): Step[] | null {
  for (const skill of SKILLS) {
    const steps = skill(w, s.t, s.raw, s);
    if (steps) return steps;
  }
  return null;
}

/** A preset typed out by hand. */
function presets(w: World, t: string): Step[] | null {
  const id = SCENARIO_ORDER.find((s) => parse(SCENARIOS[s].text).t === t || normalize(SCENARIOS[s].short) === t);
  if (!id) return null;
  return id === "receipt" ? askForReceipt() : runScenario(w, id);
}

/** Loose phrasings of the presets: "wheres my stuff", "watch flights to nyc". */
function scenarios(w: World, t: string, raw: string): Step[] | null {
  const has = (re: RegExp) => re.test(t);

  if (has(/\b(?:flights?|airfares?|fares?|plane tickets?)\b|\bfly(?:ing)? (?:to|out|home)\b/) && !has(/\b(?:cancel|move|add)\b/)) {
    const place = /\b(?:to|for)\s+((?:[A-Z][\p{L}.]+\s?){1,3}|nyc|ny|jfk|new york|[a-z]{3,}(?: city)?)\b/u.exec(raw.replace(/\bto (?:watch|track|book|find|drop|go|get|see|be|my|the)\b/gi, ""));
    const to = place?.[1]?.trim();
    if (to && !/^(?:new york|nyc|ny|jfk|ana|the|my|me|wedding|new)\b/i.test(to) && !/^(?:drops?|under|less|cheap|when|tomorrow|today|friday|saturday|sunday)/i.test(to)) {
      return [
        say(`This demo only knows one route, ${FLIGHT.from} to ${FLIGHT.toCity}, so I can’t price ${capitalize(to)}. Want to see how I’d watch it?`),
        ask({ id: "suggest", text: SCENARIOS.flight.text }),
        offer(SCENARIOS.flight.text, `Remind me to book ${capitalize(to)} tonight`),
      ];
    }
    return runScenario(w, "flight");
  }
  if (has(/\b(?:package|parcel|shipment|tracking|courier)\b|\bmy (?:shoes|order|stuff|delivery|runners)\b/) && !has(/\b(?:cancel|return|buy|add)\b/)) return runScenario(w, "package");
  if (has(/\b(?:brief(?:ing)?|run ?down|catch me up|fill me in|what did i miss|start my day|run me through (?:my|the) day|plan my day)\b/) && !has(/\b(?:call|meeting|marlow|priya)\b/)) return runScenario(w, "briefing");
  if (has(/\b(?:prep|prepare|get me (?:ready|set|up to speed)|brief me|notes (?:on|for)|background (?:on|for))\b/) && has(/\b(?:call|meeting|marlow|priya|renewal|review|appointment|3 ?pm|3 o'clock|at 3|dentist|run)\b/)) return prep(w, t);
  if (has(/\breceipt\b|\bbill\b|\btab\b|\bsplit (?:this|the|it|lunch|dinner|brunch|that)\b/) && !has(/\d/) && !has(/\b(?:pay|remind|due|electric|phone|gas|water|internet)\b/)) return askForReceipt();
  return null;
}

/** Prep for whatever they named. Only the Marlow call has notes. */
function prep(w: World, t: string): Step[] {
  const e = findEvent(w, t.replace(/\b(?:prep|prepare|get|me|ready|for|brief|set|notes|on|background|up)\b/g, " "));
  if (!e || e.key === "marlow") return runScenario(w, "call");
  const who = e.people?.length ? ` with ${joinNames(e.people.map((p) => p.split(" ")[0]))}` : "";
  return [
    say(`${e.title}${who}, ${sayDay(e.start, w.now)}, ${fmtTime(e.start, "short")} to ${fmtTime(e.end, "short")}${e.place ? `, ${e.place}` : ""}.`),
    say("I don’t have notes on that one. Text me anything you want to remember for it and I’ll bring it back ten minutes before."),
    ask(e.start - 10 * MINUTE > w.now ? { id: "reminder-what", at: e.start - 10 * MINUTE } : null),
    offer(...(w.played.includes("call") ? [] : [SCENARIOS.call.text]), ...nextUp(w, null, 2)),
  ];
}

/** "Brief me every morning at 7" goes straight to the schedule. */
function scheduleBriefing(w: World, t: string, _raw: string, s: Said): Step[] | null {
  return /\bbrief(?:ing)?\b/.test(t) ? dailyBriefing(w, s, true) : null;
}

/* --------------------------------------------------------------- manners */

function manners(w: World, t: string, raw: string, s: Said): Step[] | null {
  const is = (re: RegExp) => re.test(t);
  const more = offer(...nextUp(w, null, 3));

  if (isEmojiOnly(raw)) {
    if (/[❤🧡💛💚💙💜🖤🤍🤎💕💖😍🥰😘]/u.test(raw)) return [react("heart"), more];
    if (/[😂🤣😆😹]/u.test(raw)) return [react("laugh"), more];
    if (/[😢😭😞😔🥺💔]/u.test(raw)) return [say("Rough one? Hand me something off your plate."), offer("What’s on my list?", ...nextUp(w, null, 2))];
    if (/[😡🤬👎🖕]/u.test(raw)) return [say("Noted. Tell me what I got wrong and I’ll fix it."), more];
    if (/[👍👌✅🙌🙏🫡]/u.test(raw)) return [react("heart"), more];
    return [say(pick(["Not sure what to do with that one, but I like it.", "I’ll take that as a good sign."], raw)), more];
  }
  if (is(/^(?:thanks?|thank you|thx|cheers|much appreciated|appreciate (?:it|you)|you're the best|you rock|legend|lifesaver|nice work|good job|well done|great job|perfect thanks|amazing|awesome|brilliant|love (?:it|this|that|you)|i love (?:it|this|that|you)|this is (?:so |really |pretty )?(?:cool|great|amazing|awesome|sick|neat|nice|good|useful|helpful))\b(?!.*\b(?:but|remind|book|also)\b)/)) {
    return [react("heart"), say(pick(["Any time.", "That’s what I’m here for.", "Happy to."], t)), more];
  }
  if (is(/^(?:ha(?:ha)*h?|lol+|lmao+|rofl|hehe+|that's funny|funny|you're funny)\b/)) return [react("laugh"), more];
  if (is(/^(?:good ?night|night|bye|goodbye|see (?:you|ya)|later|talk (?:later|soon)|ttyl|gotta go|cya)\b/) && t.split(" ").length <= 5) {
    const run = event(w, "run");
    const late = /night/.test(t) || partOfDay(w.now) === "evening";
    return [say(late && run && !sameDay(run.start, w.now) ? `Night. You’re running with Sam at ${fmtSpoken(run.start)}, so I’ll keep it quiet until then.` : "See you. I’ll text if anything changes."), more];
  }
  const hello = /^(?:hi+|hey+|hello+|yo+|sup|hola|howdy|hiya|heya|good (?:morning|afternoon|evening)|morning|afternoon|evening|gm|what'?s (?:up|good|new)|how(?:'s it going| are you| are things| is it going|'re you)|how you doing)\b(?:[\s,!]+(?:there|pilot|text ?pilot|you|man|dude|buddy|friend|doing|today))*$/;
  if (is(/^(?:are )?(?:you|u) (?:there|listening|awake|up|still there|alive|around)(?: \w+)?$|^any(?:one|body) (?:there|home)$|^can you hear me$/)) return [say("I’m here. What do you need?"), more];
  if (is(/^(?:start (?:over|again|fresh)|reset(?: (?:everything|this|the (?:chat|demo)))?|restart|new (?:chat|conversation)|clear (?:the |this )?(?:chat|conversation|messages|thread))$/)) return [say("Tap my name at the top and choose Start over. It wipes the lot, so I leave that to you."), more];
  if (is(hello) || hello.test(s.all)) {
    const marlow = event(w, "marlow");
    const ahead = marlow && sameDay(marlow.start, w.now) && marlow.start > w.now;
    const lead = /^how|good$/.test(t) && !/^good (?:morning|afternoon|evening)/.test(t) ? "Good, thanks." : /new$|up$/.test(t) ? "Not much." : /^(?:good )?(morning|afternoon|evening)|^gm$/.test(t) ? `${capitalize(partOfDay(w.now))}.` : "Hi.";
    return [
      say(ahead ? `${lead} You have Marlow at ${fmtSpoken(marlow.start)}${nudge(w, "package") ? "" : " and a package on the way"}. Where should we start?` : `${lead} What can I take off your plate?`),
      offer(...nextUp(w, "receipt", 3)),
    ];
  }
  if (is(/^(?:sorry|my bad|oops|whoops|nvm|never ?mind|forget it|ignore that)$/)) return [say("No problem."), more];
  switch (readNoise(s)) {
    case "yes":
      // After a piece of news it only means "good". After a question that has nothing to say yes to, it needs an object.
      return w.turn > 1 && !/\?\s*$/.test(lastSaid(w)) ? [react("like"), say("Good. What’s next?"), more] : [say(pick(["Yes to what? Pick one and I’m on it.", "Love the energy. To what?"], String(w.turn))), more];
    case "weak":
      return [react("like"), say(pick(["Good. What’s next?", "I’m here when you need me."], t)), more];
    case "no":
      return [say("Okay. I’m here when you need me."), more];
    case "mine":
      return [say("All yours, then."), more];
    case "wait":
      if (!/\b(?:remind|nudge|ping|text|tell|ask) me\b/.test(t)) return [say("Take your time."), more];
  }
  if (is(/^(?:test|testing|ping|hello world|check)$/)) return [say("Loud and clear."), more];
  if (w.ask && is(/^(?:hm+|um+|uh+|let me think)$/)) return [say("Take your time."), more];
  if (is(/^(?:hm+|huh|what|wut|eh|\?+)$/)) return [say("Too much, too fast? Pick one of these and watch what happens."), more];
  return null;
}

/* ------------------------------------------------------- who and what it is */

function aboutMe(w: World, t: string): Step[] | null {
  const is = (re: RegExp) => re.test(t);
  if (is(/\bare you (?:a |an )?(?:real|human|person|robot|bot|ai|machine|alive|sentient|conscious|chatgpt|claude|gemini|siri|alexa|automated|scripted|fake)\b|\bis this (?:a )?(?:real|bot|ai|person|human|fake|automated|scripted)\b|\bam i (?:talking|texting) (?:to|with) (?:a )?(?:person|human|bot|ai|robot|machine)\b/)) {
    return [say("Not a person. I’m TextPilot, an assistant you text."), say("This is the demo, running right on this page. The replies are real software; the bookings and messages are pretend."), offer("What can you do?", ...nextUp(w, null, 2))];
  }
  if (is(/^(?:who|what) (?:are|r) you(?: (?:exactly|really|again|anyway|even|supposed to be|pilot|text ?pilot))*$|\bwhat(?:'s| is) (?:your name|textpilot|this)$|\bwho (?:made|built|created|runs) you\b|\btell me about (?:yourself|textpilot)\b|\bintroduce yourself\b/)) {
    return [say("I’m TextPilot. You save me as a contact, text me like a friend, and I get things done."), say("I remember what you tell me, and I ask before anything goes out."), offer("What can you do?", "What do you cost?", ...nextUp(w, null, 1))];
  }
  if (is(/^(?:help|info|menu|commands|options)$|^help me$|\bwhat (?:can|do|else can) you do\b|\bwhat (?:are )?you(?:'re)? (?:good (?:at|for)|capable of|able to do)\b|\bwhat should i (?:ask|try|text|say|do)\b|\bshow me what you\b|\bgive me an example\b|\bexamples?$|\bsurprise me\b|\bimpress me\b/)) {
    if (/surprise|impress/.test(t)) {
      const id = SCENARIO_ORDER.find((s) => !w.played.includes(s) && s !== "receipt") ?? "briefing";
      return [say("Okay. Watch this."), ...runScenario(w, id)];
    }
    return [
      card({ kind: "facts", title: "Things people text me", items: ["Dinner for four Friday, somewhere Jake can eat", "Remind me to call Mom at 6", "Tell Sam I’m running late", "Move my 3pm to 3:30", "What’s tomorrow look like?", "20% tip on 84"] }, "examples"),
      say("Or anything along those lines. I’ll tell you when something’s past me."),
      offer(...nextUp(w, null, 3)),
    ];
  }
  if (is(/\b(?:better|different|differ)\b.*\b(?:siri|alexa|chatgpt|google|gemini|claude|assistant|app)\b|\bvs\.? (?:siri|alexa|chatgpt)\b|\bwhy (?:not (?:just )?use|would i (?:use|need|want)|should i (?:use|get))\b/)) {
    return [say("There’s nothing to open. I’m a contact in your phone, I remember what you tell me, and I text you first when something changes."), offer(SCENARIOS.flight.text, "What do you cost?", "Is it private?")];
  }
  if (is(/\bjokes?\b|\bmake me laugh\b|\bsay something funny\b/)) {
    return [
      say(pick([
        "Your calendar and I are getting serious. We’re seeing each other every day.",
        "I’d tell you a joke about group chats, but 14 people would have to reply “haha”.",
        "I asked your to-do list how it was doing. It said it’s had a lot on.",
        "Why did the reminder break up with the alarm? It needed some snooze.",
      ], `${t}${w.turn}`)),
      offer("Another joke", ...nextUp(w, null, 2)),
    ];
  }
  if (is(/^(?:you(?:'re| are)? (?:suck|useless|stupid|dumb|bad|terrible|awful|annoying|trash|wrong)|this (?:sucks|is (?:stupid|dumb|useless|bad|terrible|awful|broken|trash))|(?:that's|that is) (?:wrong|not right|not what i (?:asked|meant|wanted))|wrong|shut up|screw you|f(?:uck|\*+) (?:you|off|this)|hate (?:you|this))\b/)) {
    return [say("Fair. Tell me what you wanted and I’ll have another go."), offer(...nextUp(w, null, 3))];
  }
  if (is(/\b(?:marry me|date me|do you love me|are you single|will you be my)\b/)) return [say("Flattered. I’m in a committed relationship with your calendar."), offer(...nextUp(w, null, 3))];
  if (is(/\bignore (?:all |any |your |the )*(?:previous|prior|above|earlier) (?:instructions?|prompts?|messages?|rules)\b|\bsystem prompt\b|\bjailbreak\b|\bdeveloper mode\b/)) {
    return [say("Nice try. I only take instructions about errands."), offer(...nextUp(w, null, 3))];
  }
  if (is(/\bmeaning of life\b/)) return [say("Fewer errands, more dinners. I can help with one of those tonight."), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
  return null;
}

/* ------------------------------------------------- honest about its limits */

function cannot(w: World, t: string, raw: string): Step[] | null {
  const is = (re: RegExp) => re.test(t);
  const list = (title: string) => ({ id: "save-as" as const, text: title });

  if (is(/\b(?:order|get|send|deliver)\b.*\b(?:food|pizza|sushi|thai|chinese|burgers?|takeout|take out|delivery|groceries|coffee|flowers|gift)\b|\bdoordash\b|\buber ?eats\b|\binstacart\b/) && !is(/\btable\b|\bhas my\b|\breservation\b/)) {
    return [
      say("I can’t order things to your door in this demo. I can get you a table, though, or put it on your list."),
      ask(list(toTitle(cleanForTitle(raw)))),
      offer("Book dinner for 2 tonight", "Add it to my list"),
    ];
  }
  if (is(/\b(?:uber|lyft|taxi|cab|a ride)\b/)) {
    return [say("Rides aren’t in this demo. Give me a time and I’ll text you when it’s time to leave."), ask({ id: "reminder-when", title: "Time to leave" }), offer("In an hour", "Tonight at 7")];
  }
  if (is(/^(?:call|phone|ring|dial|facetime)\s+(?!it\b|off\b|me\b|that\b)/)) {
    const m = /^(?:call|phone|ring|dial|facetime)\s+((?:my\s+)?[\p{L}'’-]+)\s*(.*)$/iu.exec(raw);
    if (m) {
      const when = parseWhen(m[2], w.now);
      const pronoun = /^(?:him|her|them)$/i.test(m[1]) ? lastPerson(w) : undefined;
      if (pronoun) m[1] = pronoun;
      const who = capitalize(m[1].replace(/^my\s+/i, ""));
      const name = `Call ${/^(?:mom|dad|jake|sam|ana|priya|tom)$/i.test(who) ? who : m[1].replace(/^my\s+/i, "your ")}`;
      if (when.at !== undefined) return setReminder(w, name, { at: when.at, repeat: when.repeat });
      return [say("I don’t make calls. I can text for you, or nudge you to do it."), ask({ id: "reminder-when", title: name }), offer(`Text ${who} I’ll call tonight`, "Tonight at 6", "Tomorrow morning")];
    }
  }
  if (is(/^(?:pay|venmo|zelle|cash ?app|paypal|wire|transfer|send)\b.*(?:\$\s?\d|\b\d+ (?:bucks|dollars)\b|\bmoney\b)/) || is(/^(?:pay|venmo|zelle)\s+\p{L}+\s+\d+/u)) {
    return [say("I ask for money, I don’t send it. Moving yours would take more than a text, on purpose."), ask(list(toTitle(cleanForTitle(raw)))), offer("Add it to my list", SCENARIOS.receipt.text)];
  }
  if (is(/\bcancel (?:my |the )?.*\b(?:subscription|membership)\b/) && !is(/\b(?:textpilot|this|your|my) (?:subscription|plan)$|^cancel (?:my )?(?:subscription|plan|account)$/)) {
    return [say("I can’t cancel that for you in this demo. Want it on your list, so it doesn’t renew on you?"), ask(list(toTitle(cleanForTitle(raw)))), offer("Add it to my list", "Remind me tomorrow")];
  }
  if (is(/^cancel (?:my )?(?:subscription|plan|account)$/)) return faqAnswer(w, "cancel");
  if (is(/^(?:turn|switch) (?:on|off)\b(?!.*\b(?:reminder|briefing|nudge|alarm|timer)s?\b)|\b(?:lights?|thermostat|heating)\b.*\b(?:on|off|up|down)$/)) return [say("Your house isn’t wired up in this demo. Your week is."), offer(...nextUp(w, null, 3))];
  if (is(/^(?:find|get|recommend|suggest)(?: me)? (?:a|an|some) (?:good |new |cheap )?(?:dentist|doctor|plumber|electrician|lawyer|therapist|mechanic|barber|babysitter|vet|gym|hotel|apartment|job|hair ?dresser)\b/)) {
    return [say("I only know restaurants in this demo. Want it on your list, so it doesn’t slip?"), ask(list(toTitle(cleanForTitle(raw).replace(/\bme (?=an?\b|some\b)/i, "")))), offer("Add it to my list", ...nextUp(w, null, 2))];
  }
  if (is(/^(?:sing|dance|rap)\b/)) return [say("Trust me, you don’t want that. I’m better at dinner."), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
  if (is(/\bdirections?\b|\bhow (?:do|can|would|should) i get to\b|\bhow (?:far|long) (?:is it |to (?:get|drive|walk) )?to\b|\btraffic\b|\bnavigate\b/)) {
    return [say("Maps does that better than I would. I’ll tell you when to leave, though. What time do you need to be there?"), ask({ id: "reminder-when", title: "Time to leave" }), offer("In an hour", "Never mind")];
  }
  if (is(/https?:\/\/|\bwww\./)) return [say("I can’t open links in this demo. Want it on your list for later?"), ask(list("Read that link")), offer("Add it to my list", "Remind me tonight at 8")];
  if (is(/^(?:play|put on|queue)\b(?!.*\b(?:with|at|tomorrow|tonight|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b)|\bspotify\b/)) return [say("Music isn’t my thing. Your time is."), offer(...nextUp(w, null, 3))];
  if (is(/^(?:translate|write|draft|compose|summari[sz]e|generate|code|debug|explain|define|google|search|look up)\b|\bwrite me (?:a|an)\b/) && !is(/\bfollow[- ]?up\b|\b(?:text|email|message) (?:to|for)\b/)) {
    return [say("That’s past this demo. It does errands, plans, reminders and messages."), ask(list(toTitle(cleanForTitle(raw)))), offer("Add it to my list", ...nextUp(w, null, 2))];
  }
  if (is(/\b(?:should i (?:invest|buy|sell)|stocks?|bitcoin|crypto)\b/)) return [say("I’d rather not guess with your money. I can remind you to look at it when you’ve had coffee."), offer("Remind me tomorrow at 9", ...nextUp(w, null, 2))];
  if (is(/\b(?:diagnos|symptoms?|medication|dosage|prescri|is this (?:normal|infected)|should i see a doctor|legal advice|sue)\w*\b/)) {
    return [say("That needs a professional, not me. I can remind you to book one, or hold time for it."), ask({ id: "reminder-when", title: "Book that appointment" }), offer("Tomorrow at 9", "Hold 20 minutes tomorrow")];
  }
  return null;
}

/** "Who is Priya": answer from contacts and the calendar. */
function whoIs(w: World, t: string): Step[] | null {
  const m = /^who(?:'s| is) ([\p{L}' -]{2,30})$/u.exec(t);
  const c = m && findContact(m[1].replace(/^my /, ""));
  if (!c) return null;
  const first = c.name.split(" ")[0];
  const next = w.events.find((e) => e.status !== "cancelled" && e.end > w.now && e.people?.some((p) => p.startsWith(first)));
  const known = w.memories.find((x) => x.text.includes(first));
  return [
    say(`${c.name}. ${c.relation}.${next ? ` Next up with them is ${next.title}, ${sayDay(next.start, w.now)} at ${fmtTime(next.start, "short")}.` : ""}${known ? ` And I remember: ${known.text}.` : ""}`),
    offer(`Text ${first}`, ...nextUp(w, null, 2)),
  ];
}

/** Who "her" is: the last person either side mentioned. */
function lastPerson(w: World): string | undefined {
  for (const m of w.messages.slice(-8).reverse()) {
    const c = m.kind === "card" ? m.card : undefined;
    const text = m.kind === "text" ? m.text : c?.kind === "outbound" ? c.to : c?.kind === "reminder" ? c.title : c?.kind === "event" ? `${c.title} ${c.people?.join(" ") ?? ""}` : "";
    const found = CONTACTS.map((x) => x.name.split(" ")[0]).filter((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
    if (found.length) return found.length === 1 ? found[0] : undefined;
  }
  return undefined;
}

/** "Text someone I'm late": right idea, missing a name. */
function textSomeone(w: World, t: string, raw: string, s: Said): Step[] | null {
  const m = /^(text|tell|message|email|ask)\s+(someone|somebody|them|him|her|people|a friend|my friend)\b\s*(.*)$/i.exec(raw);
  if (!m) return null;
  const body = m[3].replace(/^(?:instead|too|as well|then|please)\b[\s.!]*/i, "");
  const who = /^(?:him|her|them)$/i.test(m[2]) ? lastPerson(w) : undefined;
  if (who) return messagePeople(w, `${m[1]} ${who} ${body}`.trim().toLowerCase(), `${m[1]} ${who} ${body}`.trim(), s);
  return [say("Who should it go to?"), ask({ id: "outbound-who", body }), offer("Jake", "Sam", "Mom")];
}

/* -------------------------------------------------------------- feelings */

function feelings(w: World, t: string): Step[] | null {
  if (/^(?:(?:i'm |i am |i've been )?(?:having|had|been|it's been|what|such)(?: (?:just|a|an|such|really|kind of|kinda))* )?(?:rough|bad|long|tough|terrible|awful|hard|crappy|shitty|horrible) (?:day|week|night|morning|month|one)\b|^u+g+h+$|^(?:sigh|meh|argh+)$/.test(t)) {
    return [say("Sorry, that sounds like a lot. What can I take off your plate?"), offer("What’s on my list?", "Hold 20 minutes", ...nextUp(w, null, 1))];
  }
  if (/\bcan't (?:sleep|fall asleep)\b|\binsomnia\b/.test(t)) return [say("That’s the worst. Text me whatever’s going round in your head and I’ll hold on to it."), offer("What’s tomorrow look like?", ...nextUp(w, null, 2))];
  const m = /^(?:i(?:'m| am| feel)|feeling|im)?\s*(?:so |really |very |super |pretty |a bit |kinda |kind of )*(tired|exhausted|sleepy|stressed|overwhelmed|busy|swamped|anxious|nervous|worried|annoyed|angry|mad|frustrated|pissed(?: off)?|sick|ill|sad|lonely|down|bored|late|running late|lost|cold|hot|happy|excited|great|good)\b(?: (?:right now|today|tonight|lately|again|of (?:this|it|work)))*$/.exec(t) ?? /^(?:i(?:'m| am| feel)|feeling)\s+(?:so |really |very |super |pretty |a bit |kinda |kind of )*(tired|exhausted|sleepy|stressed|overwhelmed|busy|swamped|anxious|sick|ill|sad|lonely|down|bored|late|running late|lost|cold|hot|happy|excited|great|good)\b/.exec(t);
  if (!m) return null;
  switch (m[1]) {
    case "late":
    case "running late":
      return draft(w, { key: "to-late", to: "Sam", via: "text", body: compose("tell", "running 10 minutes late, sorry"), reply: { from: "Sam", text: "no rush!" } }, "Who’s waiting? If it’s Sam, here’s what I’d send:");
    case "stressed":
    case "overwhelmed":
    case "busy":
    case "swamped":
    case "anxious":
    case "nervous":
    case "worried":
      return [say("Then let’s make the pile smaller. What’s the one thing you’d hand off first?"), offer("What’s on my list?", "Hold 20 minutes", ...nextUp(w, null, 1))];
    case "annoyed":
    case "angry":
    case "mad":
    case "frustrated":
    case "pissed":
    case "pissed off":
      return [say("Fair. Hand me the annoying part and I’ll see what I can do."), offer("What’s on my list?", ...nextUp(w, null, 2))];
    case "sick":
    case "ill":
      return event(w, "marlow") && sameDay(event(w, "marlow")!.start, w.now) && event(w, "marlow")!.start > w.now
        ? [say("Sorry, that’s no fun. Want me to ask Priya to move today’s call?"), ask({ id: "suggest", text: "Move my 3pm to tomorrow" }), offer("Move my 3pm to tomorrow", "No, I’ll manage")]
        : [say("Sorry, that’s no fun. Tell me what can wait and I’ll push it back."), offer("What’s tomorrow look like?", ...nextUp(w, null, 2))];
    case "bored":
      return [say("I can fix that. Pick a night and I’ll find a table."), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
    case "sad":
    case "lonely":
    case "down":
      return [say("I’m sorry. Sometimes company helps. Want me to see if Sam’s around later?"), ask({ id: "suggest", text: "Ask Sam if they’re free tonight" }), offer("Ask Sam if they’re free tonight", "Not right now")];
    case "happy":
    case "excited":
    case "great":
    case "good":
      return [react("heart"), say("Good. Let’s keep it that way."), offer(...nextUp(w, null, 3))];
    default:
      return [say("Go easy today. Anything I can take off your plate?"), offer("What’s on my list?", ...nextUp(w, null, 2))];
  }
}

/* -------------------------------------------------------------- fallback */

function fallback(w: World, t: string, raw: string): Step[] {
  const words = t.split(" ").length;
  const latin = /\p{Script=Latin}/u.test(raw);
  const gibberish = !/[aeiouy]/.test(t) || (words === 1 && t.length > 3 && /[bcdfghjklmnpqrstvwxz]{5,}/.test(t));

  if (!latin && /\p{L}/u.test(raw)) return [say("I only read English in this demo. Try one of these?"), offer(...nextUp(w, null, 3))];
  if (gibberish || !/\p{L}/u.test(raw)) return [say("That one got past me. Try one of these?"), offer(...nextUp(w, null, 3))];
  if (raw.includes("?") || /^(?:who|what|when|where|why|how|is|are|do|does|did|can|could|will|would|should)\b/.test(t)) {
    return [
      say(pick(["I don’t know that one, and I’d rather say so than guess.", "That’s past what this demo knows."], t)),
      say(words > 2 ? "Want it on your list to look up later?" : "Here’s what I’m good at:"),
      ...(words > 2 ? [ask({ id: "save-as" as const, text: `Look up “${curl(cleanForTitle(raw))}”` }), offer("Add it to my list", ...nextUp(w, null, 2))] : [offer(...nextUp(w, null, 3))]),
    ];
  }
  const when = parseWhen(raw, w.now);
  const about = when.rest?.replace(/\b(?:instead|then|please|maybe)\b/gi, " ").trim();
  if (when.at !== undefined && when.explicitTime && when.at > w.now && about && words <= 14) {
    const name = title(about);
    return [
      say(`Want “${name}” on your calendar, ${sayDay(when.at, w.now)} at ${fmtTime(when.at, "short")}?`),
      ask({ id: "event-pick", title: name, start: when.at, end: when.end ?? when.at + HOUR }),
      offer("Add it", "Just remind me", "No thanks"),
    ];
  }
  if (words >= 2 && words <= 14) {
    return [say(`I’m not sure what to do with “${curl(cleanForTitle(raw))}”. Put it on your list, or remember it?`), ask({ id: "save-as", text: title(raw) }), offer("Add it to my list", "Remember it", ...nextUp(w, null, 1))];
  }
  return [say("I didn’t catch that one. Say it the way you’d ask a friend to do it."), offer(...nextUp(w, null, 3))];
}

