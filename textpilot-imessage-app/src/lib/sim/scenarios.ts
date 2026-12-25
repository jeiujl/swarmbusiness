import {
  addDays, at, DAY, dayDiff, dayStart, fmtSpoken, fmtTime, HOUR, isWeekend, MINUTE, partOfDay, sameDay, sayClock, sayDay, sayDuration, weekday, DAYS,
} from "./clock";
import {
  FLIGHT, MARLOW, PACKAGE, RECEIPT, receiptTotals, RESTAURANTS, SCENARIOS, SKIP, WEATHER, CUISINE_WORDS,
  type Cuisine, type Restaurant,
} from "./data";
import {
  ask, card, isFresh, isNo, isYes, nextUp, offer, patch, played, plural, remember, say, setEvent, setNudge, setTask, skip, spell, wait,
} from "./kit";
import { capitalize, joinNames, money, pick } from "./text";
import type { AgendaItem, Ask, MealKind, OutboundCard, ScenarioId, SimTime, SplitShare, Step, World } from "./types";
import { parseParty, parseWhen, type When } from "./when";
import { conflict, event, eventsOn, memory, nudge, PHOTO_ALT, task } from "./world";

export function runScenario(w: World, id: ScenarioId): Step[] {
  switch (id) {
    case "dinner":
      return table(w, { party: 4, when: parseWhen("Friday", w.now), scenario: true });
    case "flight":
      return fare(w);
    case "receipt":
      return receipt(w);
    case "briefing":
      return briefing(w);
    case "package":
      return parcel(w);
    case "call":
      return call(w);
  }
}

/* ================================================================ dinner */

export type TableRequest = {
  party?: number;
  when?: When;
  cuisine?: Cuisine;
  meal?: MealKind;
  /** Someone the visitor named, so allergies are only applied when they matter. */
  withJake?: boolean;
  /** Dollars a person, when they said something about price. */
  cap?: number;
  scenario?: boolean;
};

type Clock = [hour: number, minute: number];
const MEAL: Record<MealKind, { time: Clock; first: Clock; last: Clock; minutes: number }> = {
  breakfast: { time: [8, 30], first: [7, 30], last: [11, 0], minutes: 60 },
  brunch: { time: [11, 0], first: [9, 0], last: [14, 0], minutes: 90 },
  lunch: { time: [12, 30], first: [11, 30], last: [14, 30], minutes: 60 },
  dinner: { time: [19, 30], first: [17, 30], last: [21, 45], minutes: 120 },
  drinks: { time: [18, 0], first: [16, 0], last: [22, 30], minutes: 90 },
};

const dinnerKey = (start: SimTime) => `table-${dayStart(start) / DAY}`;
const areaOf = (w: World, r: Restaurant) => (memory(w, "home") ? `${r.miles} mi from home` : "The Mission");
const budgetOf = (w: World) => {
  const m = /\$(\d+)/.exec(memory(w, "dinner-budget")?.text ?? "");
  return m ? Number(m[1]) : undefined;
};
const jakeCant = (w: World) => Boolean(memory(w, "jake-shellfish"));
const youCant = (w: World) => w.memories.some((m) => m.key !== "jake-shellfish" && /allergic.*(shellfish|shrimp|seafood)|can’t eat (shellfish|shrimp|seafood)/i.test(m.text));
const meatFree = (w: World) => /vegetarian|vegan/i.test(memory(w, "diet")?.text ?? "");

function places(w: World, o: { meal: MealKind; cuisine?: Cuisine; cap?: number; tried?: string[]; jake: boolean }): Restaurant[] {
  const noShellfish = youCant(w) || (o.jake && jakeCant(w));
  return RESTAURANTS.filter(
    (r) =>
      r.meals.includes(o.meal) &&
      (!o.cuisine || r.cuisine === o.cuisine) &&
      (!noShellfish || !r.shellfish) &&
      (!meatFree(w) || r.vegetarian) &&
      (o.cap === undefined || r.price <= o.cap) &&
      !o.tried?.includes(r.name),
  ).sort((a, b) => (o.meal === "drinks" ? Number(b.cuisine === "bar") - Number(a.cuisine === "bar") : 0));
}

function whyThis(w: World, r: Restaurant, jake: boolean): string | undefined {
  if (jake && jakeCant(w) && !r.shellfish) return "No shellfish, so Jake’s fine";
  if (meatFree(w) && r.vegetarian) return "Good without meat";
  if (budgetOf(w) !== undefined) return `Under $${budgetOf(w)} a person`;
  if (r.shellfish) return "Best raw bar near you";
  return undefined;
}

/** "Friday at 7:30", "tonight at 7:30" */
const sayWhen = (t: SimTime, now: SimTime) => `${sayDay(t, now)} at ${fmtSpoken(t)}`;

export function table(w: World, req: TableRequest): Step[] {
  const meal = req.meal ?? "dinner";
  const hours = MEAL[meal];
  const party = req.party ?? 2;
  const steps: Step[] = req.scenario ? [played("dinner")] : [];

  if (party > 12) {
    const title = `Find a private room for ${party}`;
    return [
      say(`${party} is past what I can hold by text. That’s a private room, and someone has to call.`),
      say("Want it on your list?"),
      ask({ id: "save-as", text: title }),
      offer("Add it to my list", "Make it 12 instead"),
    ];
  }

  const day = req.when?.day ?? dayStart(w.now);
  const early = memory(w, "dinner-time") && meal === "dinner";
  const named = req.when?.at && (req.when.explicitTime || req.when.part === undefined);
  let start: SimTime = named ? req.when!.at! : at(day, early ? 18 : hours.time[0], early ? 15 : hours.time[1]);

  if (start <= w.now + 20 * MINUTE) {
    if (sameDay(start, w.now) && at(day, hours.last[0], hours.last[1]) > w.now + 40 * MINUTE && !named) {
      start = Math.ceil((w.now + 45 * MINUTE) / (15 * MINUTE)) * 15 * MINUTE;
    } else {
      return [
        say(`${fmtTime(start, "short")} has already gone by today. Tomorrow instead?`),
        ask({ id: "table", place: "", party, start: addDays(start, 1), meal, tried: [], jake: party > 2 }),
        offer(`Tomorrow at ${fmtSpoken(start)}`, "Never mind"),
      ];
    }
  }

  const first = at(start, hours.first[0], hours.first[1]);
  const last = at(start, hours.last[0], hours.last[1]);
  let clock = "";
  if (start < first && named) clock = `Nobody good seats that early. ${fmtSpoken(first)} is the first table. `;
  if (start > last && named) clock = `Kitchens close by then. ${fmtSpoken(last)} is the last table. `;
  start = Math.min(Math.max(start, first), last);

  const existing = event(w, dinnerKey(start));
  if (existing && meal === "dinner") {
    return [
      say(`You already have ${existing.title.replace(/^Dinner at /, "")} ${sayWhen(existing.start, w.now)}. Want me to change that one?`),
      ask({ id: "table-done", key: existing.key, place: existing.title.replace(/^Dinner at /, ""), party, start: existing.start, meal }),
      offer("Something earlier", "Cancel it", "No, keep it"),
    ];
  }

  // Jake only matters if there could be a Jake at the table.
  const jake = req.withJake ?? party > 2;
  const cap = req.cap ?? budgetOf(w);
  let options = places(w, { meal, cuisine: req.cuisine, cap, jake });
  if (!options.length) options = places(w, { meal, cuisine: req.cuisine, jake });

  if (!options.length && req.cuisine) {
    const risky = RESTAURANTS.find((r) => r.cuisine === req.cuisine && r.meals.includes(meal));
    if (risky?.shellfish && jake && jakeCant(w)) {
      return [
        ...steps,
        say(`${risky.name} is the good one, but it’s heavy on shellfish and Jake can’t have it. Is Jake coming?`),
        ask({ id: "table", place: risky.name, party, start, meal, tried: [risky.name], jake, risky: true }),
        offer("Jake’s not coming", "Somewhere safer"),
      ];
    }
    options = places(w, { meal, jake });
  }
  if (!options.length) options = RESTAURANTS.filter((r) => r.meals.includes(meal));

  // 8:00 is always gone.
  if (named && meal === "dinner" && start === at(start, 20)) {
    clock = "8 is gone, but 8:15 is open. ";
    start += 15 * MINUTE;
  }

  const r = options[0];
  const who = party === 1 ? "A seat for one" : `${capitalize(spell(party))} people`;
  const lead = [`On it. ${who}, ${sayDay(start, w.now)}${memory(w, "home") ? ", close to home" : ""}.`];
  const without = places(w, { meal, cuisine: req.cuisine, cap, jake: false })[0];
  if (jake && jakeCant(w) && without?.shellfish) lead.push("Skipping the oyster places in case Jake’s coming.");
  else if (meatFree(w)) lead.push("Keeping it vegetarian.");
  else if (cap !== undefined) lead.push(`Staying under $${cap} a person.`);

  const busy = conflict(w, start, start + hours.minutes * MINUTE);
  const clash = busy ? ` You have ${busy.title} until ${fmtSpoken(busy.end)}, so it’s tight.` : "";

  return [
    ...steps,
    say(lead.join(" ")),
    card(reservation(w, r, party, start, jake), "table"),
    say(`${clock}${r.name} can do ${fmtSpoken(start)} and will hold it for half an hour.${clash} Want it?`),
    ask({ id: "table", place: r.name, party, start, meal, tried: [r.name], jake }),
    offer("Book it", "Something earlier", "Somewhere cheaper"),
  ];
}

