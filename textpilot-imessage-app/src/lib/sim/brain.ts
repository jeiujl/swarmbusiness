import { at, fmtSpoken, fmtTime, HOUR, MINUTE, partOfDay, sameDay, sayDay } from "./clock";
import { findContact, FLIGHT, SCENARIO_ORDER, SCENARIOS } from "./data";
import { ask, card, isNo, isYes, nextUp, offer, react, remember, say, setTask } from "./kit";
import { answer, askForReceipt, briefing, call, draft, fare, parcel, receipt, runScenario } from "./scenarios";
import {
  answerEvent, answerForgetAll, answerPeople, answerReminder, calendarCreate, calendarEdit, calendarQuery, clockAndSky, compose, eatOut, faq, faqAnswer,
  findEvent, learn, maths, messagePeople, recall, reminders, setReminder, tasks, title, waitlist, type Skill,
} from "./skills";
import { capitalize, cleanForTitle, curl, isEmojiOnly, isSensitive, joinNames, lowerFirst, normalize, pick, slug, toFact, toTitle } from "./text";
import type { Ask, ScenarioId, Step, World } from "./types";
import { parseWhen } from "./when";
import { event, nudge, PHOTO_ALT } from "./world";

/*
 * Turns one incoming text into the assistant's reply. Rules only: no network,
 * no randomness, no clock but the world's own. The same world and the same text
 * always give the same steps, which is what makes shared links and tests work.
 */

export function plan(w: World, text: string, scenario?: ScenarioId): Step[] {
  const { t, raw } = parse(text);

  const urgent = safety(w, t, text);
  if (urgent) return urgent;

  const keyword = carrierWords(w, t);
  if (keyword) return keyword;

  if (scenario) return settleAsks(w, runScenario(w, scenario), null);

  if (w.ask) {
    const steps = answerAny(w, w.ask, t, raw);
    if (steps) return settleAsks(w, steps, w.ask);
  }
  // Something they were asked earlier, before changing the subject. A bare "yes" only counts for the open question.
  const bare = isYes(t) || isNo(t);
  for (const a of [...w.parked].reverse()) {
    if (bare && (w.ask || !label(a))) continue;
    const steps = answerAny(w, a, t, raw);
    if (steps) return settleAsks(w, steps, a);
  }

  return settleAsks(w, fresh(w, t, raw), null);
}

/* --------------------------------------------------------------- reading */

const OPENER =
  /^(?:(?:hey|hi|hello|ok|okay|yo|um+|uh+|so|and|also|oh|well|btw|alright|cool|great)\b[\s,!.]+)*(?:(?:text ?pilot|pilot)\b[\s,:!]*)?(?:(?:can|could|would|will) (?:you|u)(?: please| pls| plz)?\s+|(?:please|pls|plz|kindly)\s+|i(?:['’]?d| would) (?:like|love)(?: for)?(?: you)? to\s+|i (?:need|want) (?:you|u) to\s+|go ahead and\s+|just\s+|let(?:['’]?s| us)\s+|help me (?:to )?|do me a favou?r and\s+)*/i;

export function parse(text: string): { t: string; raw: string } {
  const clean = text.replace(/\s+/g, " ").trim();
  const strip = (s: string) => {
    const out = s.replace(OPENER, "").trim();
    // "Hey" on its own is a greeting, not an opener.
    return out && /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(out) ? out : s;
  };
  return { t: strip(normalize(clean)), raw: strip(clean) };
}

/* ---------------------------------------------------------------- asking */

const answerAny = (w: World, a: Ask, t: string, raw: string): Step[] | null =>
  answer(w, a, t, raw) ??
  answerReminder(w, a, t, raw) ??
  answerEvent(w, a, t, raw) ??
  answerPeople(w, a, t, raw) ??
  answerForgetAll(w, a, t) ??
  answerRest(w, a, t, raw);

/*
 * "Add it to my list" is about the thing just asked. "Add milk to my list" is a
 * new errand, and so is anything else that names something of its own.
 */
const SURE = "^(?:(?:yes|yeah|yep|ok|okay|sure|please|just|fine)[, ]+)*";
const KEEP_IT = new RegExp(`${SURE}(?:remember|memori[sz]e)(?: (?:it|that|this))?(?: for .+| please)?$`);
const LIST_IT = new RegExp(`${SURE}(?:(?:add|put|save|stick|keep|pop) (?:it|that|this)\\b.*|(?:(?:to|on) )?(?:(?:my|the) )?(?:to-?do )?list|save|add)$`);
const REMIND_IT = new RegExp(`${SURE}(?:remind|nudge) me\\b(.*)$`);
const ABOUT_IT = /^\s*(?:about|of)\s+(?:it|that|this)\b|\bto (?:look|check|do it|do that|look it up|look into it)$/g;

