import { addDays, at, dayDiff, DAYS, fmtSpoken, fmtTime, MINUTE, sayDay, weekday } from "../clock";
import { PACKAGE } from "../data";
import { ask, card, nextUp, offer, patch, played, remember, say, setNudge, skip, wait } from "../kit";
import { NEGATED, only, readReply, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import { capitalize } from "../text";
import type { SimTime, Step, World } from "../types";
import { conflict, event, memory, nudge, PHOTO_ALT } from "../world";

type Spot = "gate" | "door" | "neighbor";
const SPOTS: Record<Spot, { note?: string; done: string; stop: string; landed: string; memory?: string }> = {
  gate: { note: "Leave by the side gate", done: "Done. The driver has the note.", stop: "Behind the side gate", landed: "behind the side gate", memory: "Packages go behind the side gate" },
  door: { done: "Okay, front door it is. I’ll text you when they land.", stop: "At your door", landed: "at your front door" },
  neighbor: { note: "Leave next door", done: "Okay, next door it is. The driver has the note.", stop: "With your neighbor", landed: "with your neighbor", memory: "Packages can go next door" },
};

const window = (w: World): [SimTime, SimTime] => [at(w.base, 14, 10), at(w.base, 16, 10)];
const sayWindow = (w: World) => `between ${fmtSpoken(window(w)[0])} and ${fmtSpoken(window(w)[1])}`;
const OFFERS = ["Side gate is good", "I’ll be home"];

const stops = (w: World, last: { label: string; detail: string; done: boolean }) => [
  { label: "Left the warehouse", detail: `Reno, ${DAYS[weekday(addDays(w.base, -2))]}`, done: true },
  { label: "Reached Oakland", detail: "Last night, 9:40 PM", done: true },
  { label: "On the truck", detail: "8:12 AM", done: true },
  last,
];

export function parcel(w: World): Step[] {
  const watching = nudge(w, "package");
  const [from, to] = window(w);
  if (watching?.status === "done") {
    const spot = SPOTS[memory(w, "side-gate") ? "gate" : memory(w, "next-door") ? "neighbor" : "door"];
    return [say(`They landed ${spot.landed}. Nothing else is on its way.`), offer(...nextUp(w, "package", 3))];
  }
  if (watching?.status === "watching") {
    return [say(`Still on the truck, due ${sayWindow(w)}. Should the driver use the side gate?`), ask({ id: "package" }), offer(...OFFERS)];
  }

  const base = { kind: "tracking" as const, item: PACKAGE.item, carrier: PACKAGE.carrier, number: PACKAGE.number, window: [from, to] as [SimTime, SimTime] };
  if (w.now >= at(w.base, 14, 26)) {
    const landed = Math.min(w.now - 6 * MINUTE, at(w.base, 16, 2));
    return [
      played("package"),
      say(`Your ${PACKAGE.short} are here. They landed at ${fmtSpoken(landed)}.`),
      card({ ...base, stops: stops(w, { label: "At your door", detail: fmtTime(landed), done: true }), state: "delivered", deliveredAt: landed }, "package"),
      setNudge({ key: "package", title: `${capitalize(PACKAGE.short)} delivered`, trigger: "When they land", status: "done" }),
      ask(null),
      offer(...nextUp(w, "package", 3)),
    ];
  }

  const busy = conflict(w, from, to);
  return [
    played("package"),
    say(`Your ${PACKAGE.short} are on the truck.`),
    card({ ...base, stops: stops(w, { label: "Your door", detail: `${fmtTime(from, "bare")} – ${fmtTime(to)}`, done: false }), state: "moving" }, "package"),
    setNudge({ key: "package", title: `${capitalize(PACKAGE.short)} delivered`, trigger: "When they land", status: "watching" }),
    say(`They’ll land ${sayWindow(w)}${busy ? `, and you have ${busy.key === "marlow" ? "Marlow" : busy.title} at ${fmtSpoken(busy.start)}` : ""}. Should the driver use the side gate?`),
    ask({ id: "package" }),
    offer(...OFFERS),
  ];
}

const DELIVERY_TALK = wordList(SMALL_TALK, `
  gate gates side back front door doorstep porch step leave left drop put place behind by use tell driver them they they're neighbor neighbour neighbors neighbours neighbor's neighbour's next with
  home here there in out all day be when lands land arrives arrive comes come it'll package packages parcel box shoes text know let we we'll we're someone i'm am work working office
`);
const DELIVERY_QUESTIONS = wordList(DELIVERY_TALK, `
  what what's when when's where where's who who's how why is are does do did will has have can long far away eta coming arriving tracking number carrier driver's delivering exactly still inside ordered order from today
  get gets getting arrived landed delivered deliver delivery option options choice choices else other yet sign signature need big heavy much cost safe stolen rain wet dry
`);
/** They'd like it on another day, or at another time. */
const RESCHEDULE = /\b(?:reschedule|postpone|delay|redeliver|different day|another day|(?:hold|keep) (?:it|them|the (?:package|parcel|box))|not today|(?:tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|later|earlier|next week)(?: instead)?)\b/;

export function answerPackage(w: World, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  if (pass === "before" || nudge(w, "package")?.status !== "watching") return null;
  const about = only(t, DELIVERY_TALK) || (pass === "last" && t.split(" ").length <= 8);
  const asked = (line: string) => [say(`${line} Side gate, or will you be home?`), ask({ id: "package" }), offer(...OFFERS)];
  // "No, I'll be there": the no is to the gate.
  if (about && /^(?:no|nah|nope)?[, ]*(?:i'll|we'll|i'm|i am|we're|someone(?:'ll|'s| will| is)?|i will|we will)(?: going to)?(?: be)? (?:home|here|there|in|around)\b/.test(t)) return deliver(w, "door", s);
  if (/\b(?:not|won't|isn't|aren't) (?:be |going to be )?(?:home|here|there|in)\b|\b(?:at|be at|in) (?:work|the office)\b/.test(t) && (about || only(t, DELIVERY_QUESTIONS))) return asked("Then the gate’s the safe choice.");
  if (RESCHEDULE.test(t) && only(t, wordList(DELIVERY_QUESTIONS, "reschedule postpone delay redeliver different another hold keep not tomorrow later earlier next week move change to for monday tuesday wednesday thursday friday saturday sunday"))) {
    return asked("It’s on the truck already, so today’s the day.");
  }
  if (about && !NEGATED.test(t)) {
    if (/\bgate\b/.test(t)) return deliver(w, "gate", s);
    if (/\bneighbou?r|\bnext door\b/.test(t)) return deliver(w, "neighbor", s);
    if (/\b(?:front|door|doorstep|porch|home|here)\b|^(?:just )?(?:text me|let me know)\b/.test(t) && !/\?\s*$/.test(s.raw)) return deliver(w, "door", s);
  }
  switch (readReply(w, s, pass)) {
    case "yes":
      return deliver(w, "gate", s);
    case "no":
    case "mine":
      return deliver(w, "door", s);
    case "wait":
      return [say(`No rush. They’re due ${sayWindow(w)}.`), ask({ id: "package" }), offer(...OFFERS)];
    case "asks": {
      if (!only(t, DELIVERY_QUESTIONS)) return null;
      const is = (re: RegExp) => re.test(t);
      if (is(/\b(?:options?|choices?|else)\b/)) return [say("Behind the side gate, at your front door, or with a neighbor. Which one?"), ask({ id: "package" }), offer(...OFFERS, "Leave it with a neighbor")];
      const line = is(/\bsign(?:ature)?\b/)
        ? "Nobody has to sign."
        : is(/\binside\b.*\?|\bleave (?:it|them) (?:in|inside)\b/) && !is(/\bwhat/)
          ? "The driver can’t come inside."
          : is(/\b(?:safe|stolen|rain|wet|dry)\b/)
            ? "The gate keeps them off the street and out of the rain."
            : is(/\b(?:cost|much)\b/)
              ? "Delivery’s free, and so is the gate."
              : is(/\bwho\b|\bcarrier\b|\bnumber\b|\bdriver\b/)
                ? `${PACKAGE.carrier} has them. The number is ${PACKAGE.number}.`
                : is(/\bwhat(?:'s| is)? (?:in|inside)\b|\bwhat did i\b|\bwhat is it\b|\bbig\b|\bheavy\b/)
                  ? `It’s your ${PACKAGE.short}, one box.`
                  : is(/\b(?:arrived?|landed|delivered|here|yet)\b/) && !is(/\bwhen\b|\btime\b/)
                    ? `Not yet. They’re on the truck, due ${sayWindow(w)}.`
                    : is(/\bwhen\b|\btime\b|\blong\b|\beta\b|\bwhere\b|\bfar\b|\btoday\b|\bstill\b/)
                      ? `On the truck now, and due ${sayWindow(w)}.`
                      : null;
      return line ? asked(line) : null;
    }
    default:
      return null;
  }
}

function deliver(w: World, where: Spot, s: Said): Step[] {
  const spot = SPOTS[where];
  const landing = at(w.base, 14, 26);
  const minutes = w.now < at(w.base, 14, 5) ? Math.round((landing - w.now) / MINUTE) : 12;
  const landed = w.now + minutes * MINUTE;
  const run = event(w, "run");
  const tail = run && dayDiff(run.start, w.now) === 1 ? ` Just in time for your run with Sam ${sayDay(run.start, w.now)}.` : "";
  return [
    ...(spot.note ? [patch("package", { note: spot.note })] : []),
    say(spot.done),
    ...(spot.memory ? [remember({ key: where === "gate" ? "side-gate" : "next-door", topic: "places", text: spot.memory, quote: s.raw })] : []),
    wait(1100),
    skip(minutes),
    ...(where === "gate" ? [{ do: "photo" as const, photo: "doorstep" as const, alt: PHOTO_ALT.doorstep }] : []),
    patch("package", { state: "delivered", deliveredAt: landed, stops: stops(w, { label: spot.stop, detail: fmtTime(landed), done: true }) }),
    { do: "nudge-status", key: "package", status: "done", detail: `${fmtTime(landed)}` },
    say(`Delivered at ${fmtSpoken(landed)}.${tail}`),
    ask(null),
    offer(...nextUp(w, "package", 3)),
  ];
}

/** "Did it arrive?" and "where did they leave it?", once nothing is being asked about it. */
export function parcelNews(w: World, t: string): Step[] | null {
  const n = nudge(w, "package");
  const shown = w.messages.findLast((m) => m.kind === "card");
  const here = /^where(?:'s| is| are) (?:it|they|them)(?: now)?$/.test(t) && shown?.kind === "card" && shown.card.kind === "tracking";
  if (!n || !/^(?:did|has|have|is|are|was|were|where|where's|when|what time|any (?:sign|news))\b/.test(t) || (!here && !/\b(?:arrived?|land(?:ed)?|delivered|come|came|here|leave it|left it|leave them|left them|put it|put them|get here|got here)\b/.test(t))) return null;
  if (!only(t, wordList(DELIVERY_QUESTIONS, "came got was were any sign news they them"))) return null;
  if (n.status !== "done") return parcel(w);
  const spot = SPOTS[memory(w, "side-gate") ? "gate" : memory(w, "next-door") ? "neighbor" : "door"];
  return [say(`Yes. They landed ${spot.landed}${n.detail ? ` at ${n.detail.replace(/ [AP]M$/, "")}` : ""}.`.replace(/^Yes\. (?=.*)/, /^(?:where|when|what)/.test(t) ? "" : "Yes. ")), offer(...nextUp(w, "package", 3))];
}