const reservation = (w: World, r: Restaurant, party: number, start: SimTime, jake: boolean) => ({
  kind: "reservation" as const,
  place: r.name,
  detail: r.detail,
  area: areaOf(w, r),
  party,
  start,
  price: r.price,
  why: whyThis(w, r, jake),
  state: "held" as const,
  heldUntil: w.now + 30 * MINUTE,
});

function answerTable(w: World, a: Extract<Ask, { id: "table" }>, t: string, raw: string): Step[] | null {
  // About something else entirely, or a request of its own.
  if (isFresh(t) || /\b(?:flight|fare|package|parcel|receipt|weather|reminder|my call|meeting)\b/.test(t)) return null;
  const hours = MEAL[a.meal];
  const current = RESTAURANTS.find((r) => r.name === a.place);

  if (!current) {
    // The first time asked for was already in the past.
    if (isNo(t)) return [say("No problem."), ask(null), offer(...nextUp(w, "dinner"))];
    if (isYes(t) || /tomorrow/.test(t)) return table(w, { party: a.party, meal: a.meal, when: { at: a.start, day: dayStart(a.start), explicitDay: true, explicitTime: true, rest: "" } });
    return null;
  }

  if (a.risky) {
    if (/^book\b/.test(t)) {
      return [card(reservation(w, current, a.party, a.start, false), "table"), ...bookTable(w, { ...a, risky: undefined, jake: false }, current)];
    }
    if (/not coming|isn't coming|without jake|anyway|just us|no jake/.test(t) || isNo(t)) {
      return [
        say(`Then you’re set. ${current.name} can do ${fmtSpoken(a.start)}.`),
        card(reservation(w, current, a.party, a.start, false), "table"),
        ask({ ...a, risky: undefined, jake: false }),
        offer("Book it", "Something earlier", "Somewhere cheaper"),
      ];
    }
    if (/safer|somewhere else|coming/.test(t) || isYes(t)) return swap(w, a, places(w, { meal: a.meal, jake: true, tried: a.tried, cap: budgetOf(w) })[0], "Somewhere Jake can eat, then.");
    return null;
  }

  if (/\b(?:cheap|cheaper|less expensive|budget|pricey|too expensive|too much)\b/.test(t)) {
    const cap = 25;
    const r = current.price <= cap ? undefined : places(w, { meal: a.meal, jake: a.jake, cap, tried: a.tried })[0];
    if (!r) return [say(`${a.place} is the cheapest I’d trust with ${spell(a.party)} people. It’s about $${current.price} each. Want it?`), offer("Book it", "Something earlier")];
    return [
      remember({ key: "dinner-budget", topic: "money", text: `Keep dinners under $${cap} a person`, quote: raw }),
      ...swap(w, a, r, `${r.name} is about $${r.price} each instead of $${current.price}.`),
    ];
  }

  if (/\bearl(?:y|ier)\b|\bsooner\b|\bbefore that\b/.test(t)) {
    const first = at(a.start, hours.first[0], hours.first[1]);
    const next = Math.max(first, a.start - 75 * MINUTE);
    if (next === a.start || next <= w.now) return [say(`${fmtSpoken(a.start)} is the first table they have. Take it?`), offer("Book it", "Somewhere else")];
    return [
      ...retime(w, a, next, `They have ${fmtSpoken(next)} too. Quieter, and you’d be home by ${fmtSpoken(Math.ceil((next + (hours.minutes + 30) * MINUTE) / (30 * MINUTE)) * 30 * MINUTE)}.`),
      ...(a.meal === "dinner" ? [remember({ key: "dinner-time", topic: "preferences", text: "Likes dinner before 7", quote: raw })] : []),
    ];
  }
  if (/\blater\b|\bafter that\b/.test(t) && !/\bremind\b/.test(t)) {
    const last = at(a.start, hours.last[0], hours.last[1]);
    const next = Math.min(last, a.start + 75 * MINUTE);
    if (next === a.start) return [say(`${fmtSpoken(a.start)} is the last table they have. Take it?`), offer("Book it", "Somewhere else")];
    return retime(w, a, next, `${fmtSpoken(next)} is open too.`);
  }

  const cuisine = CUISINE_WORDS.find(([re]) => re.test(t))?.[1];
  if (cuisine && t.split(" ").length <= 8) {
    if (cuisine === current.cuisine) return [say(`${a.place} is the one I’d pick for that. ${fmtSpoken(a.start)} is still yours. Take it?`), offer("Book it", "Something earlier", "Somewhere cheaper")];
    const r = places(w, { meal: a.meal, cuisine, jake: a.jake })[0];
    if (r) return swap(w, a, r, `${r.name}, then. ${r.detail}, ${r.miles} miles away.`);
    return [patch("table", { state: "released" }), ...table(w, { party: a.party, meal: a.meal, cuisine, withJake: a.jake, when: { at: a.start, day: dayStart(a.start), explicitDay: true, explicitTime: true, rest: "" } })];
  }

  if (/\b(?:somewhere|something|anywhere|someplace) (?:else|different|new)\b|\banother (?:place|one|option)\b|\bother (?:options?|places?)\b|\bdifferent (?:place|restaurant|one)\b|\bwhat else\b/.test(t)) {
    const r = places(w, { meal: a.meal, jake: a.jake, tried: a.tried, cap: budgetOf(w) })[0];
    if (!r) return [say(`That’s everyone I’d send you to. ${a.place} is still holding your table.`), offer("Book it")];
    return swap(w, a, r, `How about ${r.name}? ${r.detail}, about $${r.price} each.`);
  }

  const party = /\b(?:make it|we're|we are|now|actually|for|there(?:'s| are))\b/.test(t) ? (parseParty(t) ?? numberIn(t)) : undefined;
  const when = parseWhen(bareTime(raw, a.meal), w.now, { meal: a.meal === "drinks" ? "dinner" : a.meal });
  if ((when.explicitTime || when.explicitDay) && t.split(" ").length <= 9) {
    const base = when.explicitDay ? when.day! : dayStart(a.start);
    const clock = when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : a.start - dayStart(a.start);
    const next = Math.min(Math.max(base + clock, at(base, ...hours.first)), at(base, ...hours.last));
    if (next <= w.now) return [say("That’s already gone by. Any other time?"), offer("Book it", "Something later")];
    return retime(w, a, next, next === base + clock ? `${capitalize(sayWhen(next, w.now))} works.` : `Closest they have is ${sayWhen(next, w.now)}.`);
  }
  if (party === a.party) return [say(`It’s already for ${party}. Book it?`), offer("Book it", "Something earlier", "Somewhere cheaper")];
  if (party && party <= 12) {
    return [
      patch("table", { party }),
      say(`Now it’s a table for ${party}. Same time. Book it?`),
      ask({ ...a, party }),
      offer("Book it", "Something earlier"),
    ];
  }

  if (isYes(t) || /\b(?:book|reserve|take|grab|get|confirm|lock)\b.*\b(?:it|that|this|table)\b|^book\b/.test(t)) return bookTable(w, a, current);
  if (isNo(t)) {
    return [patch("table", { state: "released" }), say("Let it go. Nothing’s booked."), ask(null), offer(...nextUp(w, "dinner", 3))];
  }
  return null;
}