function answerRest(w: World, a: Ask, t: string, raw: string): Step[] | null {
  switch (a.id) {
    case "receipt-photo":
      if (isNo(t)) return [say("No problem. Send one any time."), ask(null), offer(...nextUp(w, null, 3))];
      if (isYes(t) || /\b(?:borrow|sample|demo|this one|that one|use it|yours)\b/.test(t)) return [{ do: "photo", photo: "receipt", alt: PHOTO_ALT.receipt }, ...receipt(w)];
      return null;
    case "save-as": {
      if (isNo(t)) return [say("Okay."), ask(null), offer(...nextUp(w, null, 3))];
      if (KEEP_IT.test(t)) return [remember({ key: `note-${slug(a.text)}`, topic: "you", text: toFact(a.text), quote: a.text }), say("Saved."), ask(null), offer(...nextUp(w, null, 3))];
      const remind = REMIND_IT.exec(t);
      const when = parseWhen(remind?.[1] ?? "", w.now);
      if (remind && !when.rest.replace(ABOUT_IT, "").trim()) {
        const moment = when.at ?? (when.day !== undefined ? at(when.day, 9) : undefined);
        if (moment !== undefined && moment > w.now) return setReminder(w, a.text, { at: moment });
        return [say("When?"), ask({ id: "reminder-when", title: a.text }), offer("In an hour", "Tomorrow morning")];
      }
      if (isYes(t) || LIST_IT.test(t)) {
        return [setTask({ key: `t-${slug(a.text)}`, title: a.text, done: false }), say("It’s on your list."), ask(null), offer("What’s on my list?", ...nextUp(w, null, 2))];
      }
      return null;
    }
    case "waitlist":
      return waitlist({ ...w, ask: a }, t, raw);
    case "outbound-who": {
      if (isNo(t)) return [say("Okay, nothing sent."), ask(null), offer(...nextUp(w, null, 3))];
      const m = /^(?:to |it's for |text )?([\p{L}’'-]{2,20})(?: \p{L}{2,20})?$/u.exec(raw.trim());
      return m ? messagePeople(w, `text ${m[1]} ${a.body}`.toLowerCase(), `text ${m[1]} ${a.body}`) : null;
    }
    default:
      return null;
  }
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
      return `Send it to ${a.to.split(/[ ,]/)[0]}`;
    case "package":
      return "Side gate is good";
    default:
      return undefined;
  }
}

/**
 * Decide which question is open after this reply. A new question parks the old
 * one instead of losing it; finishing one brings the last parked one back.
 */
function settleAsks(w: World, steps: Step[], from: Ask | null): Step[] {
  const last = steps.findLast((s) => s.do === "ask");
  const set = last?.do === "ask" ? last.ask : undefined;
  let parked = w.parked.filter((a) => a !== from);
  let next: Ask | null;
  let again = false;

  if (from) {
    if (from !== w.ask && w.ask) parked.push(w.ask);
    next = set === undefined ? from : set;
  } else if (set) {
    if (w.ask) parked.push(w.ask);
    next = set;
  } else {
    next = w.ask;
    again = next !== null;
  }
  if (next) parked = parked.filter((a) => a.id !== next!.id);
  if (!next && parked.length) {
    next = parked.pop()!;
    again = true;
  }

  const back = again && next ? label(next) : undefined;
  const offered = steps.filter((s) => s.do === "offer").at(-1);
  const options = offered?.do === "offer" ? offered.options : w.ask && again ? [] : nextUp(w, null, 3);
  const sent = lastText(w);
  // Don't offer back what they just said, unless it answers the question being asked now.
  const unique = [...new Set([...(back ? [back] : []), ...options])].filter((o, i) => (i === 0 && set) || normalize(o) !== normalize(sent));

  return [
    ...deliverSkipped(w, steps).filter((s) => s.do !== "ask" && s.do !== "offer"),
    ask(next),
    { do: "park", asks: parked.slice(-4) },
    offer(...unique.slice(0, 3)),
  ];
}

