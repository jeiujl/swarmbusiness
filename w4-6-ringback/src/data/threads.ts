import { firstText } from "@/lib/engine";
import { writingSec } from "@/lib/engine/pacing";
import {
  fillTokens,
  firstNameOf,
  priceRange,
  spokenChoice,
  thumbedPair,
  type TokenValues,
} from "@/lib/engine/tokens";
import { money } from "@/lib/format";
import { isAfterHours } from "@/lib/hours";
import { matchKeywords } from "@/lib/keywords";
import { jobValue } from "@/lib/resolve";
import { addSeconds, formatSlot, formatTime } from "@/lib/time";
import type {
  DayKey,
  LocalIso,
  ResolvedCall,
  Shop,
  ShopSettings,
  ThreadMessage,
  Trade,
  Urgency,
} from "@/lib/types";
import { historyOf } from "./history";
import { storyOn, type MonthPlan, type QuietPlan, type RecoveredPlan } from "./history/plan";
import { seedFor, type Seed } from "./seed";
import { defaultSettings } from "./settings";

/*
 * What people typed is written out by hand in history/. This file supplies what RingBack says in every
 * conversation, in enough wordings that five in a row do not read alike. Each list is walked in step
 * with the log, so a wording only comes back once the whole list has been used. Lists used together
 * differ in length, or the same two lines would always meet.
 */

/**
 * Short answers to an answer, by question. Lists that can meet in one conversation never open with the
 * same word, or the texts start to sound alike.
 */
const ACKS: Readonly<Record<string, readonly string[]>> = {
  // Everybody who was asked found the valve.
  shutoff: [
    "Nice work, leave it closed.",
    "Well done, that buys us time.",
    "Nicely done, that’s the hard part.",
    "Well done, keep it closed.",
    "Nice work, that’s the worst of it over.",
  ],
  fixture: ["Then it’s a quick visit.", "Then you’ve saved us a trip."],
  breaker: ["Leave it as it is for now.", "Noted."],
  photo: [
    "Now I can see it.",
    "Clear photo.",
    "I’ve added that photo to the job.",
    "Whoever comes out will have that photo.",
    "Now I see what you mean.",
    "Clear photo, that’s just what I needed.",
    "Photo’s on the job now.",
  ],
  address: [
    "Thanks.",
    "Great, that’s in our area.",
    "We’re in {area} most weeks.",
    "Thank you, {name}.",
    "Perfect, {area} is no problem.",
    "Thanks, {area} is on our route.",
    "{area} is an easy drive for us.",
    "Great, we cover {area}.",
    "Thanks, we know {area} well.",
    "Perfect, thanks.",
    "Thanks, that’s an easy one to find.",
  ],
  access: ["Good.", "Sounds good.", "Good to know."],
  // Not everybody has room for one, so none of these may sound pleased.
  ladder: ["I’ll let the crew know.", "Good to know.", "Noted for the crew."],
};
const ANY_ACK = ["Got it.", "That helps.", "Okay."];

const OFFERS: Readonly<Record<Exclude<Urgency, "none">, readonly string[]>> = {
  emergency: [
    "{tech} can be at your door at {choice}, which works?",
    "The soonest I have is {choice}, so which one?",
    "I can have {crew} there at {choice}, which is better?",
    "{tech} can head over for {choice}, which works?",
    "We can get to you at {choice}, which do you want?",
  ],
  same_day: [
    "I’ve got {choice}, which suits you?",
    "{tech} can be there at {choice}, which is easier?",
    "The next openings are {choice}, which works?",
    "I can get {crew} out to you at {choice}, which is better?",
    "There’s room at {choice}, which one works?",
    "{tech} has {choice} open, which do you want?",
    "We can come at {choice}, which is better for you?",
    "{tech} could do {choice}, which works better?",
  ],
  routine: [
    "{tech} is free at {choice}, which works better?",
    "Would {choice} suit you better?",
    "The next open visits are {choice}, which is easier?",
    "I can send {tech} at {choice}, which works?",
    "I have {choice}, which one do you want?",
    "We could do {choice}, which is better for you?",
    "{tech} has {choice} free, which do you prefer?",
  ],
};

