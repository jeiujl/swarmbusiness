import { addDays, at, DAY, dayStart, fmtSpoken, fmtTime, MINUTE, sameDay, sayDay } from "../clock";
import { findContact, CUISINE_WORDS, RESTAURANTS, type Cuisine, type Restaurant } from "../data";
import { ask, card, nextUp, offer, patch, played, remember, say, setEvent, setNudge, spell } from "../kit";
import { justAsked, LEAD_IN, names, NEGATED, only, readFor, readReply, SMALL_TALK, wordList, type Pass, type Said } from "../reply";
import { capitalize, joinNames } from "../text";
import type { Ask, CalendarEvent, CardMessage, MealKind, SimTime, Step, World } from "../types";
import { parseWhen, timeOnly, type When } from "../when";
import { conflict, event, memory } from "../world";
import { holdOn } from "./later";
import { draft } from "./outbound";

/* ----------------------------------------------------------- finding a table */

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

type TableAsk = Extract<Ask, { id: "table" }>;
type BookedAsk = Extract<Ask, { id: "table-done" }>;

type Clock = [hour: number, minute: number];
const MEAL: Record<MealKind, { time: Clock; first: Clock; last: Clock; minutes: number }> = {
  breakfast: { time: [8, 30], first: [7, 30], last: [11, 0], minutes: 60 },
  brunch: { time: [11, 0], first: [9, 0], last: [14, 0], minutes: 90 },
  lunch: { time: [12, 30], first: [11, 30], last: [14, 30], minutes: 60 },
  dinner: { time: [19, 30], first: [17, 30], last: [21, 45], minutes: 120 },
  drinks: { time: [18, 0], first: [16, 0], last: [22, 30], minutes: 90 },
};
const LARGEST = 12;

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

/** The table booked for that meal on that day, even if it was moved there from another. */
const mealOn = (w: World, meal: MealKind, day: SimTime) =>
  w.events.find((e) => e.status !== "cancelled" && e.key.startsWith(`${meal === "dinner" ? "table" : meal}-`) && sameDay(e.start, day));
const placeOf = (e: CalendarEvent) => e.title.replace(/^\w+ at /, "");

/** A key for a new booking. The day's own may belong to a table that has since moved to another night. */
function bookingKey(w: World, meal: MealKind, start: SimTime): string {
  const key = `${meal === "dinner" ? "table" : meal}-${dayStart(start) / DAY}`;
  return event(w, key) ? `${key}-2` : key;
}

const reservationCards = (w: World) => w.messages.filter((m): m is CardMessage => m.kind === "card" && m.card.kind === "reservation");
/** Every table gets its own card, so changing Friday's never touches Saturday's. */
const newCard = (w: World) => {
  const n = reservationCards(w).length;
  return n ? `table-${n + 1}` : "table";
};
/** The card that shows a booking, for when it's cancelled or moved later on. */
export const bookingCard = (w: World, e: CalendarEvent): string | undefined =>
  reservationCards(w).findLast((m) => m.card.kind === "reservation" && m.card.state === "booked" && m.card.start === e.start && m.card.place === placeOf(e))?.key;

export function table(w: World, req: TableRequest): Step[] {
  const steps = findTable(w, req);
  // One table on hold at a time.
  const held = reservationCards(w).findLast((m) => m.card.kind === "reservation" && m.card.state === "held");
  return held?.key && steps.some((s) => s.do === "ask" && s.ask?.id === "table") ? [patch(held.key, { state: "released" }), ...steps] : steps;
}

