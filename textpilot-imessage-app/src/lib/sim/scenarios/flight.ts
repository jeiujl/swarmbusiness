import { addDays, at, DAY, fmtTime, MINUTE, sayDay } from "../clock";
import { FLIGHT, SKIP } from "../data";
import { ask, card, nextUp, offer, patch, played, remember, say, setEvent, setNudge, skip, wait } from "../kit";
import { LEAD_IN, NEGATED, only, readFor, readReply, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import type { Ask, Step, World } from "../types";
import { event, memory, nudge } from "../world";
import { holdOn } from "./later";

function flightTimes(w: World) {
  const wedding = w.events.find((e) => e.key === "wedding");
  const day = addDays(wedding ? wedding.start : addDays(w.base, 21), -1);
  return { depart: at(day, 8, 10), arrive: at(day, 16, 45) };
}

/** Jump ahead for effect, but never past the 3:00 call while it's still a preset to try. */
function boundedSkip(w: World, minutes: number, floor: number): number {
  const ev = event(w, "marlow");
  if (!ev || w.played.includes("call") || w.now >= ev.start) return minutes;
  const room = Math.floor((ev.start - 30 * MINUTE - w.now) / MINUTE);
  return Math.max(floor, Math.min(minutes, room));
}

type FareAsk = Extract<Ask, { id: "fare" }>;
type Side = NonNullable<FareAsk["side"]>;

const FARE: FareAsk = { id: "fare" };
const SEAT: Record<Side, string> = { window: "14A", aisle: "21C" };
const usual = (w: World): Side => (memory(w, "seat-window") ? "window" : "aisle");
const watch = (under: number): Step => setNudge({ key: "fare", title: `SFO to JFK under $${under}`, trigger: "When the fare drops", detail: "Checks every hour", status: "watching" });

export function fare(w: World): Step[] {
  const booked = event(w, "flight-ny");
  const watching = nudge(w, "fare");
  if (booked) {
    return [say(`You’re already on it. ${FLIGHT.airline} ${FLIGHT.flight.split(" ")[1]}, ${sayDay(booked.start, w.now)} at ${fmtTime(booked.start)}, $${FLIGHT.drop}.`), offer(...nextUp(w, "flight", 3))];
  }
  if (watching && watching.status === "watching") {
    return [say(`Still watching. It’s $${FLIGHT.drop} right now. Want it?`), ask(FARE), offer("Grab it", "Keep watching")];
  }

  const { depart, arrive } = flightTimes(w);
  const wedding = event(w, "wedding");
  const price = FLIGHT.history.at(-1)!;
  return [
    played("flight"),
    say(`Got it. That’s SFO to New York${wedding ? " for Ana’s wedding" : ""}, nonstop. It’s $${price} today.`),
    card({ kind: "fare", from: FLIGHT.from, to: FLIGHT.to, toCity: FLIGHT.toCity, airline: FLIGHT.airline, flight: FLIGHT.flight, depart, arrive, price, target: FLIGHT.target, history: FLIGHT.history, state: "watching" }, "fare"),
    watch(FLIGHT.target),
    say(`I’ll check every hour and text you the minute it’s under $${FLIGHT.target}.`),
    ...(wedding ? [remember({ key: "trip-ny", topic: "you", text: "Flying to New York for Ana’s wedding", source: "Your calendar" })] : []),
    wait(1100),
    skip(boundedSkip(w, SKIP.fare, 14)),
    patch("fare", { price: FLIGHT.drop, history: [...FLIGHT.history, FLIGHT.drop], state: "dropped" }),
    say(`It just dropped. $${FLIGHT.drop} nonstop, $${price - FLIGHT.drop} less than when you asked.`),
    { do: "nudge-status", key: "fare", status: "watching", detail: `Down to $${FLIGHT.drop}` },
    ask(FARE),
    offer("Grab it", "Keep watching"),
  ];
}

const FARE_TALK = wordList(SMALL_TALK, `
  flight flights fare fares ticket tickets price prices seat keep watching watch looking look checking check waiting wait eye out hold off drop drops lower low cheaper cheap less
  under below until till gets get hits goes go bit longer more while few days still now they they're airline plane too much expensive pricey dollars bucks you see if
`);
const FARE_QUESTIONS = wordList(FARE_TALK, `
  what what's when when's where which who how how's why did does was were has have should cost costs refund refundable cancel cancelled change changeable happens happen book booked buy bought
  grab take say text yes nonstop direct leave leaves depart departs land lands arrive arrives arrival long included bags bag luggage window aisle middle rise climb deal lately ever fly
  policy policies rules can't make change move switch swap put give add extra am in did you pick got my
`);
const OTHER_DAYS = wordList(FARE_QUESTIONS, "monday tuesday wednesday thursday friday saturday sunday tomorrow another other different day days date dates earlier later instead morning evening afternoon night red eye before after");

/** "Aisle please", "can I get a window?" With both in it, they're asking which. */
function sideWanted(t: string): Side | undefined {
  const sides = (["window", "aisle"] as const).filter((x) => new RegExp(`\\b${x}\\b`).test(t));
  return sides.length === 1 && !NEGATED.test(t) && only(t, FARE_QUESTIONS) ? sides[0] : undefined;
}
const seatName = (side: Side) => `${SEAT[side]}, ${side === "window" ? "by the window" : "on the aisle"}`;

const STOP_WATCHING = new RegExp(`^${LEAD_IN}(?:you can )?(?:stop (?:watching|checking|looking|tracking)|(?:don't|do not) (?:watch|track|check)|no need to (?:watch|track|check))\\b(?: (?:it|that|this|the (?:fare|flight|price)|fares|flights))?(?: (?:any ?more|please|now))*$`);
const LOWER = /\bkeep (?:watching|looking|waiting|checking|an eye)\b|\bhold out\b|\blower\b|\bcheaper\b|\b(?:under|below|less than) \$?\d{2,4}\b|\btoo (?:expensive|much|pricey)\b|\b(?:wait|hold off)\b.*\b(?:for|until|till)\b.*\b(?:drops?|lower|cheaper|less|under|price|fare|\d{2,4})\b/;

export function answerFare(w: World, a: FareAsk, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  const said = readFor(w, a, s, pass);
  // "Grab it" is on the button, so it's clear enough even after they've wandered off.
  const about = pass === "now" || (pass === "before" && /\bgrab (?:it|that)\b/.test(t)) || /\b(?:flights?|fares?|tickets?|new york|watch(?:ing)?)\b/.test(t);
  if (pass !== "last" && !about) return null;

  if (STOP_WATCHING.test(t) && pass !== "last") {
    return [{ do: "nudge-status", key: "fare", status: "cancelled" }, say("Okay, I’ve stopped watching that one."), ask(null), offer(...nextUp(w, "flight", 3))];
  }
  if (said !== "asks" && LOWER.test(t) && (pass === "last" ? !NEGATED.test(t) && about : only(t, FARE_TALK))) {
    const named = /\$?(\d{2,4})\b/.exec(t);
    const target = named ? Number(named[1]) : 300;
    if (target >= FLIGHT.drop) return [say(`It’s already there. $${FLIGHT.drop} nonstop. Want it?`), ask(a), offer("Grab it", "Keep watching")];
    return [
      patch("fare", { target, state: "watching" }),
      watch(target),
      say(`Holding out for $${target}. If it starts climbing instead, I’ll tell you that too.`),
      remember({ key: "fare-style", topic: "money", text: "Would rather wait for a better fare", quote: raw }),
      ask(a, true),
      offer(...nextUp(w, "flight", 3)),
    ];
  }

  if (said === "yes") return bookFlight(w, a.side);
  if (said === "no") return [say("Okay, not booking it. I’ll keep an eye on it and text you if it drops again."), ask(null), offer(...nextUp(w, "flight", 3))];
  if (said === "mine") return [{ do: "nudge-status", key: "fare", status: "cancelled" }, say("Good, then I’ll stop watching it."), ask(null), offer(...nextUp(w, "flight", 3))];
  if (said === "wait") {
    return holdOn(w, a, s, { about: "Decide on the New York flight", line: `No rush. It’s still $${FLIGHT.drop}, and I’ll text you if it moves.` }, ["Grab it", "Keep watching"]);
  }

  const side = sideWanted(t);
  if (side) return [say(`${seatName(side)}, is open. Want it?`), ask({ ...a, side }), offer("Grab it", "Keep watching")];
  if (said === "asks" || pass === "last") {
    const line = askFare(w, a, t, pass);
    if (line) return [say(line), ask(a), offer("Grab it", "Keep watching")];
  }
  return null;
}

const EXTRA = /\b(?:bags?|luggage|suitcases?|carry-?ons?|legroom|upgrade|tickets?|seats|meals?|wi-?fi|passport|visa|lounge)\b/;

function askFare(w: World, a: FareAsk, t: string, pass: Pass): string | null {
  const is = (re: RegExp) => re.test(t);
  if (pass !== "last" && !only(t, OTHER_DAYS)) return null;
  if (pass === "last" && !is(/\b(?:it|flights?|fares?|tickets?|they|plane|airline)\b/) && !is(EXTRA)) return null;
  const { depart, arrive } = flightTimes(w);
  const low = Math.min(...FLIGHT.history);
  if (is(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:another|different|other) (?:days?|dates?|flights?|time)\b|\b(?:earlier|later|morning|evening|night) (?:flight|one)\b|\bday (?:before|after)\b|\bred-?eye\b/)) {
    return `The only one I’m watching is ${sayDay(depart, w.now)} at ${fmtTime(depart)}${event(w, "wedding") ? ", so you land the day before the wedding" : ""}.`;
  }
  if (is(/\b(?:did|have) (?:you|we|i)\b|\b(?:is|was) (?:it|that|this|the (?:flight|ticket))\b.*\b(?:booked|bought|done)\b/)) return "Not yet. I only buy on a clear yes.";
  if (is(/\bhow (?:do|can|would|should) i\b|\bwhat (?:do|should) i (?:say|do|text)\b/)) return "Text me “grab it” and the seat’s yours.";
  if (is(/\brefund|\bcancel|\bchange/)) return "You get 24 hours to change your mind for free. After that it’s a credit, not cash.";
  if (is(/\bwhat happens\b|\bwhat (?:will|would|do) you do\b|\bwhat if\b/)) return "I buy the seat, put the flight on your calendar, and text you when check-in opens.";
  if (is(/\bshould i\b|\bworth it\b|\bgood (?:price|deal|fare)\b|\b(?:is|was) (?:it|that|this) (?:good|cheap|ok|a (?:good )?deal)\b|\bwould you\b/)) return `I would. It hasn’t been under $${low} in two weeks until now.`;
  if (is(/\b(?:will|is|could|would|might|does|going)\b.*\b(?:drops?|lower|cheaper|rise|climb|go|change)\b/)) return `Nobody knows. It’s the lowest I’ve seen in two weeks, and it was $${FLIGHT.history.at(-1)} when you asked.`;
  if (is(/\bhow much\b|\bcosts?\b|\bprices?\b|\bpricey\b|\bexpensive\b/) && !is(/\b(?:you|plans?|subscription|a month|monthly)\b/)) return `$${FLIGHT.drop}, nonstop. It was $${FLIGHT.history.at(-1)} when you asked.`;
  if (is(/\bbags?\b|\bluggage\b|\bsuitcase|\bcarry-?on/)) return "You’d add bags at check-in. I’ll text you when it opens, the day before.";
  if (is(/\b(?:tickets|seats)\b|\b(?:for|of) (?:us|two|2|three|3)\b/)) return `I can only buy your own seat in this demo. It’s $${FLIGHT.drop}.`;
  if (is(/\bseat\b|\bwindow\b|\baisle\b/)) return `${seatName(a.side ?? usual(w))}, is open.${!a.side && usual(w) === "window" ? " You like the window." : ""}`;
  if (is(/\bhow long\b/) && is(/\b(?:flight|it|fly)\b/)) return `About five and a half hours. It leaves at ${fmtTime(depart)} and lands at ${fmtTime(arrive)}, New York time.`;
  if (is(/\bwhen\b|\bwhat (?:time|day)\b|\b(?:land|leave|depart|arrive)s?\b|\bhow long\b/)) return `${sayDay(depart, w.now)} at ${fmtTime(depart)}, landing at ${fmtTime(arrive)}.`.replace(/^t/, "T");
  if (is(/\bairline\b|\bwhich flight\b|\bwho\b|\bnonstop\b|\bdirect\b/)) return `${FLIGHT.airline} ${FLIGHT.flight.split(" ")[1]}, nonstop.`;
  return pass === "last" ? `I can’t tell you that from here. It’s still $${FLIGHT.drop}.` : null;
}