const CONFIRMATIONS = [
  "Booked. {tech} arrives at {slot}, job {job}.",
  "You’re all set, {name}. {tech} will be there at {slot}, job {job}.",
  "Done. Look for {tech} at {slot}, job {job}.",
  "That’s booked, {name}. {tech} arrives at {slot}, job {job}.",
  "All booked. {tech} will be at your door at {slot}, job {job}.",
  "It’s in the book. {tech} arrives at {slot}, job {job}.",
  "You’re booked, {name}. {tech} will be there at {slot}, job {job}.",
  "Booked. {tech} will see you at {slot}, job {job}.",
  "Locked in. Expect {tech} at {slot}, job {job}.",
  "That one’s yours. {tech} arrives at {slot}, job {job}.",
];

/** A visit that was already on the board. */
const MOVE = {
  confirm: "Is this still for {address}?",
  yes: ["yes same place", "yep", "yes thats the one"],
  acks: ["Got it.", "Thanks."],
  offers: ["I can move you to {choice}, which is better?", "I have {choice}, which works for you?"],
  done: [
    "Moved. {tech} will see you at {slot}.",
    "All moved, {name}. {tech} will see you at {slot}.",
  ],
};

/** How callers take a time, by how they write. */
const PICKS = {
  plain: [
    "{time} works",
    "{time} pls",
    "the {which} one",
    "{time} is good",
    "lets do {time}",
    "{time} is perfect",
    "ill take {time}",
  ],
  urgent: ["{time} please", "the {which} one!!", "{time}. thank you", "yes {time}", "{time}!"],
  proper: ["{time} would be perfect.", "The {which} one, please."],
};

/** Null is somebody who stopped typing once they had a time, which is most people. */
const THANKS = [
  "thank you!!",
  null,
  "thanks so much",
  null,
  "perfect thx",
  null,
  "great, thank you",
  null,
  "wow that was quick. thanks",
  null,
  "ok thanks",
];

/** A second text to somebody who has not answered. Null is a caller who was left alone. */
const NUDGES = [
  "Still need a hand? A quick reply here is all it takes.",
  null,
  "No rush. When you’re ready, tell us what’s going on and we’ll find you a time.",
  null,
  "We’re still here if you need {crew}.",
];
const VOICEMAIL_NUDGE =
  "We have your voicemail too. Reply here or wait for our call, whichever is easier.";

const CREW: Readonly<Record<Trade, string>> = {
  plumbing: "a plumber",
  hvac: "a tech",
  roofing: "a crew",
  electrical: "an electrician",
  restoration: "a crew",
};

/** One text before it has a number. */
type Line = Omit<ThreadMessage, "id" | "at">;
type StampedLine = Omit<ThreadMessage, "id">;

/**
 * Rebuilds the text conversation behind a seeded call. Empty when no text went out. The same call
 * always gives the same words: an old text keeps the times, the wording and the prices of its day,
 * whatever has been changed on the board or in Settings since.
 */
export function buildSeedThread(call: ResolvedCall, shop: Shop, demoDay: DayKey): ThreadMessage[] {
  if (call.thread) return call.thread;
  const history = historyOf(shop);
  if (!history || call.textBackSec === null) return [];

  const settings = defaultSettings(shop);
  const { afterHours, onJob } = settings.greetings;
  const greeting = isAfterHours(call.at, settings) ? afterHours : onJob;
  const ending = call.disposition === "voicemail" ? "left a voicemail" : "no answer";
  const textedAt = addSeconds(call.at, call.textBackSec);

  const seed = seedFor(shop, demoDay);
  const recovered = find(history.months, "recovered", call);
  const quiet = find(history.months, "quiet", call);
  const lines: StampedLine[] = [
    { from: "system", text: `Call at ${formatTime(call.at)}, ${ending}`, at: call.at },
    { from: "ringback", text: firstText(greeting, shop, settings, call.at), at: textedAt },
    ...(recovered ? recoveredTalk(recovered, call, shop, settings, textedAt, seed) : []),
    ...(quiet ? quietTalk(quiet, call, shop, settings, textedAt, seed) : []),
  ];
  return lines.map((line, index) => ({ id: `${call.id}-m${index + 1}`, ...line }));
}