/**
 * "What about 9?" only names a time because a table is on hold. A number the
 * kitchen isn't open for ("make it 4") is left alone, so it reads as people.
 */
function bareTime(raw: string, meal: MealKind): string {
  const m = /^(?:(?:what|how) about|can (?:they|we) do|do they have|is there|maybe|or|make it|try)?\s*(\d{1,2})(:\d{2})?\s*([ap]m)?\s*(?:ish)?\s*\??$/i.exec(raw.trim());
  if (!m) return raw;
  const h = Number(m[1]);
  const open = [h, h + 12].some((x) => x >= MEAL[meal].first[0] && x <= MEAL[meal].last[0]);
  return m[2] || m[3] || open ? `at ${m[1]}${m[2] ?? ""}${m[3] ?? ""}` : raw;
}

const numberIn = (t: string) => {
  const m = /\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:am|pm|:))/.exec(t);
  if (!m) return undefined;
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const n = Number(m[1]);
  return Number.isNaN(n) ? words.indexOf(m[1]) : n;
};

function retime(w: World, a: Extract<Ask, { id: "table" }>, start: SimTime, lead: string): Step[] {
  return [
    patch("table", { start, heldUntil: w.now + 30 * MINUTE }),
    say(`${lead} Want it?`),
    ask({ ...a, start }),
    offer("Book it", "Somewhere cheaper", "Never mind"),
  ];
}

function swap(w: World, a: Extract<Ask, { id: "table" }>, r: Restaurant | undefined, lead: string): Step[] {
  if (!r) return [say(`That’s everyone I’d send you to. ${a.place} is still holding your table.`), offer("Book it", "Never mind")];
  return [
    ...(a.risky ? [] : [patch("table", { state: "released" })]),
    say(lead),
    card(reservation(w, r, a.party, a.start, a.jake), "table"),
    say(`Also open at ${fmtSpoken(a.start)}. Want it?`),
    ask({ ...a, place: r.name, tried: [...a.tried, r.name], risky: undefined }),
    offer("Book it", "Something earlier", "Never mind"),
  ];
}

function bookTable(w: World, a: Extract<Ask, { id: "table" }>, r: Restaurant): Step[] {
  const end = a.start + MEAL[a.meal].minutes * MINUTE;
  const leave = a.start - 25 * MINUTE;
  const key = a.meal === "dinner" ? dinnerKey(a.start) : `${a.meal}-${dayStart(a.start) / DAY}`;
  const label = a.meal === "drinks" ? "Drinks" : capitalize(a.meal);
  return [
    patch("table", { state: "booked" }),
    say(`Booked. ${r.name}, ${sayWhen(a.start, w.now)}, table for ${a.party}.`),
    setEvent({ key, title: `${label} at ${r.name}`, start: a.start, end, place: `${r.miles} mi from home`, status: "confirmed" }),
    ...(leave > w.now ? [setNudge({ key: `leave-${key}`, title: `Leave for ${r.name}`, at: leave, detail: "25 minutes door to table", status: "scheduled" })] : []),
    say(leave > w.now ? `It’s on your calendar, and I’ll text you at ${fmtSpoken(leave)} when it’s time to leave.` : "It’s on your calendar. You should head out now."),
    remember({ key: "dinner-spot", topic: "places", text: `${r.name} works for ${a.party === 1 ? "one" : `a table of ${a.party}`}`, source: "The table you just booked" }),
    ask({ id: "table-done", key, place: r.name, party: a.party, start: a.start, meal: a.meal }),
    offer(...(a.party >= 3 ? ["Text the group"] : a.party === 2 ? ["Text Sam"] : []), ...nextUp(w, "dinner", 2)),
  ];
}