function bookFlight(w: World, side?: Side): Step[] {
  const { depart, arrive } = flightTimes(w);
  const window = (side ?? usual(w)) === "window";
  const seat = window ? SEAT.window : SEAT.aisle;
  const checkin = depart - DAY;
  return [
    patch("fare", { state: "booked", seat, code: FLIGHT.code }),
    say(side ? `Booked. You’re in ${seatName(side)}.` : window ? "Booked. You’re in 14A, because you like the window." : "Booked. You’re in 21C, on the aisle. Tell me if you’d rather have a window."),
    { do: "nudge-status", key: "fare", status: "done", detail: `Booked at $${FLIGHT.drop}` },
    setEvent({ key: "flight-ny", title: `Flight to New York, ${FLIGHT.flight}`, start: depart, end: arrive, place: `SFO, seat ${seat}`, status: "confirmed" }),
    setNudge({ key: "checkin", title: "Check in for New York", at: checkin, detail: `Confirmation ${FLIGHT.code}`, status: "scheduled" }),
    say(`It’s on your calendar. Check-in opens ${sayDay(checkin, w.now)} at ${fmtTime(checkin, "short")} and I’ll text you then.`),
    ask({ id: "fare-done" }),
    offer(...(window ? [] : ["I always want the window"]), ...nextUp(w, "flight", 3)),
  ];
}