/** The clock time is the key: no two calls of a shop share one, down to the second. */
function find<Kind extends "recovered" | "quiet">(
  months: readonly MonthPlan[],
  kind: Kind,
  call: ResolvedCall,
): MonthPlan[Kind][number] | undefined {
  const clock = call.at.slice(11);
  for (const month of months) {
    const plans: readonly MonthPlan[Kind][number][] = month[kind];
    const plan = plans.find(({ at }) => at === clock);
    if (plan) return plan;
  }
  return undefined;
}

const pick = <Item>(list: readonly Item[], turn: number): Item => list[turn % list.length] as Item;

/* ------------------------------------------------------------------ */
/* A caller who wrote back                                             */
/* ------------------------------------------------------------------ */

function recoveredTalk(
  plan: RecoveredPlan,
  call: ResolvedCall,
  shop: Shop,
  settings: ShopSettings,
  textedAt: LocalIso,
  { jobs, offers }: Seed,
): StampedLine[] {
  const turn = jobs.findIndex(({ id }) => id === call.jobId);
  const offered = offers.get(call.jobId ?? "");
  if (!offered) return [];
  const [a, b] = offered;
  const story = storyOn(plan, call.at, shop.region);
  const second = plan.pick === 2;
  const tech = shop.techs.find(({ id }) => id === jobs[turn]?.techId);
  const price = priceRange(jobValue({ issueId: story.issue, valueOverride: null }, settings));
  const times = thumbedPair(a.slot.start, b.slot.start, call.at);
  const tokens: TokenValues = {
    shop: shop.name,
    owner: settings.escalation.ownerName,
    crew: CREW[shop.trade],
    name: plan.name,
    area: plan.area,
    address: plan.address,
    job: call.jobId,
    tech: tech ? firstNameOf(tech) : CREW[shop.trade],
    low: money(price.low),
    high: money(price.high),
    choice: spokenChoice(a.slot.start, b.slot.start, call.at),
    slot: formatSlot((second ? b : a).slot, call.at),
    time: times[second ? 1 : 0],
    which: second ? "second" : "first",
  };

  const lines: Line[] = [];
  let asked = 0;
  /** Starts RingBack's next text. */
  let lead = story.opener ?? "";
  const say = (template: string) => {
    const text = fillTokens(template, tokens);
    // Two sentences is as long as a text gets. When the question fills it, the opener goes out ahead
    // on its own, and a bare "Got it." is not worth a text.
    const full = /[.?!] /.test(text);
    if (full && lead && asked === 0) lines.push({ from: "ringback", text: lead });
    lines.push({ from: "ringback", text: lead && !full ? `${lead} ${text}` : text });
    lead = "";
  };
  const hear = (template: string, photo?: string) => {
    lines.push(typed(fillTokens(template, tokens), settings, photo));
  };

  hear(story.said);
  // Somebody who writes in full sentences does so all the way through.
  const proper = /^\p{Lu}/u.test(story.said);
  for (const { id, text } of settings.intakeQuestions) {
    const answer = id === "address" ? addressReply(plan, turn, proper) : story.told?.[id];
    if (answer === undefined) continue;
    // The shop has been told the address of a visit that is only moving.
    const onBoard = id === "address" && plan.moved === true;
    say(onBoard ? MOVE.confirm : text);
    hear(answer, id === "photo" ? story.photo : undefined);
    // "Got it." may come up twice in one conversation. The rest belong to one question each.
    const own = onBoard ? MOVE.acks : ACKS[id];
    lead = fillTokens(own ? pick(own, turn) : pick(ANY_ACK, turn + asked), tokens);
    asked += 1;
  }

  if (plan.status !== "booked") {
    // These were written as whole answers, so they need no "Thanks." in front.
    lead = "";
    for (const [index, text] of (plan.then ?? []).entries()) {
      if (index % 2 === 0) say(text);
      else hear(text);
    }
    return stamp(lines, textedAt, plan.took, turn);
  }

  say(pick(plan.moved ? MOVE.offers : OFFERS[plan.urgency], turn));
  const picks = proper ? PICKS.proper : plan.urgency === "emergency" ? PICKS.urgent : PICKS.plain;
  hear(pick(picks, turn));
  say(pick(plan.moved ? MOVE.done : CONFIRMATIONS, turn));

  const talk = stamp(lines, textedAt, plan.took, turn);
  const thanks = pick(THANKS, turn);
  if (!thanks) return talk;
  const at = addSeconds(textedAt, plan.took + 9 + ((turn * 7) % 23));
  return [...talk, { ...typed(proper ? "Thank you very much." : thanks, settings), at }];
}