function findTable(w: World, req: TableRequest): Step[] {
  const meal = req.meal ?? "dinner";
  const hours = MEAL[meal];
  const party = req.party ?? 2;
  const steps: Step[] = req.scenario ? [played("dinner")] : [];

  if (party > LARGEST) {
    const title = `Find a private room for ${party}`;
    return [
      say(`${party} is past what I can hold by text. That’s a private room, and someone has to call.`),
      say("Want it on your list?"),
      ask({ id: "save-as", text: title }),
      offer("Add it to my list", `Book ${meal} for ${LARGEST} instead`),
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
        ask({ id: "table", card: "", place: "", party, start: addDays(start, 1), meal, tried: [], jake: party > 2 }),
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

  const existing = mealOn(w, meal, start);
  if (existing) {
    return [
      say(`You already have ${placeOf(existing)} ${sayWhen(existing.start, w.now)}. Want me to change that one?`),
      ask({ id: "table-done", card: bookingCard(w, existing) ?? "", key: existing.key, place: placeOf(existing), party, start: existing.start, meal }),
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
        ask({ id: "table", card: "", place: risky.name, party, start, meal, tried: [risky.name], jake, risky: true }),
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

  const key = newCard(w);
  return [
    ...steps,
    say(lead.join(" ")),
    card(reservation(w, r, party, start, jake), key),
    say(`${clock}${r.name} can do ${fmtSpoken(start)} and will hold it for half an hour.${tight(w, meal, start)} Want it?`),
    ask({ id: "table", card: key, place: r.name, party, start, meal, tried: [r.name], jake }),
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

/** " You have Dentist until 6, so it’s tight." */
function tight(w: World, meal: MealKind, start: SimTime): string {
  const busy = conflict(w, start, start + MEAL[meal].minutes * MINUTE);
  return busy ? ` You have ${busy.title} until ${fmtSpoken(busy.end)}, so it’s tight.` : "";
}

/** How long the table on hold is good for. The demo's clock jumps, so it may have run out. */
function holdLine(w: World, a: TableAsk): string {
  const until = holdEnds(w, a);
  return until > w.now ? `They’ll hold it until ${fmtSpoken(until)}.` : "The hold has run out, but it’s still free.";
}
const holdEnds = (w: World, a: TableAsk): SimTime => {
  const c = reservationCards(w).findLast((m) => m.key === a.card)?.card;
  return (c?.kind === "reservation" && c.heldUntil) || w.now;
};

/* --------------------------------------------------------- talking about one */

/** What people say while still talking about the table on hold. Any other word, and it's about something else. */
const TABLE_TALK = wordList(SMALL_TALK, `
  something somewhere someplace anywhere anything else different new another other others place places spot option options one ones restaurant restaurants table tables
  reservation booking dinner lunch brunch breakfast drinks meal food eat seat seats early earlier sooner before late later after than slot
  cheap cheaper less expensive budget pricey price fancy fancier nicer special romantic date night upscale classy quick casual low-key lowkey relaxed simple easy too much bit little lot way money under below around dollars bucks each person
  close closer near nearer nearby far further away distance walking home people persons party guests friends more fewer extra plus everyone coming
  now still only also have they they're you've got we're there there's is are does book reserve hold get find look show give see switch swap change move push add
`);
/** And to ask about it. */
const TABLE_QUESTIONS = wordList(TABLE_TALK, `
  what what's when when's where where's who who's how how's which why did does was were has have been will won't should i we you they him her jake sam ana
  cost costs charge fee deposit refund refundable cancel cancelled cancellation happens happen if say tell text yes confirm confirmed booked reserved held until till long
  open available free drive walk walkable address area neighborhood neighbourhood menu serve kind type sort like worth recommend think sure included vegetarian vegan veggie meat
  shellfish shrimp oysters allergy allergic many time day tomorrow total all rain rains raining review reviews rating ratings rated stars
`);
/** Same table, other time: "move dinner to 8", "do they have anything at 9?" */
const TIME_WORDS = wordList(`something anything table reservation booking spot slot earlier later early late than no before after sooner do does they have you got is there open
  we're we i'm can can't change move push switch book reserve place see`);
const MEAL_NAMES = "breakfast|brunch|lunch|dinner|supper|drinks";

/** A request of its own, not a change to the one on hold: "book dinner for 2 tomorrow", "a table for 6 on Sunday". */
const NEW_TABLE = new RegExp(
  `^(?:(?:book|reserve|find|get|grab|need|want|plan|arrange|organi[sz]e|set up|make|do|have)(?: me| us)? |i (?:need|want|'d like) )?(?:(?:a|an|another|one more|some|us a) )?(?:(?:new|nice|quick|big|small|late|early) )?(?:table|reservation|booking|restaurant|place|${MEAL_NAMES})\\b`,
);
const SAME_TABLE = /\b(?:cheaper|earlier|later|closer|nearer|nicer|fancier|different|other|else|instead|the|this|that|it|too)\b|\banother (?:place|one|restaurant|spot|option)$/;
const isNew = (t: string) => NEW_TABLE.test(t) && !SAME_TABLE.test(t);

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const N = `\\d{1,2}|${NUMBERS.slice(1).join("|")}`;
const count = (x: string) => (x === "a" || x === "an" ? 1 : /^\d+$/.test(x) ? Number(x) : NUMBERS.indexOf(x.toLowerCase()));
const HEADS = "(?:people|ppl|persons?|guests?|friends?|adults|seats?|chairs?)";
const NOT_A_TIME = "(?!\\s*(?:[ap]\\.?m|:|o'?clock))";
const HEADCOUNT: [RegExp, (n: number, was: number) => number][] = [
  [new RegExp(`\\b(${N}|an?) (?:more|extra) ${HEADS}\\b`, "i"), (n, was) => was + n],
  [new RegExp(`\\b(?:another|an extra|an additional|add an?) ${HEADS}\\b`, "i"), (_, was) => was + 1],
  [new RegExp(`\\b(?:add|plus) (${N})(?: more)?$`, "i"), (n, was) => was + n],
  [new RegExp(`\\b(${N}) (?:less|fewer)(?: ${HEADS})?\\b`, "i"), (n, was) => was - n],
  [new RegExp(`\\b(?:(?:a )?(?:table|party|reservation|booking) (?:for|of) |for )?(?:(?:just )?the )?(${N}) (?:${HEADS}|of us)\\b`, "i"), (n) => n],
  [new RegExp(`\\b(?:table|party|reservation|booking) (?:for|of) (${N})\\b${NOT_A_TIME}`, "i"), (n) => n],
  [new RegExp(`\\b(?:we're|we are|we'll be|there's|there are|there'll be)(?: (?:now|only|actually|just))? (${N})\\b${NOT_A_TIME}`, "i"), (n) => n],
  [new RegExp(`\\bfor (${N})\\b(?=,? (?:on|at|this|next|tomorrow|tonight|today|mon|tue|wed|thu|fri|sat|sun))`, "i"), (n) => n],
  [/\b(?:just|only) me\b|\b(?:solo|by myself|on my own)\b/i, () => 1],
];

/** How many people a text asks for, and what's left of it: "6 people at 8", "one more person", "just the two of us". */
function headcount(text: string, was: number): { n: number; rest: string } | undefined {
  for (const [re, total] of HEADCOUNT) {
    const m = re.exec(text);
    if (m) return { n: total(m[1] ? count(m[1]) : 0, was), rest: `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.trim() };
  }
  return undefined;
}

/** A number and nothing else to go by. A time if the kitchen's open then, people if it isn't. */
const LONE = new RegExp(
  `^(?:(?:ok|no|actually|maybe|or|sorry|wait|then|just|please|so)[, ]+)*(?:(?:make|change) (?:it|that|the (?:table|booking|reservation))(?: to)?|(?:how|what) about|(?:can|could) (?:we|they|you) do(?: it)?|try|it's|it'll be)?\\s*(for )?(${N})(?: (?:then|please|instead|now))*$`,
);

/** The same table at another time, or for more people. */
function revise(w: World, a: TableAsk, to: { party?: number; start?: SimTime }, lead: string): Step[] {
  const taken = to.start !== undefined && mealOn(w, a.meal, to.start);
  if (taken) {
    return [say(`You already have ${placeOf(taken)} ${sayWhen(taken.start, w.now)}. ${a.place} is still yours for ${sayWhen(a.start, w.now)}. Want it?`), ask(a), offer("Book it", "Somewhere cheaper", "Never mind")];
  }
  return [
    patch(a.card, { ...to, heldUntil: w.now + 30 * MINUTE }),
    say(`${lead}${to.start === undefined ? "" : tight(w, a.meal, to.start)} Want it?`),
    ask({ ...a, ...to }),
    offer("Book it", "Somewhere cheaper", "Never mind"),
  ];
}

/** Another place, same time. */
function swap(w: World, a: TableAsk, r: Restaurant | undefined, lead: string): Step[] {
  if (!r) return [say(`That’s everyone I’d send you to. ${a.place} is still holding your table.`), ask(a), offer("Book it", "Never mind")];
  const key = newCard(w);
  return [
    ...(a.card ? [patch(a.card, { state: "released" })] : []),
    say(lead),
    card(reservation(w, r, a.party, a.start, a.jake), key),
    say(`Also open at ${fmtSpoken(a.start)}. Want it?`),
    ask({ ...a, card: key, place: r.name, tried: [...a.tried, r.name], risky: undefined }),
    offer("Book it", "Something earlier", "Never mind"),
  ];
}

/** What a time means next to one already picked: "Saturday" keeps the hour, "9" keeps the day. */
const dayOf = (when: When, was: SimTime): SimTime =>
  (when.explicitDay ? when.day! : dayStart(was)) + (when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : was - dayStart(was));

const JAKE_OUT = /^(?:(?:no|actually|oh|well|so|and|but)[, ]+)*(?:(?:jake|he)(?:'s| is)? (?:not|isn't|won't be|can't)(?: (?:coming|come|there|make it|joining|join us|going))?|(?:no|without|not|minus) jake|jake(?:'s| is) out)(?: (?:anymore|any more|now|after all|tonight|this time))*$/;

/** Another party size, another time, or both. */
function changeSize(w: World, a: TableAsk, r: Restaurant, s: Said, pass: Pass): Step[] | null {
  const hours = MEAL[a.meal];
  const meal = a.meal === "drinks" ? "dinner" : a.meal;
  const raw = s.raw.replace(/[’‘]/g, "'").replace(/[\s.!?]+$/, "");
  const open = (h: number) => [h, h + 12].some((x) => x >= hours.first[0] && x <= hours.last[0]);

  if (JAKE_OUT.test(s.t) && a.party > 1) {
    const left = a.party - 1;
    const tide = places(w, { meal: a.meal, jake: false, tried: a.tried }).find((x) => x.shellfish);
    const seats = left === 1 ? "a seat for one" : `a table for ${spell(left)}`;
    if (!tide) return revise(w, { ...a, jake: false }, { party: left }, `Then it’s ${seats}.`);
    return [
      patch(a.card, { party: left, heldUntil: w.now + 30 * MINUTE }),
      say(`Then it’s ${seats}, and ${tide.name} is back in play if you’re in the mood for oysters. Still want ${a.place}?`),
      ask({ ...a, jake: false, party: left }),
      offer("Book it", `${tide.name} instead`, "Never mind"),
    ];
  }

  const said = headcount(raw, a.party);
  let party = said?.n;
  let rest = said?.rest ?? raw;
  const lone = said ? null : LONE.exec(s.t);
  if (lone) {
    const n = count(lone[2]);
    if (lone[1] && open(n)) return [say(`${n} people, or ${n} o’clock?`), ask(a), offer(`${n} people`, `${n} o’clock`)];
    if (!open(n)) {
      party = n;
      rest = "";
    }
  }
  let when = rest ? timeOnly(rest, w.now, [...TIME_WORDS, ...(/\b(?:move|change|push|switch|make)\b/.test(s.t) ? MEAL_NAMES.split("|") : [])], { meal }) : null;
  if (!when && pass === "last" && rest.split(" ").length <= 9) {
    const loose = parseWhen(rest, w.now, { meal });
    if (loose.explicitTime || loose.explicitDay) when = loose;
  }
  if (when && !when.explicitTime && !when.explicitDay) when = null;
  if (party !== undefined && !when && pass !== "last" && !only(rest, TABLE_TALK)) return null;
  if (party !== undefined && party < 1) return null;
  if (party === undefined && !when) return null;

  let start = a.start;
  let lead = "";
  if (when) {
    const day = when.explicitDay ? when.day! : dayStart(a.start);
    const wanted = dayOf(when, a.start);
    start = Math.min(Math.max(wanted, at(day, ...hours.first)), at(day, ...hours.last));
    if (start <= w.now) return [say(`That’s already gone by. ${a.place} is still yours for ${sayWhen(a.start, w.now)}. Want it?`), ask(a), offer("Book it", "Something later", "Never mind")];
    // They were told 8 is gone. It still is.
    const gone = a.meal === "dinner" && a.start === at(a.start, 20, 15) && start === at(a.start, 20);
    if (gone) return [say("8 is still gone. 8:15 is as close as it gets. Want it?"), ask(a), offer("Book it", "Something earlier", "Never mind")];
    lead = start === wanted ? `${capitalize(sayWhen(start, w.now))} works.` : `Closest they have is ${sayWhen(start, w.now)}.`;
  }
  if (party === undefined || party === a.party) {
    if (when && start === a.start && start === dayOf(when, a.start)) return [say(`That’s the one I’m holding, ${sayWhen(start, w.now)}. Want it?`), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")];
    if (!when) return [say(`It’s already for ${spell(a.party)}. Want it?`), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")];
    return revise(w, a, { start }, lead);
  }
  const seats = Math.min(party, LARGEST);
  const size = party > LARGEST ? `${party} is past what I can hold by text, so I made it ${spell(LARGEST)}, the most they’ll take.` : seats === 1 ? "Now it’s a seat for one." : `Now it’s a table for ${spell(seats)}.`;
  // Two people became four, and one of them might be Jake.
  const jake = a.jake || (seats > 2 && a.party <= 2);
  const warn = jake && !a.jake && r.shellfish && jakeCant(w) ? " It’s mostly shellfish, though, if Jake’s one of them." : "";
  return revise(w, { ...a, jake }, { party: seats, ...(when ? { start } : null) }, `${size}${warn}${lead ? ` ${lead}` : ""}`);
}

/** Cheaper, earlier, closer, or somewhere else altogether. */
function changePlace(w: World, a: TableAsk, r: Restaurant, s: Said, pass: Pass): Step[] | null {
  const { t, raw } = s;
  const hours = MEAL[a.meal];
  const wants = (hint: RegExp, text = t) => hint.test(t) && (pass === "last" ? !NEGATED.test(t) && t.split(" ").length <= 10 : only(text, TABLE_TALK));
  const others = (o: { cap?: number; cuisine?: Cuisine } = {}) => places(w, { meal: a.meal, jake: a.jake, tried: a.tried, ...o });

  // By name: "what about Fig & Ember?"
  const called = RESTAURANTS.find((x) => x.name !== a.place && t.includes(plainName(x.name)));
  if (called && wants(/./, t.replace(plainName(called.name), " "))) {
    if (!called.meals.includes(a.meal)) return [say(`${called.name} doesn’t do ${a.meal}. ${a.place} is still yours. Want it?`), ask(a), offer("Book it", "Somewhere else")];
    if (called.shellfish && a.jake && jakeCant(w)) return table(w, { party: a.party, meal: a.meal, cuisine: called.cuisine, withJake: true, when: moment(a.start) });
    return swap(w, a, called, `${called.name}, then. ${called.detail}, about $${called.price} each.`);
  }

  if (wants(/\bcheap(?:er)?\b|\bless (?:expensive|pricey|money)\b|\btoo (?:expensive|pricey|much|fancy)\b|\bbudget\b|\b(?:under|below) \$?\d{2,3}\b/)) {
    const named = /\b(?:under|below) \$?(\d{2,3})\b/.exec(t);
    const cap = named ? Number(named[1]) : r.price > 25 ? 25 : 20;
    const next = r.price <= cap ? undefined : others({ cap })[0];
    if (!next) return [say(`${a.place} is about as low as I’d go with ${spell(a.party)} ${a.party === 1 ? "person" : "people"}. It’s around $${r.price} each. Want it?`), ask(a), offer("Book it", "Something earlier", "Somewhere else")];
    return [
      remember({ key: "dinner-budget", topic: "money", text: `Keep dinners under $${cap} a person`, quote: raw }),
      ...swap(w, a, next, `${next.name} is about $${next.price} each instead of $${r.price}.`),
    ];
  }

  if (wants(/\bearl(?:y|ier)\b|\bsooner\b|\bbefore that\b/)) {
    const next = Math.max(at(a.start, ...hours.first), a.start - 75 * MINUTE);
    if (next === a.start || next <= w.now) return [say(`${fmtSpoken(a.start)} is the first table they have. Take it?`), ask(a), offer("Book it", "Somewhere else")];
    const home = Math.ceil((next + (hours.minutes + 30) * MINUTE) / (30 * MINUTE)) * 30 * MINUTE;
    return [
      ...revise(w, a, { start: next }, `They have ${fmtSpoken(next)} too. Quieter, and you’d be home by ${fmtSpoken(home)}.`),
      ...(a.meal === "dinner" && next < at(next, 19) ? [remember({ key: "dinner-time", topic: "preferences" as const, text: "Likes dinner before 7", quote: raw })] : []),
    ];
  }
  if (wants(/\blater\b|\bafter that\b/)) {
    const next = Math.min(at(a.start, ...hours.last), a.start + 75 * MINUTE);
    if (next === a.start) return [say(`${fmtSpoken(a.start)} is the last table they have. Take it?`), ask(a), offer("Book it", "Somewhere else")];
    return revise(w, a, { start: next }, `${fmtSpoken(next)} is open too.`);
  }

  if (wants(/\b(?:closer|nearer|nearby|walking distance|close to home)\b/)) {
    const next = others().filter((x) => x.miles < r.miles).sort((x, y) => x.miles - y.miles)[0];
    if (!next) return [say(`${a.place} is as close as it gets, ${r.miles} miles away. Want it?`), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")];
    return swap(w, a, next, `${next.name} is closer, ${next.miles} miles away. ${next.detail}.`);
  }
  if (wants(/\b(?:quick|casual|low[- ]?key|relaxed|simple|easy)\b/)) {
    const next = others().filter((x) => x.price < r.price).sort((x, y) => x.price - y.price)[0];
    if (next) return swap(w, a, next, `${next.name}, then. ${next.detail}, about $${next.price} each.`);
  }
  if (wants(/\b(?:nicer|fanc(?:y|ier)|special|romantic|date night|upscale|classy)\b/)) {
    const next = others().filter((x) => x.price > r.price).sort((x, y) => x.price - y.price)[0];
    if (!next) return [say(`${a.place} is the nicest one I have for that night. Want it?`), ask(a), offer("Book it", "Somewhere else")];
    return swap(w, a, next, `${next.name}, then. ${next.detail}, about $${next.price} each.`);
  }

  // "Not Italian": anything else will do.
  const unwanted = /^(?:not|no|no more|anything but|not in the mood for|(?:i|we) (?:don't|do not) (?:want|feel like|fancy)) (.+?)(?: (?:food|again|tonight|please|this time))*$/.exec(t);
  if (unwanted && CUISINE_WORDS.some(([re, c]) => c === r.cuisine && re.test(unwanted[1]))) {
    const next = others({ cap: budgetOf(w) }).find((x) => x.cuisine !== r.cuisine);
    return swap(w, a, next, next ? `${next.name}, then. ${next.detail}, about $${next.price} each.` : "");
  }

  // "Do they have anything vegetarian?" is about this place.
  const kind = /^(?:do|does|is|are|has|have|can) (?:they|it|there|this|that|we|i)\b/.test(t) ? undefined : CUISINE_WORDS.find(([re]) => re.test(t));
  if (kind && wants(kind[0], t.replace(new RegExp(kind[0], "g"), " "))) {
    const cuisine = kind[1];
    if (cuisine === r.cuisine) return [say(`${a.place} is the one I’d pick for that. ${fmtSpoken(a.start)} is still yours. Take it?`), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")];
    const next = places(w, { meal: a.meal, cuisine, jake: a.jake })[0];
    if (next) return swap(w, a, next, `${next.name}, then. ${next.detail}, ${next.miles} miles away.`);
    return table(w, { party: a.party, meal: a.meal, cuisine, withJake: a.jake, when: moment(a.start) });
  }

  if (wants(/\b(?:somewhere|something|anywhere|anything|someplace|what) (?:else|different|new)\b|\banother (?:place|one|option|restaurant|spot)\b|\bother (?:options?|places?|restaurants?|ones?)\b|\bdifferent (?:place|restaurant|one|spot)\b|\bshow me (?:one )?more\b/)) {
    const next = others({ cap: budgetOf(w) })[0];
    return swap(w, a, next, next ? `How about ${next.name}? ${next.detail}, about $${next.price} each.` : "");
  }
  if (pass === "last" && /\b(?:somewhere|anywhere|some ?place|a place|something|anything|one) (?:with|that|where|which|near|by|in)\b/.test(t)) {
    return [say("I can’t search by that in this demo. Cheaper, closer, earlier, or a kind of food, I can."), ask(a), offer("Book it", "Somewhere closer", "Somewhere cheaper")];
  }
  return null;
}

/** "The Tide Room" as people type it. */
const plainName = (name: string) => name.toLowerCase().replace(/’/g, "'").replace(/^the /, "");
const moment = (start: SimTime): When => ({ at: start, day: dayStart(start), explicitDay: true, explicitTime: true, rest: "" });

/** A question about the table on hold, answered from what's known about it. */
function askTable(w: World, a: TableAsk, r: Restaurant, s: Said, pass: Pass): string | null {
  const { t } = s;
  const vocabulary = new Set([...TABLE_QUESTIONS, ...wordList(a.place.replace(/’/g, "'"))]);
  if (pass !== "last" && !only(t, vocabulary)) return null;
  // They want the clock, not the table.
  if (/^what time is it(?: (?:now|right now|there))?$/.test(t)) return null;
  const is = (re: RegExp) => re.test(t);
  const until = holdEnds(w, a);

  if (is(/\b(?:did|have|has) (?:you|it|they)\b.*\b(?:book|reserv|confirm)|\b(?:is|was) (?:it|that|this|the (?:table|reservation|booking))\b.*\b(?:booked|reserved|confirmed|done|set)\b|\b(?:am i|are we) (?:booked|set|confirmed)\b/)) return `Not yet. It’s only on hold. ${holdLine(w, a)}`;
  if (is(/\bhow (?:do|can|would|should) (?:i|we)\b.*\b(?:book|reserve|confirm|say yes|take|get)\b|\bwhat (?:do|should) i (?:say|do|text)\b/)) return "Text me “book it” and it’s yours.";
  if (is(/\brefund|\bdeposit\b|\bcancell?(?:ation|ed)?\b|\bfee\b|\bif (?:i|we) can't\b/)) return "There’s no deposit on this one. If plans change, text me “cancel dinner” and it’s gone.".replace("dinner", a.meal);
  if (is(/\brain/)) return "You’ll be indoors, so let it.";
  if (is(/\bwhat happens\b|\bwhat (?:will|would|do) you do\b|\bwhat if\b/)) return "I confirm the table, put it on your calendar, and text you when it’s time to leave.";
  if (is(/\b(?:can|could|may) (?:i|we)\b.*\b(?:later|tomorrow|after|think)\b|\bhow long\b|\buntil when\b|\bstill (?:there|open|available|free|held)\b/)) return until > w.now ? `Any time before ${fmtSpoken(until)}. After that they can give it away.` : holdLine(w, a);
  if (is(/\bhow much\b|\bcosts?\b|\bprices?\b|\bpricey\b|\bexpensive\b|\bcheap\b/) && !is(/\b(?:you|plans?|subscription|a month|monthly)\b/)) return a.party === 1 ? `About $${r.price}, before drinks.` : `About $${r.price} each, so around $${r.price * a.party} for ${spell(a.party)}, before drinks.`;
  if (is(/\breviews?\b|\brat(?:ed|ings?)\b|\bstars\b/)) return `No reviews in this demo, only the basics. ${r.detail}, about $${r.price} each, ${r.miles} miles away.`;
  if (is(/\bshould (?:i|we)\b|\bworth it\b|\bany good\b|\b(?:is|are) (?:it|this|that|they|the food) (?:good|nice|ok|fancy)\b|\bwould you\b|\bdo you (?:like|recommend|think)\b|\brecommend\b|\bhow is it\b|\bwhat's it like\b|\bwhy (?:this|that|there|them)\b/)) {
    const why = whyThis(w, r, a.jake);
    const lead = is(/\bwhy\b/) ? "" : is(/\bshould\b|\bwould\b|\brecommend\b|\bdo you\b/) ? "I would. " : "It’s a good one. ";
    return `${lead}${r.detail}, ${r.miles} miles away.${why ? ` ${why}.` : ""}`;
  }
  if (is(/\bwhere\b|\bhow (?:far|close|near)\b|\baddress\b|\b(?:area|neighbou?rhood)\b|\bwalk|\bfar\b|\bnear\b/)) return memory(w, "home") ? `${r.miles} miles from home, an easy walk.` : "In the Mission.";
  if (is(/\bveg(?:etarian|an|gie)\b|\bwithout meat\b/)) return r.vegetarian ? "Yes, there’s plenty without meat." : "Not much without meat, to be honest. Say “somewhere else” and I’ll look again.";
  if (is(/\bshellfish\b|\bshrimp\b|\boysters?\b|\ballerg|\bjake\b/)) return r.shellfish ? "Mostly shellfish, so it’s not one for Jake." : "No shellfish on the menu, so Jake’s fine.";
  if (is(/\bmenu\b|\bwhat (?:kind|type|sort)\b|\bserve\b|\bwhat (?:do|does) (?:they|it) have\b|\bwhat is it\b|\bwhat food\b|\bwhat's (?:there|the food)\b/)) return `${r.detail}.${r.vegetarian ? " Plenty without meat, too." : ""}`;
  if (is(/\bhow many\b|\bwho(?:'s| is)\b.*\b(?:coming|for)\b|\bfor who\b/)) return a.party === 1 ? "It’s a seat for one." : `It’s a table for ${spell(a.party)}.`;
  if (is(/\bwhat time\b|\bwhen\b|\b(?:what|which) day\b/)) return `${capitalize(sayWhen(a.start, w.now))}.`;
  // Parking, dogs, the wine list: about the place, and not something the demo knows.
  if (pass === "last" && is(/\b(?:it|its|they|them|their|there|table|place|restaurant)\b/)) return `I can’t tell you that from here. ${holdLine(w, a)}`;
  return null;
}

/* ------------------------------------------------------- "want it?" and after */

/** Parked questions only hear texts that are plainly about tables. */
const TABLEWARE = new RegExp(`\\b(?:table|reservation|booking|restaurant|somewhere|someplace|people|place|${MEAL_NAMES})\\b`);
const aboutTables = (a: TableAsk, t: string) => names(a, t) || TABLEWARE.test(t) || CUISINE_WORDS.some(([re]) => re.test(t));
/** Nothing here is about dinner, whatever else it says. */
const OTHER_BUSINESS = /\b(?:flights?|fly|fare|package|parcel|receipt|weather|remind\w*|nudge\w*|call|meeting|list|calendar|birthday)\b/;

export function answerTable(w: World, a: TableAsk, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  if (pass === "before" && !aboutTables(a, t)) return null;
  // "Grab it" is what the flight says. "Book it" is the table's.
  if (pass === "before" && /\bgrab (?:it|that)\b/.test(t) && w.parked.some((x) => x.id === "fare")) return null;
  if (pass === "last" && OTHER_BUSINESS.test(t)) return null;
  const said = readFor(w, a, s, pass);
  const r = RESTAURANTS.find((x) => x.name === a.place);
  if (!r) return answerTomorrow(w, a, s, said);
  if (a.risky) return answerJake(w, a, r, s, pass, said);

  if (said === "yes") return bookTable(w, a, r);
  if (said === "no" || said === "mine") {
    return [
      patch(a.card, { state: "released" }),
      say(said === "no" ? "Let it go. Nothing’s booked." : "Okay, I’ll stay out of that one. I’ve let my hold go, so the table’s free."),
      ask(null),
      offer(...nextUp(w, "dinner", 3)),
    ];
  }
  // "Later" on its own is a later table. "Maybe later" is a later decision.
  if ((said === "wait" && t !== "later") || (pass === "now" && /^(?:keep )?hold(?:ing)? (?:it|that|the table|on to it)(?: for (?:me|us|now))*$/.test(t))) {
    return holdOn(w, a, s, { about: `Decide on ${a.place}`, line: `No rush. ${holdLine(w, a)}`, until: holdEnds(w, a) }, ["Book it", "Something earlier", "Never mind"]);
  }

  if (isNew(t)) return null;
  const change = (pass === "now" ? bring(w, a, s) : null) ?? changeSize(w, a, r, s, pass) ?? changePlace(w, a, r, s, pass);
  if (change) return change;
  if (pass === "now" && UNSEEN.test(t) && t.split(" ").length <= 8 && !OTHER_BUSINESS.test(t.replace(/\bbirthday (?=cake|candle)/, ""))) {
    return [say(`I can’t see that from here, only the food, the price and how far it is. ${holdLine(w, a)}`), ask(a), offer("Book it", "Something earlier", "Somewhere else")];
  }
  const about = said === "asks" || pass === "last" ? askTable(w, a, r, s, pass) : null;
  return about ? [say(about), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")] : null;
}

/** About the place, and past what the demo knows. */
const UNSEEN = /\b(?:parking|valet|outdoors?|outside|patio|terrace|rooftop|dogs?|pets?|kids?|kid[- ]friendly|children|baby|high ?chairs?|dress code|dressy|wear|wi-?fi|wheelchair|accessible|loud|noisy|music|view|window|booth|cake|candles?|corkage|byob|wine list|happy hour|gluten|celiac|halal|kosher|instagram|website|phone number)\b/;

/** "Invite Priya", "Ana's coming too": the group is already counted, anyone else needs a chair. */
function bring(w: World, a: TableAsk, s: Said): Step[] | null {
  const m = /^(?:(?:can|could) (?:we|i) )?(?:invite|bring|add|include) (?:my )?([\p{L}'-]+)(?: (?:too|as well|along))*$|^(?:my )?([\p{L}'-]+)(?:'s| is) coming(?: (?:too|as well|along))+$/u.exec(s.t);
  const who = m && findContact(m[1] ?? m[2]);
  if (!who) return null;
  const first = who.name.split(" ")[0];
  if (a.party >= 4 && /^(?:Jake|Sam|Ana)$/.test(first)) return [say(`${first}’s already one of the ${spell(a.party)}. Want it?`), ask(a), offer("Book it", "Something earlier", "Somewhere cheaper")];
  if (a.party >= LARGEST) return null;
  return revise(w, a, { party: a.party + 1 }, `With ${first}, that’s a table for ${spell(a.party + 1)}.`);
}

/** "5 PM has already gone by today. Tomorrow instead?" Saying yes only looks for a table. */
function answerTomorrow(w: World, a: TableAsk, s: Said, said: ReturnType<typeof readFor>): Step[] | null {
  if (said === "no" || said === "mine") return [say("No problem."), ask(null), offer(...nextUp(w, "dinner"))];
  if (said === "wait") return [say("No rush. Say when."), ask(a), offer(`Tomorrow at ${fmtSpoken(a.start)}`, "Never mind")];
  if (said === "yes") return table(w, { party: a.party, meal: a.meal, when: moment(a.start) });
  const when = timeOnly(s.raw, w.now, TIME_WORDS, { meal: a.meal === "drinks" ? "dinner" : a.meal });
  if (!when || (!when.explicitDay && !when.explicitTime)) return null;
  const day = when.explicitDay ? when.day! : dayStart(a.start);
  const clock = when.explicitTime && when.at !== undefined ? when.at - dayStart(when.at) : a.start - dayStart(a.start);
  return table(w, { party: a.party, meal: a.meal, when: moment(day + clock) });
}

/** "Is Jake coming?" A yes here is about Jake, so it never books anything. "Book it" does. */
function answerJake(w: World, a: TableAsk, r: Restaurant, s: Said, pass: Pass, said: ReturnType<typeof readFor>): Step[] | null {
  const { t } = s;
  const key = newCard(w);
  if (said === "yes" && names(a, t)) return [card(reservation(w, r, a.party, a.start, false), key), ...bookTable(w, { ...a, card: key, risky: undefined, jake: false }, r)];
  if (/^(?:never ?mind|nvm|forget (?:it|that)|(?:cancel|skip|leave|drop|scrap)(?: (?:it|that|this))?)$/.test(t)) return [say("No problem. Nothing’s booked."), ask(null), offer(...nextUp(w, "dinner", 3))];
  if (said === "no" || said === "mine" || JAKE_OUT.test(t) || /^(?:just us|he's out)\b/.test(t)) {
    return [
      say(`Then you’re set. ${r.name} can do ${fmtSpoken(a.start)}.`),
      card(reservation(w, r, a.party, a.start, false), key),
      ask({ ...a, card: key, risky: undefined, jake: false }),
      offer("Book it", "Something earlier", "Somewhere cheaper"),
    ];
  }
  if (said === "wait") return [say("No rush. Tell me when you know."), ask(a), offer("Jake’s not coming", "Somewhere safer")];
  const coming = /^(?:(?:yes|yeah|i think so)[, ]*)?(?:(?:jake|he)(?:'s| is| will be)? (?:coming|there|joining|going|in|be there)|he is|he will|probably|i think so)$/.test(t);
  if (said === "yes" || coming || (only(t, wordList(TABLE_TALK, "safe safer jake")) && /\bsafer?\b|\belse\b|\bdifferent\b|\bother\b|\banother\b/.test(t))) {
    return swap(w, a, places(w, { meal: a.meal, jake: true, tried: a.tried, cap: budgetOf(w) })[0], "Somewhere Jake can eat, then.");
  }
  if (isNew(t)) return null;
  // Changing the time or the size doesn't answer the question about Jake.
  const next = changeSize(w, a, r, s, pass)?.findLast((x) => x.do === "ask");
  return next?.do === "ask" && next.ask?.id === "table" && (next.ask.start !== a.start || next.ask.party !== a.party)
    ? [say(`${capitalize(sayWhen(next.ask.start, w.now))} for ${spell(next.ask.party)} could work. Is Jake coming, though?`), ask({ ...next.ask, risky: true }), offer("Jake’s not coming", "Somewhere safer")]
    : null;
}

function bookTable(w: World, a: TableAsk, r: Restaurant): Step[] {
  if (a.start <= w.now) {
    return [patch(a.card, { state: "released" }), say(`${fmtSpoken(a.start)} has come and gone, so I let that one go.`), ask(null), offer(`Book ${a.meal} for ${a.party} tomorrow`, ...nextUp(w, "dinner", 2))];
  }
  const late = holdEnds(w, a) < w.now ? "Their hold had run out, but the table was still there. " : "";
  const end = a.start + MEAL[a.meal].minutes * MINUTE;
  const leave = a.start - 25 * MINUTE;
  const key = bookingKey(w, a.meal, a.start);
  return [
    patch(a.card, { state: "booked" }),
    say(`${late}Booked. ${r.name}, ${sayWhen(a.start, w.now)}, table for ${a.party}.`),
    setEvent({ key, title: `${capitalize(a.meal)} at ${r.name}`, start: a.start, end, place: `${r.miles} mi from home`, status: "confirmed" }),
    ...(leave > w.now ? [setNudge({ key: `leave-${key}`, title: `Leave for ${r.name}`, at: leave, detail: "25 minutes door to table", status: "scheduled" })] : []),
    say(leave > w.now ? `It’s on your calendar, and I’ll text you at ${fmtSpoken(leave)} when it’s time to leave.` : "It’s on your calendar. You should head out now."),
    remember({ key: "dinner-spot", topic: "places", text: `${r.name} works for ${a.party === 1 ? "one" : `a table of ${a.party}`}`, source: "The table you just booked" }),
    ask({ id: "table-done", card: a.card, key, place: r.name, party: a.party, start: a.start, meal: a.meal }),
    offer(...(a.party >= 3 ? ["Text the group"] : a.party === 2 ? ["Text Sam"] : []), ...nextUp(w, "dinner", 2)),
  ];
}

/** Telling whoever is coming, and not telling them something else: "tell everyone I'm late" is its own message. */
const TELL_THEM = new RegExp(`^${LEAD_IN}(?:text|tell|message|invite|let) (?:the |my )?(?:group|everyone|everybody|them|guys|friends|people|others|rest)(?: (?:know|about (?:it|dinner|lunch|the plan)|the (?:plan|details|time|place)|where|when|too|now|then|please))*$`);
const TELL_SAM = new RegExp(`^${LEAD_IN}(?:text|tell|message|invite|let) sam(?: (?:know|too|about it|now|please))*$`);

/** Changes to a table that is already booked. */
export function answerBooked(w: World, a: BookedAsk, s: Said, pass: Pass): Step[] | null {
  const { t } = s;
  if (!event(w, a.key)) return null;
  if (TELL_THEM.test(t) || (a.party === 2 && TELL_SAM.test(t))) return tellThem(w, a);
  if (pass === "last" && OTHER_BUSINESS.test(t)) return null;
  // "Book dinner for 2 tomorrow" is a second table. "Dinner at 8" is still about this one.
  if (isNew(t) && (/^(?:book|reserve|find|get|grab|plan|arrange|set up|another|(?:i|we) (?:need|want))\b/.test(t) || !sameDay(dayIn(w, s, a.start), a.start))) return null;
  const place = a.place.toLowerCase().replace(/’/g, "'");
  if (pass === "before" && !TABLEWARE.test(t) && !t.includes(place)) return null;

  const cancel = new RegExp(`^${LEAD_IN}(?:cancel|undo|scrap|drop|call off|get rid of)(?: (?:it|that|this|that one|(?:the |my |our )?(?:table|reservation|booking|${MEAL_NAMES}|${place.replace(/[^\p{L}\p{N}' ]/gu, ".")})))?(?: (?:please|then|after all|now))*$`, "u");
  if (cancel.test(t)) {
    return [
      ...(a.card ? [patch(a.card, { state: "released" })] : []),
      { do: "event-cancel", key: a.key },
      { do: "nudge-status", key: `leave-${a.key}`, status: "cancelled" },
      say(`Cancelled ${a.place}. It’s off your calendar too.`),
      ask(null),
      offer(...nextUp(w, "dinner", 3)),
    ];
  }

  if (new RegExp(`^${LEAD_IN}(?:(?:keep|leave) (?:it|that|this)(?: (?:as (?:it )?is|there|alone|booked))?|(?:don't|do not) (?:change|touch|move|cancel) (?:it|that|anything))$`).test(t)) return stands(w);
  // "Want me to change that one?" is a question. "It’s on your calendar" isn't, so a no after it could be second thoughts.
  const asked = justAsked(w);
  const said = readReply(w, s, pass);
  if (asked && said === "yes") return [say("Okay. What should change?"), ask(a), offer("Something earlier", "Something later", "Cancel it")];
  if (asked && (said === "no" || said === "wait")) return stands(w);
  if (said === "no") return [say(`${a.place} is booked already. Cancel it, or leave it?`), ask(a), offer("Cancel it", "Leave it")];
  const move = moveBooked(w, a, s, pass, asked) ?? askBooked(w, a, s, pass);
  if (move) return move;
  if (pass === "now" && /\b(?:cheaper|closer|nearer|nicer|fancier|quieter|different|(?:somewhere|something|someplace) (?:else|new|quick|casual))\b/.test(t) && only(t, TABLE_TALK)) {
    return [say(`${a.place} is booked already. Cancel it, and I’ll look again.`), ask(a), offer("Cancel it", "Leave it")];
  }
  return null;
}

const dayIn = (w: World, s: Said, was: SimTime): SimTime => {
  const when = parseWhen(s.raw, w.now, { meal: "dinner" });
  return when.explicitDay ? when.day! : was;
};

/** "What time is it at?", "did you book it?", or "book it" a second time. */
function askBooked(w: World, a: BookedAsk, s: Said, pass: Pass): Step[] | null {
  const r = RESTAURANTS.find((x) => x.name === a.place);
  if (!r || pass === "last") return null;
  const line = /\b(?:book|reserve|confirm|hold)\w*\b/.test(s.t) && only(s.t, TABLE_QUESTIONS)
    ? `It’s booked, ${sayWhen(a.start, w.now)}, ${a.party === 1 ? "a seat for one" : `table for ${a.party}`}.`
    : askTable(w, { ...a, id: "table", jake: !r.shellfish, tried: [] }, r, s, pass);
  return line ? [say(line), ask(a), offer(...(a.party >= 3 ? ["Text the group"] : []), ...nextUp(w, "dinner", 2))] : null;
}

const stands = (w: World): Step[] => [say("Then it stands."), ask(null), offer(...nextUp(w, "dinner", 3))];

function tellThem(w: World, a: BookedAsk): Step[] {
  const oysters = RESTAURANTS.find((r) => r.name === a.place)?.shellfish ?? false;
  // Jake isn't invited to a place he can't eat at.
  const friends = ["Jake", "Sam", "Ana"].filter((n) => n !== "Jake" || !(oysters && jakeCant(w)));
  const to = a.party === 2 ? ["Sam"] : friends.slice(0, a.party - 1);
  const jake = to.includes("Jake") && jakeCant(w) ? " Jake, no shrimp anywhere on the menu." : "";
  return draft(w, {
    key: "group",
    to: joinNames(to),
    via: "text",
    body: `${capitalize(a.meal)} ${sayWhen(a.start, w.now)}, ${a.place}. Table’s under my name.${jake}`,
    reply: to.includes("Jake") ? { from: "Jake", text: jake ? "no shrimp?? im in" : "im in" } : { from: to[0], text: "yes! see you there" },
  }, to.length > 1 ? "Here’s what I’d send. Good to go?" : `Here’s what I’d send ${to[0]}. Good to go?`);
}

/** "Something earlier", "make it 8", "one more person" once it's booked. */
function moveBooked(w: World, a: BookedAsk, s: Said, pass: Pass, asked: boolean): Step[] | null {
  const { t } = s;
  const hours = MEAL[a.meal];
  const raw = s.raw.replace(/[’‘]/g, "'").replace(/[\s.!?]+$/, "");
  const booked = (to: Partial<BookedAsk>, words: string): Step[] => [
    say(words),
    ask({ ...a, ...to }),
    offer(...((to.party ?? a.party) >= 3 ? ["Text the group"] : []), ...nextUp(w, "dinner", 2)),
  ];

  const said = headcount(raw, a.party);
  if (said && said.n >= 1 && said.n <= LARGEST && only(said.rest, TABLE_TALK)) {
    return [...(a.card ? [patch(a.card, { party: said.n })] : []), ...booked({ party: said.n }, said.n === 1 ? "Now it’s a seat for one. Same time." : `Now it’s a table for ${spell(said.n)}. Same time.`)];
  }

  // "Later!" right after a booking is goodbye.
  const nudgeBy = only(t, TABLE_TALK) && (asked || t !== "later") ? (/\b(?:earlier|sooner)\b/.test(t) ? -75 : /\blater\b/.test(t) ? 75 : 0) : 0;
  const when = timeOnly(raw, w.now, [...TIME_WORDS, ...MEAL_NAMES.split("|")], { meal: a.meal === "drinks" ? "dinner" : a.meal });
  const named = when && (when.explicitTime || when.explicitDay) ? when : null;
  if (!named && !nudgeBy) return null;
  if (isNew(t)) return null;

  const day = named?.explicitDay ? named.day! : dayStart(a.start);
  const wanted = named ? day + (named.explicitTime && named.at !== undefined ? named.at - dayStart(named.at) : a.start - dayStart(a.start)) : a.start + nudgeBy * MINUTE;
  const next = Math.min(Math.max(wanted, at(day, ...hours.first)), at(day, ...hours.last));
  const taken = mealOn(w, a.meal, next);
  if (next <= w.now) return booked({}, `That’s already gone by. It’s still ${sayWhen(a.start, w.now)}.`);
  if (next === a.start) return booked({}, nudgeBy ? `${fmtSpoken(a.start)} is the ${nudgeBy < 0 ? "first" : "last"} table they have, so it stays.` : `It’s already ${sayWhen(a.start, w.now)}.`);
  if (taken && taken.key !== a.key) return booked({}, `You already have ${placeOf(taken)} ${sayWhen(taken.start, w.now)}. I’ve left this one ${sayWhen(a.start, w.now)}.`);
  const leave = next - 25 * MINUTE;
  return [
    ...(a.card ? [patch(a.card, { start: next })] : []),
    setEvent({ key: a.key, title: `${capitalize(a.meal)} at ${a.place}`, start: next, end: next + hours.minutes * MINUTE, status: "confirmed" }),
    ...(leave > w.now ? [setNudge({ key: `leave-${a.key}`, title: `Leave for ${a.place}`, at: leave, detail: "25 minutes door to table", status: "scheduled" })] : []),
    ...booked({ start: next }, `${wanted === next ? "Moved to" : "Closest they have is"} ${sameDay(next, a.start) ? fmtSpoken(next) : sayWhen(next, w.now)}. Calendar and nudge are updated.`),
  ];
}