function answerTableDone(w: World, a: Extract<Ask, { id: "table-done" }>, t: string, raw: string): Step[] | null {
  if (!event(w, a.key)) return null;
  if (/\b(?:text|tell|message|invite|let)\b.*\b(?:group|everyone|them|guys|friends|people|others)\b/.test(t) || (a.party === 2 && /^text sam$/.test(t))) {
    const oysters = RESTAURANTS.find((r) => r.name === a.place)?.shellfish ?? false;
    // Jake isn't invited to a place he can't eat at.
    const friends = ["Jake", "Sam", "Ana"].filter((n) => n !== "Jake" || !(oysters && jakeCant(w)));
    const names = a.party === 2 ? ["Sam"] : friends.slice(0, a.party - 1);
    const jake = names.includes("Jake") && jakeCant(w) ? " Jake, no shrimp anywhere on the menu." : "";
    const body = `${capitalize(MEAL_WORD[a.meal])} ${sayWhen(a.start, w.now)}, ${a.place}. Table’s under my name.${jake}`;
    return draft(w, {
      key: "group",
      to: joinNames(names),
      via: "text",
      body,
      reply: names.includes("Jake") ? { from: "Jake", text: jake ? "no shrimp?? im in" : "im in" } : { from: names[0], text: "yes! see you there" },
    }, names.length > 1 ? "Here’s what I’d send. Good to go?" : `Here’s what I’d send ${names[0]}. Good to go?`);
  }
  if (/^(?:something |a bit )?(?:earlier|later)$|\b(?:something|anything) (?:earlier|later)\b/.test(t) || /\b(?:change|move|push) (?:it|that|dinner|the (?:table|reservation))\b/.test(t)) {
    const when = parseWhen(raw, w.now, { meal: a.meal === "drinks" ? "dinner" : a.meal });
    const hours = MEAL[a.meal];
    const wanted = when.explicitTime && when.at !== undefined ? dayStart(a.start) + (when.at - dayStart(when.at)) : a.start + (/later/.test(t) ? 75 : -75) * MINUTE;
    const next = Math.min(Math.max(wanted, at(a.start, ...hours.first)), at(a.start, ...hours.last));
    const leave = next - 25 * MINUTE;
    return [
      patch("table", { start: next }),
      setEvent({ key: a.key, title: `${capitalize(MEAL_WORD[a.meal])} at ${a.place}`, start: next, end: next + hours.minutes * MINUTE, status: "confirmed" }),
      ...(leave > w.now ? [setNudge({ key: `leave-${a.key}`, title: `Leave for ${a.place}`, at: leave, detail: "25 minutes door to table", status: "scheduled" })] : []),
      say(`Moved to ${fmtSpoken(next)}. Calendar and nudge are updated.`),
      ask({ ...a, start: next }),
      offer(...(a.party >= 3 ? ["Text the group"] : []), ...nextUp(w, "dinner", 2)),
    ];
  }
  if (/^(?:cancel|cancel (?:it|that|dinner|the (?:table|reservation|dinner)))$/.test(t)) {
    return [
      patch("table", { state: "released" }),
      { do: "event-cancel", key: a.key },
      { do: "nudge-status", key: `leave-${a.key}`, status: "cancelled" },
      say(`Cancelled ${a.place}. It’s off your calendar too.`),
      ask(null),
      offer(...nextUp(w, "dinner", 3)),
    ];
  }
  if (/\bkeep it\b/.test(t) || isNo(t)) return [say("Then it stands."), ask(null), offer(...nextUp(w, "dinner", 3))];
  return null;
}

const MEAL_WORD: Record<MealKind, string> = { breakfast: "breakfast", brunch: "brunch", lunch: "lunch", dinner: "dinner", drinks: "drinks" };

/* ================================================================ flight */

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

export function fare(w: World): Step[] {
  const booked = event(w, "flight-ny");
  const watching = nudge(w, "fare");
  if (booked) {
    return [say(`You’re already on it. ${FLIGHT.airline} ${FLIGHT.flight.split(" ")[1]}, ${sayDay(booked.start, w.now)} at ${fmtTime(booked.start)}, $${FLIGHT.drop}.`), offer(...nextUp(w, "flight", 3))];
  }
  if (watching && watching.status === "watching") {
    return [say(`Still watching. It’s $${FLIGHT.drop} right now. Want it?`), ask({ id: "fare" }), offer("Grab it", "Keep watching")];
  }

  const { depart, arrive } = flightTimes(w);
  const wedding = event(w, "wedding");
  const price = FLIGHT.history.at(-1)!;
  return [
    played("flight"),
    say(`Got it. That’s SFO to New York${wedding ? " for Ana’s wedding" : ""}, nonstop. It’s $${price} today.`),
    card({ kind: "fare", from: FLIGHT.from, to: FLIGHT.to, toCity: FLIGHT.toCity, airline: FLIGHT.airline, flight: FLIGHT.flight, depart, arrive, price, target: FLIGHT.target, history: FLIGHT.history, state: "watching" }, "fare"),
    setNudge({ key: "fare", title: `SFO to JFK under $${FLIGHT.target}`, trigger: "When the fare drops", detail: "Checks every hour", status: "watching" }),
    say(`I’ll check every hour and text you the minute it’s under $${FLIGHT.target}.`),
    ...(wedding ? [remember({ key: "trip-ny", topic: "you", text: "Flying to New York for Ana’s wedding", source: "Your calendar" })] : []),
    wait(1100),
    skip(boundedSkip(w, SKIP.fare, 14)),
    patch("fare", { price: FLIGHT.drop, history: [...FLIGHT.history, FLIGHT.drop], state: "dropped" }),
    say(`It just dropped. $${FLIGHT.drop} nonstop, $${price - FLIGHT.drop} less than when you asked.`),
    { do: "nudge-status", key: "fare", status: "watching", detail: `Down to $${FLIGHT.drop}` },
    ask({ id: "fare" }),
    offer("Grab it", "Keep watching"),
  ];
}

function answerFare(w: World, t: string, raw: string): Step[] | null {
  if (/\b(?:keep (?:watching|looking|waiting)|hold (?:out|off)|wait|not yet|lower)\b/.test(t) || isNo(t)) {
    return [
      patch("fare", { target: 300, state: "watching" }),
      setNudge({ key: "fare", title: "SFO to JFK under $300", trigger: "When the fare drops", detail: "Checks every hour", status: "watching" }),
      say("Holding out for $300. If it starts climbing instead, I’ll tell you that too."),
      remember({ key: "fare-style", topic: "money", text: "Would rather wait for a better fare", quote: raw }),
      ask({ id: "fare" }),
      offer(...nextUp(w, "flight", 3)),
    ];
  }
  if (isYes(t) || /\b(?:grab|book|buy|get|take)\b(?:.*\b(?:it|that|one|ticket|flight)\b)?/.test(t)) {
    const { depart, arrive } = flightTimes(w);
    const window = memory(w, "seat-window");
    const seat = window ? "14A" : "21C";
    const checkin = depart - DAY;
    return [
      patch("fare", { state: "booked", seat, code: FLIGHT.code }),
      say(window ? "Booked. You’re in 14A, because you like the window." : "Booked. You’re in 21C, on the aisle. Tell me if you’d rather have a window."),
      { do: "nudge-status", key: "fare", status: "done", detail: `Booked at $${FLIGHT.drop}` },
      setEvent({ key: "flight-ny", title: `Flight to New York, ${FLIGHT.flight}`, start: depart, end: arrive, place: `SFO, seat ${seat}`, status: "confirmed" }),
      setNudge({ key: "checkin", title: "Check in for New York", at: checkin, detail: `Confirmation ${FLIGHT.code}`, status: "scheduled" }),
      say(`It’s on your calendar. Check-in opens ${sayDay(checkin, w.now)} at ${fmtTime(checkin, "short")} and I’ll text you then.`),
      ask(null),
      offer(...(window ? [] : ["I always want the window"]), ...nextUp(w, "flight", 3)),
    ];
  }
  return null;
}

/* =============================================================== receipt */

const FUNNY = [
  (amount: string) => `Invoice for one (1) lunch: ${amount}. Itemized: double birria, extra salsa, zero regrets.`,
  (amount: string) => `You owe me ${amount}. I accept cash, transfers, or a written apology to the guacamole.`,
  (amount: string) => `This is a formal notice. The churros have spoken. ${amount}, please.`,
];