/** The address as it was typed. Undefined when nobody had to ask. */
function addressReply(plan: RecoveredPlan, turn: number, proper: boolean): string | undefined {
  const { address, area } = plan;
  if (!address || plan.onFile) return undefined;
  if (plan.moved) return pick(MOVE.yes, turn);
  if (proper) return `${address}, ${area}.`;
  const thumbed = address.replaceAll(",", "").toLowerCase();
  const town = area.toLowerCase();
  return pick(
    [thumbed, `${thumbed}, ${town}`, address, `its ${thumbed}`, `${thumbed} in ${town}`],
    turn,
  );
}

function typed(text: string, settings: ShopSettings, photo?: string): Line {
  const hits = matchKeywords(text, settings.emergencyKeywords).filter((hit) => !hit.negated);
  const keywords = [...new Set(hits.map((hit) => hit.text))];
  return {
    from: "caller",
    text,
    ...(keywords.length > 0 ? { keywords } : {}),
    ...(photo ? { photo } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Everybody else                                                      */
/* ------------------------------------------------------------------ */

function quietTalk(
  plan: QuietPlan,
  call: ResolvedCall,
  shop: Shop,
  settings: ShopSettings,
  textedAt: LocalIso,
  { calls }: Seed,
): StampedLine[] {
  const turn = calls
    .filter(({ jobId, textBackSec }) => jobId === null && textBackSec !== null)
    .findIndex(({ id }) => id === call.id);
  const tokens: TokenValues = { shop: shop.name, crew: CREW[shop.trade] };
  if (plan.said !== undefined) {
    const took = plan.took ?? 60;
    const talk = [plan.said, ...(plan.then ?? [])].map((template, index): Line => {
      const text = fillTokens(template, tokens);
      return index % 2 === 0 ? typed(text, settings) : { from: "ringback", text };
    });
    const stamped = stamp(talk, textedAt, took, turn);
    if (plan.result !== "opted_out") return stamped;
    const text = "Opted out. No more texts to this number.";
    return [...stamped, { from: "system", text, at: addSeconds(textedAt, took + 1) }];
  }

  const nudge = plan.voicemail ? VOICEMAIL_NUDGE : pick(NUDGES, turn);
  if (!nudge) return [];
  // Halfway to the point where the shop would be told about the silence.
  const at = addSeconds(textedAt, settings.escalation.noReplyMinutes * 30);
  return [{ from: "ringback", text: fillTokens(nudge, tokens), at }];
}

/**
 * Puts times on a conversation so that it ends the moment the job was written up. RingBack takes a few
 * seconds a text. The caller has the rest, shared out unevenly, because nobody answers on a beat.
 */
function stamp(
  lines: readonly Line[],
  start: LocalIso,
  seconds: number,
  turn: number,
): StampedLine[] {
  const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
  const writing = lines.map(({ from, text }) => (from === "ringback" ? writingSec(text) : 0));
  const shares = lines.map(({ from, photo }, index) =>
    from === "caller" ? 1 + ((turn * 5 + index * 3) % 7) / 4 + (photo ? 1 : 0) : 0,
  );
  const perShare = (seconds - sum(writing)) / sum(shares);
  return lines.map((line, index) => {
    const elapsed = sum(writing.slice(0, index + 1)) + perShare * sum(shares.slice(0, index + 1));
    return { ...line, at: addSeconds(start, Math.round(elapsed)) };
  });
}