/* ------------------------------------------------------------ once it's booked */

const CANCEL = new RegExp(`^${LEAD_IN}(?:cancel|undo|return|refund|get rid of|drop|scrap)(?: (?:it|that|this|(?:the|my|that|this) (?:flight|ticket|fare|booking|seat|trip)(?: to new york)?))?(?: (?:after all|again|now|then|please))*$`);

/** Changes to a flight that's already booked, and questions about it. */
export function answerTicket(w: World, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  const e = event(w, "flight-ny");
  if (!e || pass === "last") return null;
  if (pass === "before" && !/\b(?:flight|ticket|fare|seat|new york|window|aisle)\b/.test(t)) return null;
  const done = (line: string): Step[] => [say(line), ask({ id: "fare-done" }), offer(...nextUp(w, "flight", 3))];

  if (CANCEL.test(t)) return cancelFlight(w);
  const side = sideWanted(t);
  if (side) {
    const seat = SEAT[side];
    if (e.place?.endsWith(seat)) return done(`You’re already ${side === "window" ? "by the window" : "on the aisle"}, in ${seat}.`);
    return [patch("fare", { seat }), setEvent({ key: e.key, title: e.title, start: e.start, end: e.end, place: `SFO, seat ${seat}`, status: "confirmed" }), ...done(`Moved you to ${seatName(side)}.`)];
  }
  if (new RegExp(`^${LEAD_IN}(?:keep|leave) (?:it|that|the flight)(?: (?:as (?:it )?is|there|alone|booked))?$`).test(t)) return [say("Then it stands."), ask(null), offer(...nextUp(w, "flight", 3))];
  if (pass === "now" && readReply(w, s) === "no") return [say("It’s booked already. You can still change your mind for free today. Cancel it, or leave it?"), ask({ id: "fare-done" }), offer("Cancel it", "Leave it")];
  if (!only(t, FARE_QUESTIONS)) return null;
  if (/^what time is it(?: (?:now|right now))?$/.test(t)) return null;
  const when = `${sayDay(e.start, w.now)} at ${fmtTime(e.start)}`;
  if (/^(?:grab|book|buy|take|get)\b|\b(?:is|was) (?:it|that|the (?:flight|ticket))\b.*\b(?:booked|bought|done)\b|\b(?:did|have) you\b/.test(t)) return done(`It’s booked, ${when}. ${e.place?.replace(/^.*seat/, "Seat")}.`);
  const line = readReply(w, s) === "asks" ? askFare(w, { id: "fare", side: e.place?.endsWith(SEAT.aisle) ? "aisle" : "window" }, t, "now") : null;
  if (!line) return null;
  return done(/\bseat\b|\bwindow\b|\baisle\b/.test(t) ? `You’re in ${e.place?.replace(/^.*seat /, "")}, leaving ${when}.` : line);
}

/** Free within a day of buying it, and a credit after that. */
export function cancelFlight(w: World): Step[] {
  const bought = w.messages.findLast((m) => m.kind === "card" && m.key === "fare")?.at ?? w.now;
  return [
    patch("fare", { state: "dropped", seat: undefined, code: undefined }),
    { do: "event-cancel", key: "flight-ny" },
    { do: "nudge-status", key: "checkin", status: "cancelled" },
    say(w.now - bought < DAY ? `Cancelled. It’s inside the free 24 hours, so all $${FLIGHT.drop} goes back to your card.` : `Cancelled. It’s past the free 24 hours, so you get a $${FLIGHT.drop} credit instead of cash.`),
    ask(null),
    offer(...nextUp(w, "flight", 3)),
  ];
}