function shares(even: boolean): SplitShare[] {
  const r = receiptTotals();
  if (even) {
    const half = Math.floor(r.total / 2);
    return [
      { who: "You", items: "Half of everything", cents: r.total - half },
      { who: "Jake", items: "Half of everything", cents: half },
    ];
  }
  return [
    { who: "You", items: "Carnitas plate, agua fresca, half the guac and churros", cents: r.you },
    { who: "Jake", items: "Double birria, tamarind soda, extra salsa, half the guac and churros", cents: r.jake },
  ];
}

const plainText = (even: boolean) => {
  const total = money(receiptTotals().total);
  const his = money(shares(even)[1].cents);
  return even ? `Lunch was ${total} with tip, so ${his} each.` : `Lunch was ${total} with tip. Your side is ${his}. The double birria did that.`;
};

export function receipt(w: World): Step[] {
  const total = money(receiptTotals().total);
  const done = nudge(w, "jake-pays");
  if (done) {
    return [
      say(done.status === "done" ? `That’s the ${RECEIPT.place} one again. Jake already paid you back for it.` : `That one’s already with Jake. I’ll tell you when it’s paid.`),
      offer(...nextUp(w, "receipt", 3)),
    ];
  }
  const even = /evenly/i.test(memory(w, "split-style")?.text ?? "");
  return [
    played("receipt"),
    say(`${RECEIPT.place}, ${total} with tax and tip.`),
    card({ kind: "split", place: RECEIPT.place, totalCents: receiptTotals().total, note: even ? "Split evenly" : "By what each of you ordered", shares: shares(even), state: "draft" }, "split"),
    say(even ? "Even split, the way you like it with Jake. Here’s the text:" : "I went by what you each ordered. Here’s the text to Jake:"),
    card({ kind: "outbound", to: "Jake", via: "text", body: plainText(even), state: "draft" }, "jake"),
    ask({ id: "receipt", even }),
    offer("Send it", "Make it funnier", even ? "Split by what we ordered" : "Just split it evenly"),
  ];
}

export const askForReceipt = (): Step[] => [
  say("Send me a photo of it and I’ll do the maths."),
  say("No receipt handy? Borrow this one."),
  ask({ id: "receipt-photo" }),
  offer(SCENARIOS.receipt.text),
];