/** A reminder the visitor set must not vanish because a scenario jumped the clock over it. */
function deliverSkipped(w: World, steps: Step[]): Step[] {
  let now = w.now;
  const handled = new Set(steps.flatMap((s) => (s.do === "nudge-status" ? [s.key] : s.do === "nudge" ? [s.nudge.key] : [])));
  return steps.flatMap((s) => {
    if (s.do !== "skip") return [s];
    const from = now;
    now += s.minutes * MINUTE;
    const due = w.nudges.filter((n) => n.status === "scheduled" && /^r-|^timer$/.test(n.key) && !handled.has(n.key) && n.at !== undefined && n.at > from && n.at <= now);
    return [s, ...due.map((n) => say(n.key === "timer" ? "Your timer went off, too." : `Your ${fmtTime(n.at!, "short")} reminder: ${lowerFirst(n.title)}.`))];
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
  presets,
  manners,
  aboutMe,
  waitlist,
  recall,
  reminders,
  scheduleBriefing,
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

function fresh(w: World, t: string, raw: string): Step[] {
  for (const skill of SKILLS) {
    const steps = skill(w, t, raw);
    if (steps) return steps;
  }
  return [{ do: "unsure" }, ...fallback(w, t, raw)];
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
        ask(null),
        offer(SCENARIOS.flight.text, `Remind me to book ${capitalize(to)} tonight`),
      ];
    }
    return fare(w);
  }
  if (has(/\b(?:package|parcel|shipment|tracking|courier)\b|\bmy (?:shoes|order|stuff|delivery|runners)\b/) && !has(/\b(?:cancel|return|buy|add)\b/)) return parcel(w);
  if (has(/\b(?:brief(?:ing)?|run ?down|catch me up|fill me in|what did i miss|start my day|run me through (?:my|the) day|plan my day)\b/) && !has(/\b(?:call|meeting|marlow|priya)\b/)) return briefing(w);
  if (has(/\b(?:prep|prepare|get me (?:ready|set|up to speed)|brief me|notes (?:on|for)|background (?:on|for))\b/) && has(/\b(?:call|meeting|marlow|priya|renewal|review|appointment|3 ?pm|3 o'clock|at 3|dentist|run)\b/)) return prep(w, t);
  if (has(/\breceipt\b|\bbill\b|\btab\b|\bsplit (?:this|the|it|lunch|dinner|brunch|that)\b/) && !has(/\d/) && !has(/\b(?:pay|remind|due|electric|phone|gas|water|internet)\b/)) return askForReceipt();
  return null;
}

/** Prep for whatever they named. Only the Marlow call has notes. */
function prep(w: World, t: string): Step[] {
  const e = findEvent(w, t.replace(/\b(?:prep|prepare|get|me|ready|for|brief|set|notes|on|background|up)\b/g, " "));
  if (!e || e.key === "marlow") return call(w);
  const who = e.people?.length ? ` with ${joinNames(e.people.map((p) => p.split(" ")[0]))}` : "";
  return [
    say(`${e.title}${who}, ${sayDay(e.start, w.now)}, ${fmtTime(e.start, "short")} to ${fmtTime(e.end, "short")}${e.place ? `, ${e.place}` : ""}.`),
    say("I don’t have notes on that one. Text me anything you want to remember for it and I’ll bring it back ten minutes before."),
    ask(null),
    offer(...(w.played.includes("call") ? [] : [SCENARIOS.call.text]), ...nextUp(w, null, 2)),
  ];
}

/** "Brief me every morning at 7" goes straight to the schedule. */
function scheduleBriefing(w: World, t: string, raw: string): Step[] | null {
  if (!/\bbrief(?:ing)?\b/.test(t) || !/\b(?:every|each|daily|weekdays?)\b/.test(t)) return null;
  return answer(w, { id: "briefing" }, t, raw);
}

/* --------------------------------------------------------------- manners */

function manners(w: World, t: string, raw: string): Step[] | null {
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
    return [say(run && !sameDay(run.start, w.now) ? `Night. You’re running with Sam at ${fmtSpoken(run.start)}, so I’ll keep it quiet until then.` : "See you. I’ll text if anything changes."), more];
  }
  const hello = /^(?:hi+|hey+|hello+|yo+|sup|hola|howdy|hiya|heya|good (?:morning|afternoon|evening)|morning|afternoon|evening|gm|what'?s (?:up|good|new)|how(?:'s it going| are you| are things| is it going|'re you)|how you doing)\b(?:[\s,!]+(?:there|pilot|text ?pilot|you|man|dude|buddy|friend|doing|today))*$/;
  if (is(hello)) {
    const marlow = event(w, "marlow");
    const ahead = marlow && sameDay(marlow.start, w.now) && marlow.start > w.now;
    const lead = /^how|good$/.test(t) && !/^good (?:morning|afternoon|evening)/.test(t) ? "Good, thanks." : /new$|up$/.test(t) ? "Not much." : /^(?:good )?(morning|afternoon|evening)|^gm$/.test(t) ? `${capitalize(partOfDay(w.now))}.` : "Hi.";
    return [
      say(ahead ? `${lead} You have Marlow at ${fmtSpoken(marlow.start)}${nudge(w, "package") ? "" : " and a package on the way"}. Where should we start?` : `${lead} What can I take off your plate?`),
      offer(...nextUp(w, "receipt", 3)),
    ];
  }
  if (is(/^(?:sorry|my bad|oops|whoops|nvm|never ?mind|forget it|ignore that)$/)) return [say("No problem."), more];
  if (isYes(t)) return [say(pick(["Yes to what? Pick one and I’m on it.", "Love the energy. To what?"], String(w.turn))), more];
  if (isNo(t)) return [say("Okay. I’m here when you need me."), more];
  if (is(/^(?:test|testing|ping|hello world|check)$/)) return [say("Loud and clear."), more];
  if (is(/^(?:hm+|huh|what|wut|eh|\?+)$/)) return [say("Too much, too fast? Pick one of these and watch what happens."), more];
  return null;
}

/* ------------------------------------------------------- who and what it is */

function aboutMe(w: World, t: string): Step[] | null {
  const is = (re: RegExp) => re.test(t);
  if (is(/\bare you (?:a |an )?(?:real|human|person|robot|bot|ai|machine|alive|sentient|conscious|chatgpt|claude|gemini|siri|alexa|automated|scripted|fake)\b|\bis this (?:a )?(?:real|bot|ai|person|human|fake|automated|scripted)\b|\bam i (?:talking|texting) (?:to|with) (?:a )?(?:person|human|bot|ai|robot|machine)\b/)) {
    return [say("Not a person. I’m TextPilot, an assistant you text."), say("This is the demo, running right on this page. The replies are real software; the bookings and messages are pretend."), offer("What can you do?", ...nextUp(w, null, 2))];
  }
  if (is(/^(?:who|what) (?:are|r) you\b|\bwhat(?:'s| is) (?:your name|textpilot|this)$|\bwho (?:made|built|created|runs) you\b|\btell me about (?:yourself|textpilot)\b|\bintroduce yourself\b/)) {
    return [say("I’m TextPilot. You save me as a contact, text me like a friend, and I get things done."), say("I remember what you tell me, and I ask before anything goes out."), offer("What can you do?", "How much is it?", ...nextUp(w, null, 1))];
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
    return [say("There’s nothing to open. I’m a contact in your phone, I remember what you tell me, and I text you first when something changes."), offer(SCENARIOS.flight.text, "How much is it?", "Is it private?")];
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
  if (is(/\bdirections?\b|\bhow (?:far|long) (?:is it |to (?:get|drive|walk) )?to\b|\btraffic\b|\bnavigate\b/)) {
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

/** "Text someone I'm late": right idea, missing a name. */
function textSomeone(w: World, t: string, raw: string): Step[] | null {
  const m = /^(?:text|tell|message|email|ask)\s+(?:someone|somebody|them|him|her|people|a friend|my friend)\b\s*(.*)$/i.exec(raw);
  if (!m) return null;
  return [say("Who should it go to?"), ask({ id: "outbound-who", body: m[1] || "Hi" }), offer("Jake", "Sam", "Mom")];
}

/* -------------------------------------------------------------- feelings */

function feelings(w: World, t: string): Step[] | null {
  const m = /^(?:i(?:'m| am| feel)|feeling)\s+(?:so |really |very |super |pretty |a bit |kinda |kind of )*(tired|exhausted|sleepy|stressed|overwhelmed|busy|swamped|anxious|sick|ill|sad|lonely|down|bored|late|running late|lost|cold|hot|happy|excited|great|good)\b/.exec(t);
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
      return [say("Then let’s make the pile smaller. What’s the one thing you’d hand off first?"), offer("What’s on my list?", "Hold 20 minutes", ...nextUp(w, null, 1))];
    case "sick":
    case "ill":
      return [say("Sorry, that’s no fun. Want me to ask Priya to move today’s call?"), offer("Move my 3pm to tomorrow", "No, I’ll manage")];
    case "bored":
      return [say("I can fix that. Pick a night and I’ll find a table."), offer("Book dinner for 2 tonight", ...nextUp(w, null, 2))];
    case "sad":
    case "lonely":
    case "down":
      return [say("I’m sorry. Want me to see if Sam’s around later? Sometimes company helps."), offer("Ask Sam if they’re free tonight", "Not right now")];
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
  if (when.at !== undefined && when.explicitTime && when.at > w.now && when.rest && words <= 14) {
    const name = title(when.rest);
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