function answerReceipt(w: World, a: Extract<Ask, { id: "receipt" }>, t: string, raw: string): Step[] | null {
  if (/\bfunn(?:y|ier)\b|\bjoke\b|\bplayful\b/.test(t)) {
    const amount = money(shares(a.even)[1].cents);
    const now = w.messages.findLast((m) => m.kind === "card" && m.key === "jake");
    const body = now?.kind === "card" && now.card.kind === "outbound" ? now.card.body : "";
    const i = FUNNY.findIndex((f) => f(amount) === body);
    return [
      patch("jake", { body: FUNNY[(i + 1) % FUNNY.length](amount) }),
      say(i < 0 ? "How’s that?" : "Okay, this one."),
      ask(a),
      offer("Send it", "Funnier", a.even ? "Split by what we ordered" : "Just split it evenly"),
    ];
  }
  if (/\beven(?:ly)?\b|\b50\/?50\b|\bfifty\b|\b(?:in )?half\b|\bequal(?:ly)?\b/.test(t)) return resplit(true);
  if (/\bwhat (?:we|each|everyone)\b.*\border|\bby item\b|\bitemi[sz]ed\b|\border(?:ed)?\b/.test(t)) return resplit(false);
  if (/\b(?:normal|plain|serious|back|original|shorter|simpler)\b/.test(t)) {
    return [patch("jake", { body: plainText(a.even) }), say("Back to the plain one."), ask(a), offer("Send it", "Make it funnier")];
  }
  const refused = isNo(t) || /\b(?:don't|do not|not|never|without) (?:send|text)/.test(t) || /\bnot yet\b/.test(t);
  if (!refused && (isYes(t) || /\bsend\b/.test(t))) {
    const his = money(shares(a.even)[1].cents);
    return [
      patch("jake", { state: "sent" }),
      patch("split", { state: "requested" }),
      say("Sent. I’ll keep an eye out for the money."),
      setNudge({ key: "jake-pays", title: `${his} from Jake`, trigger: "Until it’s paid", status: "watching" }),
      remember({ key: "split-style", topic: "money", text: a.even ? "Splits with Jake go evenly" : "Splits with Jake go by what you ordered", source: "How you split lunch" }),
      wait(1200),
      skip(SKIP.jakePays),
      patch("jake", { state: "replied", reply: { from: "Jake", text: "paid. worth every taco" } }),
      patch("split", { state: "paid" }),
      { do: "nudge-status", key: "jake-pays", status: "done", detail: "Paid" },
      say(`Jake paid you ${his}. You’re square.`),
      ask(null),
      offer(...nextUp(w, "receipt", 3)),
    ];
  }
  if (refused) {
    return [patch("jake", { state: "discarded" }), say("Okay, not sending it. The split’s here if you want it later."), ask(null), offer(...nextUp(w, "receipt", 3))];
  }
  const edit = /^(?:change it to|say|make it say|write)[: ]+(.+)$/i.exec(raw.trim());
  if (edit) return [patch("jake", { body: edit[1].replace(/^["“]|["”]$/g, "") }), say("Changed. Send it?"), ask(a), offer("Send it", "Make it funnier")];
  return null;

  function resplit(even: boolean): Step[] {
    if (even === a.even) return [say(even ? "It’s already even." : "That’s how it’s split now."), ask(a), offer("Send it", "Make it funnier")];
    const s = shares(even);
    return [
      patch("split", { shares: s, note: even ? "Split evenly" : "By what each of you ordered" }),
      patch("jake", { body: plainText(even) }),
      say(even ? `${money(s[1].cents)} each. I updated the text too.` : `Back to who ordered what. Jake’s side is ${money(s[1].cents)}.`),
      ask({ id: "receipt", even }),
      offer("Send it", "Make it funnier"),
    ];
  }
}

/* ============================================================== briefing */

export function agendaItems(w: World, day: SimTime, from = 0): AgendaItem[] {
  return eventsOn(w, day)
    .filter((e) => e.end > from)
    .map((e) => ({
      at: e.start,
      end: e.end,
      title: e.title,
      note: e.people?.length ? `with ${joinNames(e.people.map((p) => p.split(" ")[0]))}` : e.place,
      key: e.key === "marlow",
    }));
}

export const weatherFor = (w: World, day: SimTime) => (dayDiff(day, w.base) % 2 === 0 ? WEATHER.today : WEATHER.tomorrow);

export function briefing(w: World): Step[] {
  const items = agendaItems(w, w.now, w.now);
  const marlow = event(w, "marlow");
  const callAhead = marlow && sameDay(marlow.start, w.now) && marlow.start > w.now;
  const open = w.tasks.filter((x) => !x.done);
  const part = partOfDay(w.now);
  const n = items.length;

  const lead =
    n === 0
      ? `Good ${part}. Nothing left on the calendar today.`
      : callAhead
        ? n === 1
          ? `Good ${part}. One thing left today, and it matters.`
          : `Good ${part}. ${capitalize(spell(n))} things today. Your ${sayClock(marlow.start)} is the one that matters.`
        : `Good ${part}. ${n === 1 ? "One thing" : `${capitalize(spell(n))} things`} left today.`;

  const steps: Step[] = [
    played("briefing"),
    say(lead),
    card({ kind: "briefing", day: dayStart(w.now), weather: weatherFor(w, w.now), items, todo: open.slice(0, 3).map((x) => x.title) }, "briefing"),
  ];
  const daily = nudge(w, "briefing")?.status === "scheduled" ? [] : ["Send this every weekday at 7"];

  if (callAhead && !w.played.includes("call")) {
    return [
      ...steps,
      say("Priya’s still waiting on your answer about quarterly billing. Want me to prep you?"),
      ask({ id: "briefing" }),
      offer(SCENARIOS.call.text, ...daily, "What’s tomorrow look like?"),
    ];
  }
  const passport = task(w, "passport");
  if (passport && !passport.done && !event(w, "passport-hold")) {
    return [
      ...steps,
      say(`Your passport renewal is due in ${plural(Math.max(1, dayDiff(passport.due ?? w.now, w.now)), "day")}. Want me to hold 20 minutes for it?`),
      ask({ id: "briefing" }),
      offer("Hold 20 minutes", ...daily, "What’s tomorrow look like?"),
    ];
  }
  return [...steps, say("Nothing’s waiting on you."), ask({ id: "briefing" }), offer(...daily, "What’s tomorrow look like?", ...nextUp(w, "briefing", 1))];
}

function answerBriefing(w: World, t: string, raw: string): Step[] | null {
  if (/\b(?:every|each|daily|weekdays?|automatic)\b/.test(t)) {
    const when = parseWhen(raw, w.now, { meal: "breakfast" });
    const repeat = when.repeat ?? "weekdays";
    const clock = when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : 7 * HOUR;
    let first = dayStart(w.now) + clock;
    if (first <= w.now) first = addDays(first, 1);
    if (repeat === "weekdays") while (isWeekend(first)) first = addDays(first, 1);
    const label = repeat === "weekdays" ? "Weekdays" : repeat === "daily" ? "Every day" : `${DAYS[weekday(first)]}s`;
    return [
      setNudge({ key: "briefing", title: "Morning briefing", at: first, repeat, status: "scheduled", detail: "Weather, calendar, one thing that matters" }),
      say(`${label} at ${fmtTime(first, "short")}, starting ${sayDay(first, w.now)}.`),
      remember({ key: "briefing-time", topic: "routines", text: `Briefing ${repeat === "weekdays" ? "on weekdays" : repeat === "daily" ? "every day" : `on ${label}`} at ${fmtTime(first, "short")}`, quote: raw }),
      ask(null),
      offer(...(w.played.includes("call") ? [] : [SCENARIOS.call.text]), ...nextUp(w, "briefing", 2).filter((x) => x !== SCENARIOS.call.text)),
    ];
  }
  if (/\bhold\b|\bblock\b|\b20 min/.test(t) && !w.events.some((e) => e.key === "passport-hold" && e.status !== "cancelled")) {
    const start = freeSlot(w, 20);
    return [
      setEvent({ key: "passport-hold", title: "Renew passport", start, end: start + 20 * MINUTE, status: "confirmed" }),
      card({ kind: "event", title: "Renew passport", start, end: start + 20 * MINUTE, state: "added" }, "passport-hold"),
      setNudge({ key: "passport-hold", title: "Passport time", at: start, detail: "20 minutes, form and photo", status: "scheduled" }),
      say(`Held ${sayWhen(start, w.now)}. I’ll text you when it starts.`),
      ask(null),
      offer("What’s tomorrow look like?", ...nextUp(w, "briefing", 2)),
    ];
  }
  if (isYes(t)) return !w.played.includes("call") && event(w, "marlow") ? call(w) : answerBriefing(w, "hold", raw);
  if (isNo(t)) return [say("Okay. Have a good one."), ask(null), offer(...nextUp(w, "briefing", 3))];
  return null;
}

/** First gap today of at least `minutes`, on the quarter hour, else tomorrow at 10. */
export function freeSlot(w: World, minutes: number): SimTime {
  let t = Math.ceil((w.now + 30 * MINUTE) / (15 * MINUTE)) * 15 * MINUTE;
  const close = at(w.now, 17, 30);
  while (t + minutes * MINUTE <= close) {
    const hit = conflict(w, t, t + minutes * MINUTE);
    if (!hit) return t;
    t = Math.ceil(hit.end / (15 * MINUTE)) * 15 * MINUTE;
  }
  return at(addDays(w.now, 1), 10);
}

/* =============================================================== package */

export function parcel(w: World): Step[] {
  const watching = nudge(w, "package");
  const from = at(w.base, 14, 10);
  const to = at(w.base, 16, 10);
  if (watching?.status === "done") {
    return [say(`They landed${/gate/.test(memory(w, "side-gate")?.text ?? "") ? " behind the side gate" : " at your front door"}. Nothing else is on its way.`), offer(...nextUp(w, "package", 3))];
  }
  if (watching?.status === "watching") {
    return [say(`Still on the truck, due between ${fmtSpoken(from)} and ${fmtSpoken(to)}.`), ask({ id: "package" }), offer("Side gate is good", "Text me when it lands")];
  }

  const stops = [
    { label: "Left the warehouse", detail: `Reno, ${DAYS[weekday(addDays(w.base, -2))]}`, done: true },
    { label: "Reached Oakland", detail: "Last night, 9:40 PM", done: true },
    { label: "On the truck", detail: "8:12 AM", done: true },
    { label: "Your door", detail: `${fmtTime(from, "bare")} – ${fmtTime(to)}`, done: false },
  ];
  const base = { kind: "tracking" as const, item: PACKAGE.item, carrier: PACKAGE.carrier, number: PACKAGE.number, window: [from, to] as [SimTime, SimTime] };

  if (w.now >= at(w.base, 14, 26)) {
    const landed = Math.min(w.now - 6 * MINUTE, at(w.base, 16, 2));
    return [
      played("package"),
      say(`Your ${PACKAGE.short} are here. They landed at ${fmtSpoken(landed)}.`),
      card({ ...base, stops: stops.map((s, i) => (i === 3 ? { ...s, detail: fmtTime(landed), done: true } : s)), state: "delivered", deliveredAt: landed }, "package"),
      setNudge({ key: "package", title: `${capitalize(PACKAGE.short)} delivered`, trigger: "When they land", status: "done" }),
      ask(null),
      offer(...nextUp(w, "package", 3)),
    ];
  }

  const busy = conflict(w, from, to);
  return [
    played("package"),
    say(`Your ${PACKAGE.short} are on the truck.`),
    card({ ...base, stops, state: "moving" }, "package"),
    setNudge({ key: "package", title: `${capitalize(PACKAGE.short)} delivered`, trigger: "When they land", status: "watching" }),
    say(
      busy
        ? `They’ll land between ${fmtSpoken(from)} and ${fmtSpoken(to)}, and you have ${busy.key === "marlow" ? "Marlow" : busy.title} at ${fmtSpoken(busy.start)}. Should the driver use the side gate?`
        : `They’ll land between ${fmtSpoken(from)} and ${fmtSpoken(to)}. Should the driver use the side gate?`,
    ),
    ask({ id: "package" }),
    offer("Side gate is good", "I’ll be home"),
  ];
}

function answerPackage(w: World, t: string, raw: string): Step[] | null {
  const gate = /\bgate\b/.test(t) && !/\b(?:not|no|don't)\b/.test(t);
  const yes = gate || isYes(t);
  if (!yes && !isNo(t) && !/\bhome\b|\btext me\b|\blet me know\b|\blands?\b|\bfront\b|\bdoor\b|\bneighbou?r\b/.test(t)) return null;
  const landing = at(w.base, 14, 26);
  const minutes = w.now < at(w.base, 14, 5) ? Math.round((landing - w.now) / MINUTE) : 12;
  const landed = w.now + minutes * MINUTE;
  const run = event(w, "run");
  const tail = run && dayDiff(run.start, w.now) === 1 ? ` Just in time for your run with Sam ${sayDay(run.start, w.now)}.` : "";
  return [
    ...(yes
      ? [
          patch("package", { note: "Leave by the side gate" }),
          say("Done. The driver has the note."),
          remember({ key: "side-gate", topic: "places", text: "Packages go behind the side gate", quote: raw }),
        ]
      : [say("Okay, front door it is. I’ll text you when they land.")]),
    wait(1100),
    skip(minutes),
    ...(yes ? [{ do: "photo" as const, photo: "doorstep" as const, alt: PHOTO_ALT.doorstep }] : []),
    patch("package", {
      state: "delivered",
      deliveredAt: landed,
      stops: [
        { label: "Left the warehouse", detail: `Reno, ${DAYS[weekday(addDays(w.base, -2))]}`, done: true },
        { label: "Reached Oakland", detail: "Last night, 9:40 PM", done: true },
        { label: "On the truck", detail: "8:12 AM", done: true },
        { label: yes ? "Behind the side gate" : "At your door", detail: fmtTime(landed), done: true },
      ],
    }),
    { do: "nudge-status", key: "package", status: "done", detail: `${fmtTime(landed)}` },
    say(`Delivered at ${fmtSpoken(landed)}.${tail}`),
    ask(null),
    offer(...nextUp(w, "package", 3)),
  ];
}

/* ================================================================== call */

export function call(w: World): Step[] {
  let ev = event(w, "marlow");
  const steps: Step[] = [played("call")];
  if (!ev) {
    return [say("You took Marlow off today’s calendar. Want it back at 3?"), ask({ id: "event-pick", title: MARLOW.title, start: at(w.base, 15), end: at(w.base, 15, 30) }), offer("Yes, put it back", "No, leave it")];
  }
  if (ev.end <= w.now) {
    return [...steps, say("That one’s behind you. Want me to draft the follow-up to Priya?"), ask({ id: "call" }), offer("Draft the follow-up", "What did we say last time?")];
  }
  const gap = ev.start - w.now;
  const soon = gap > 0 && gap <= 45 * MINUTE;
  const due = ev.start - 15 * MINUTE;
  const known = task(w, "marlow-terms");
  ev = { ...ev };
  return [
    ...steps,
    say(`${soon ? `You have ${sayDuration(gap)}. ` : ""}${sayClock(ev.start)}, Marlow Goods. It’s the renewal, with Priya and Tom.`),
    card({ kind: "prep", title: "Marlow Goods", start: ev.start, end: ev.end, people: MARLOW.people, sections: MARLOW.sections }, "prep"),
    ...(known
      ? [say("Same notes as before. You’ve got this.")]
      : [
          setTask({ key: "marlow-terms", title: "Decide on quarterly billing for Marlow", due, done: false }),
          ...(ev.start - 10 * MINUTE > w.now ? [setNudge({ key: "marlow", title: "Marlow in 10 minutes", at: ev.start - 10 * MINUTE, detail: "Notes attached", status: "scheduled" })] : []),
          remember({ key: "marlow-terms", topic: "work", text: "Marlow wants to pay quarterly", source: "Your last call with Priya" }),
          say(`You still owe Priya an answer on billing, so that’s top of your list.${ev.start - 10 * MINUTE > w.now ? ` I’ll text you at ${fmtSpoken(ev.start - 10 * MINUTE)}.` : ""}`),
        ]),
    ask({ id: "call" }),
    offer("Draft the follow-up", `Move it to ${fmtSpoken(ev.start + 30 * MINUTE)}`, "What did we say last time?"),
  ];
}

function answerCall(w: World, t: string, raw: string): Step[] | null {
  const ev = event(w, "marlow");
  const others = (used: string) => ["Draft the follow-up", ...(ev ? [`Move it to ${fmtSpoken(ev.start + 30 * MINUTE)}`] : []), "What did we say last time?"].filter((x) => x !== used);

  if (/\blast time\b|\blast call\b|\bwhat did we (?:say|discuss|talk|agree)\b|\bnotes\b/.test(t)) {
    return [
      say("From your notes last time:"),
      card({ kind: "facts", title: "Last call with Marlow", items: MARLOW.lastTime }, "last-call"),
      ask({ id: "call" }),
      offer(...others("What did we say last time?"), ...nextUp(w, "call", 1)),
    ];
  }
  if (/\bfollow[- ]?up\b|\bdraft\b/.test(t)) {
    const over = !ev || ev.end <= w.now;
    return draft(w, {
      key: "followup",
      to: "Priya Shah",
      via: "email",
      subject: "Marlow renewal",
      body: "Hi Priya, thanks for the time today. As promised: quarterly billing works on a twelve-month term, same rate. I’ll send the paperwork this afternoon.",
    }, over ? "Here’s a draft. Send it?" : "Here’s one for right after. It won’t go until you say so.", over ? ["Send it", "Make it shorter", "Not yet"] : ["Send it after the call", "Make it shorter", "Not yet"]);
  }
  if (ev && (/\b(?:move|push|reschedule|shift|change|bump)\b/.test(t) || /^make it\b/.test(t))) {
    const when = parseWhen(raw, w.now);
    const start = when.explicitTime && when.at !== undefined ? (when.explicitDay ? when.at : dayStart(ev.start) + (when.at - dayStart(when.at))) : ev.start + 30 * MINUTE;
    return moveCall(w, start);
  }
  if (isNo(t)) return [say("You’re set, then. Good luck in there."), ask(null), offer(...nextUp(w, "call", 3))];
  if (isYes(t)) return answerCall(w, "draft", raw);
  return null;
}

/** Moving a client means asking the client. The calendar only changes once Priya says yes. */
export function moveCall(w: World, start: SimTime): Step[] {
  const ev = event(w, "marlow")!;
  const busy = conflict(w, start, start + (ev.end - ev.start), "marlow");
  if (start <= w.now) return [say("That’s already gone by. What time instead?"), ask({ id: "call" }), offer(`Move it to ${fmtSpoken(ev.start + 30 * MINUTE)}`, "Leave it")];
  if (busy) return [say(`You have ${busy.title} then, until ${fmtSpoken(busy.end)}. Another time?`), ask({ id: "call" }), offer("Leave it where it is")];
  const same = sameDay(start, ev.start);
  return draft(w, {
    key: "move",
    to: "Priya Shah",
    via: "text",
    body: `Hi Priya, could we start at ${fmtSpoken(start)}${same ? "" : ` ${sayDay(start, w.now)}`} instead of ${fmtSpoken(ev.start)}? Same link.`,
    reply: { from: "Priya", text: `${fmtSpoken(start)} is actually better for me. See you then.` },
    then: "move-call",
    start,
  }, "Priya has to agree first. Send this?", ["Send it", `Keep it at ${fmtSpoken(ev.start)}`]);
}

/* ====================================================== messages to others */

export type DraftRequest = Omit<Extract<Ask, { id: "outbound" }>, "id"> & { subject?: string };

/** Show a message before it goes anywhere. Every outgoing text and email passes through here. */
export function draft(_w: World, d: DraftRequest, lead: string, options = ["Send it", "Make it shorter", "Don’t send it"]): Step[] {
  const { subject, ...a } = d;
  const c: OutboundCard = { kind: "outbound", to: d.to, via: d.via, subject, body: d.body, state: "draft" };
  return [say(lead), card(c, d.key), ask({ id: "outbound", ...a }), offer(...options)];
}

function answerOutbound(w: World, a: Extract<Ask, { id: "outbound" }>, t: string, raw: string): Step[] | null {
  const first = a.to.split(/[ ,]/)[0];
  const after = a.key === "followup" ? "call" : a.key === "move" ? "call" : a.key === "group" ? "dinner" : null;
  const keep = a.then === "move-call" && /\bkeep\b|\bleave\b/.test(t);

  if (/\bafter (?:the|my) call\b|\bwhen (?:it|the call|we)(?:'s| is|'re| are) (?:over|done)\b/.test(t) || (a.key === "followup" && /\bsend\b/.test(t) && event(w, "marlow") && event(w, "marlow")!.end > w.now && !/\bnow\b/.test(t))) {
    const ev = event(w, "marlow");
    const sendAt = (ev?.end ?? w.now) + 5 * MINUTE;
    return [
      patch(a.key, { state: "scheduled", sendAt }),
      setNudge({ key: "followup", title: `Send follow-up to ${first}`, at: sendAt, detail: "Goes out unless you stop it", status: "scheduled" }),
      say(`It’ll go at ${fmtSpoken(sendAt)}. Text me “hold it” if the call goes sideways.`),
      ask(null),
      offer(...nextUp(w, "call", 3)),
    ];
  }
  if (keep || isNo(t) || /\b(?:don't|do not|not|never|without) send|\bnot yet\b|\bdiscard\b|\bdelete it\b|\bscrap (?:it|that)\b/.test(t)) {
    return [patch(a.key, { state: "discarded" }), say(keep ? "Leaving it where it is." : "Okay, it stays here."), ask(null), offer(...nextUp(w, after, 3))];
  }
  if (/\bshort(?:er)?\b/.test(t)) {
    const body = shorten(a.body);
    if (body === a.body) return [say("That’s as short as it gets. Send it?"), offer("Send it", "Don’t send it")];
    return [patch(a.key, { body }), say("Tighter. Send it?"), ask({ ...a, body }), offer(a.key === "followup" ? "Send it after the call" : "Send it", "Don’t send it")];
  }
  if (/\bfunn(?:y|ier)\b|\bnicer\b|\bfriendl(?:y|ier)\b|\bwarmer\b|\bpoliter?\b/.test(t)) {
    const body = /\bfunn/.test(t) ? `${a.body} This message was typed by a very small pilot.` : `Hope your day’s going well! ${a.body}`;
    return [patch(a.key, { body }), say("Better?"), ask({ ...a, body }), offer("Send it", "Make it shorter", "Don’t send it")];
  }
  const edit = /^(?:change it to|change to|say|make it say|write|instead say|no,? say)[: ]+(.+)$/i.exec(raw.trim());
  if (edit) {
    const body = capitalize(edit[1].replace(/^["“]|["”]$/g, ""));
    return [patch(a.key, { body }), say("Changed. Send it?"), ask({ ...a, body }), offer("Send it", "Don’t send it")];
  }
  if (isYes(t) || /\bsend\b/.test(t)) {
    const steps: Step[] = [patch(a.key, { state: "sent" })];
    if (!a.reply) {
      return [
        ...steps,
        say(pick([`Sent to ${first}. Pretend-sent, anyway: this is a demo, so ${first}’s phone stays quiet.`, `Done. In the demo it stops here, so ${first} won’t actually get it.`], a.to)),
        ask(null),
        offer(...nextUp(w, after, 3)),
      ];
    }
    steps.push(say("Sent."), wait(1300), patch(a.key, { state: "replied", reply: a.reply }));
    if (a.then === "move-call") {
      const ev = event(w, "marlow")!;
      const start = a.start ?? ev.start + 30 * MINUTE;
      const heads = start - 10 * MINUTE;
      steps.push(
        setEvent({ key: "marlow", title: ev.title, start, end: start + (ev.end - ev.start), place: ev.place, people: ev.people, status: "confirmed" }),
        ...(heads > w.now ? [setNudge({ key: "marlow", title: "Marlow in 10 minutes", at: heads, detail: "Notes attached", status: "scheduled" })] : []),
        patch("prep", { start, end: start + (ev.end - ev.start) }),
        say(`Priya said yes. You’re on ${sameDay(start, w.now) ? "" : `${sayDay(start, w.now)} `}at ${fmtSpoken(start)}, and I moved your nudge to ${fmtSpoken(heads)}.`),
        ask({ id: "call" }),
        offer("Draft the follow-up", ...nextUp(w, "call", 2)),
      );
      return steps;
    }
    const waiting = a.key === "group" ? a.to.replace(/^Jake(?:, | and )/, "") : "";
    if (waiting && waiting !== a.to) {
      steps.push(
        say(`Jake’s in. I’ll tell you when ${waiting} ${/ and /.test(waiting) ? "answer" : "answers"}.`),
        setNudge({ key: "rsvp", title: `Hear back from ${waiting}`, trigger: "When they answer", status: "watching" }),
      );
    } else steps.push(say(`${a.reply.from} wrote back.`));
    steps.push(ask(null), offer(...nextUp(w, after, 3)));
    return steps;
  }
  return null;
}

const shorten = (body: string) => {
  const s = body.replace(/^(?:Hi|Hey|Hello) \w+,\s*/i, "").replace(/\s*(?:Same link|Hope your day’s going well!|Table’s under my name)\.?/g, "").trim();
  const parts = s.match(/[^.!?]+[.!?]+/g) ?? [s];
  const kept = parts.length > 2 ? parts.slice(1, 2) : parts.slice(0, 1);
  return capitalize(kept.join("").trim());
};

/* ================================================================ answers */

/** Try the open question first. Null means "that wasn't an answer". */
export function answer(w: World, a: Ask, t: string, raw: string): Step[] | null {
  switch (a.id) {
    case "table":
      return answerTable(w, a, t, raw);
    case "table-done":
      return answerTableDone(w, a, t, raw);
    case "outbound":
      return answerOutbound(w, a, t, raw);
    case "fare":
      return answerFare(w, t, raw);
    case "receipt":
      return answerReceipt(w, a, t, raw);
    case "briefing":
      return answerBriefing(w, t, raw);
    case "package":
      return answerPackage(w, t, raw);
    case "call":
      return answerCall(w, t, raw);
    default:
      return null;
  }
}
