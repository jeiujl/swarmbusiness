import { fmtSpoken, sayClock } from "@/lib/sim/clock";
import { RESTAURANTS } from "@/lib/sim/data";
import { plural, spell } from "@/lib/sim/kit";
import { simulate } from "@/lib/sim/simulate";
import { capitalize, joinNames } from "@/lib/sim/text";
import type { Card, Input, ReservationCard, SimTime } from "@/lib/sim/types";
import { handled } from "@/lib/sim/world";
import { inputsOf, type Exchange } from "./exchange";
import type { Turn } from "./trace";

/*
 * What a conversation got done, in a few words big enough for a poster. Only
 * ever read off the cards and the world, so it can't claim more than happened.
 */

export type Outcome = {
  /** "Dinner for four, booked." */
  text: string;
  /** For a list of several: "dinner", "a flight". */
  noun: string;
  /** How good a story it makes. Finished beats pending, pending beats chat. */
  weight: number;
};

/** "Dinner", going by the hour, or by the place if it only does one meal. */
export function mealOf(card: ReservationCard): string {
  const meals = RESTAURANTS.find((r) => r.name === card.place)?.meals;
  if (meals?.length === 1) return capitalize(meals[0]);
  const hour = new Date(card.start).getUTCHours();
  return hour < 11 ? "Breakfast" : hour < 16 ? "Lunch" : "Dinner";
}

const firstNames = (to: string) => to.split(/, | and /).map((name) => name.split(" ")[0]);

/** `was` is the card as it first appeared. */
function fromCard(card: Card, was: Card): Outcome {
  switch (card.kind) {
    case "reservation": {
      const meal = mealOf(card);
      const noun = meal.toLowerCase();
      if (card.state === "booked") return { text: `${meal} for ${spell(card.party)}, booked.`, noun, weight: 100 };
      if (card.state === "held") return { text: `A table for ${spell(card.party)}, on hold.`, noun, weight: 45 };
      return { text: "Table let go.", noun, weight: 15 };
    }
    case "fare": {
      const saved = was.kind === "fare" ? was.price - card.price : 0;
      const cheaper = `${card.toCity}, $${saved} cheaper.`;
      if (card.state === "booked") return { text: saved > 0 ? cheaper : `${card.toCity}, booked.`, noun: "a flight", weight: 100 };
      if (card.state === "dropped" && saved > 0) return { text: cheaper, noun: "a flight", weight: 85 };
      return { text: `Watching fares to ${card.toCity}.`, noun: "a flight", weight: 55 };
    }
    case "split": {
      const others = card.shares.filter((s) => s.who !== "You").map((s) => s.who);
      if (card.state === "paid") return { text: others.length === 1 ? `${others[0]} paid.` : "Everyone paid.", noun: "the bill", weight: 98 };
      return { text: "The bill, split to the cent.", noun: "the bill", weight: card.state === "requested" ? 85 : 60 };
    }
    case "tracking":
      return card.state === "delivered" && card.deliveredAt !== undefined
        ? { text: `Delivered at ${fmtSpoken(card.deliveredAt)}.`, noun: "a package", weight: 90 }
        : { text: "Package found.", noun: "a package", weight: 55 };
    case "prep":
      return { text: `Ready for ${sayClock(card.start)}.`, noun: "a call", weight: 72 };
    case "briefing":
      return { text: "The whole day, covered.", noun: "the day", weight: 70 };
    case "event": {
      const how = { added: "on the calendar", moved: "moved", cancelled: "off the calendar" }[card.state];
      return { text: card.title.length <= 20 ? `${card.title}, ${how}.` : `${capitalize(how)}.`, noun: "the calendar", weight: 75 };
    }
    case "reminder":
      if (card.state === "set") return { text: "One less thing to remember.", noun: "a reminder", weight: 74 };
      return card.state === "done"
        ? { text: "Reminded, right on time.", noun: "a reminder", weight: 76 }
        : { text: "Reminder called off.", noun: "a reminder", weight: 20 };
    case "outbound": {
      const names = firstNames(card.to);
      if (card.state === "sent" || card.state === "replied") {
        return { text: `${joinNames(names)} ${names.length === 1 ? "knows" : "know"}.`, noun: "a message", weight: 80 };
      }
      if (card.state === "scheduled") return { text: `A note to ${joinNames(names)}, set to send.`, noun: "a message", weight: 68 };
      return card.state === "draft"
        ? { text: `A note to ${joinNames(names)}, ready.`, noun: "a message", weight: 35 }
        : { text: "Nothing sent.", noun: "a message", weight: 10 };
    }
    case "agenda":
      return { text: "The day, at a glance.", noun: "the day", weight: 40 };
    case "facts":
    case "link":
      return { text: "One good answer.", noun: "an answer", weight: 25 };
  }
}

export function outcomeOf(exchange: Exchange, turns: Turn[]): Outcome {
  const own = exchange.own.map((i) => turns[i]);
  const first = new Map<string, Card>();
  const last = new Map<string, Card>();
  for (const h of own.flatMap((t) => t.happenings)) {
    if (h.do === "add" && h.message.kind === "card") {
      first.set(h.message.id, h.message.card);
      last.set(h.message.id, h.message.card);
    } else if (h.do === "change" && first.has(h.id)) last.set(h.id, h.card);
  }
  // Between equals, the last word counts: "moved" rather than "on the calendar".
  const told = [...last].map(([id, card]) => fromCard(card, first.get(id) ?? card)).reverse().sort((a, b) => b.weight - a.weight);
  if (told.length) return told[0];

  // No card: see whether anything was kept.
  const before = handled(own[0].before);
  const after = handled(own[own.length - 1].after);
  if (after.done > before.done) return { text: "One less thing to remember.", noun: "a to-do", weight: 50 };
  if (after.memories > before.memories) return { text: "Remembered.", noun: "a detail", weight: 35 };
  // Small talk, or something it couldn't help with, is no achievement: the count can stand on its own.
  return own.some(answered) ? { text: "One good answer.", noun: "an answer", weight: 10 } : { text: "", noun: "a chat", weight: 2 };
}

const QUESTION = /\?$|^(what|how|who|when|where|why|which|can|could|do|does|is|are|will|should)\b/i;

/** Asked something and got it: a question with a real reply, or a sum with a number in it. */
function answered(turn: Turn): boolean {
  if (turn.input.t !== "text" || turn.steps.some((s) => s.do === "unsure")) return false;
  const reply = turn.steps.map((s) => (s.do === "say" ? s.text : "")).join(" ");
  return QUESTION.test(turn.input.text.trim()) || /\d/.test(reply);
}

/** How many texts the visitor sent across these exchanges. */
export const textsIn = (list: Exchange[], inputs: Input[]) => list.flatMap((e) => e.own).filter((i) => inputs[i].t === "text").length;

/** "2 texts. Dinner for four, booked." */
export function lineFor(list: Exchange[], turns: Turn[], base: SimTime): string {
  if (!list.length) return "";
  const inputs = turns.map((t) => t.input);
  const count = `${plural(textsIn(list, inputs), "text")}.`;
  const outcomes = list.map((e) => outcomeOf(e, turns));
  if (outcomes.length === 1) return `${count} ${outcomes[0].text}`.trim();
  const nouns = [...new Set(outcomes.filter((o) => o.weight >= 40).map((o) => o.noun))];
  if (nouns.length > 1 && nouns.length <= 3) return `${count} ${capitalize(joinNames(nouns))}, handled.`;
  const { done } = handled(simulate(base, inputsOf(list).map((i) => inputs[i])));
  if (done > 1) return `${count} ${capitalize(spell(done))} things done.`;
  return `${count} ${[...outcomes].sort((a, b) => b.weight - a.weight)[0].text}`.trim();
}

/** The exchange most worth showing: something finished, in a few texts, and recent. */
export function bestOf(list: Exchange[], turns: Turn[]): Exchange | undefined {
  const inputs = turns.map((t) => t.input);
  const score = (e: Exchange, i: number) => {
    const texts = textsIn([e], inputs);
    // A back and forth beats a single question, but past a handful of texts it stops being a quick win.
    return outcomeOf(e, turns).weight + Math.min(texts, 3) * 5 - Math.max(0, texts - 5) * 4 - e.needs.length * 3 + (i / list.length) * 12;
  };
  let best: Exchange | undefined;
  let top = -Infinity;
  list.forEach((e, i) => {
    const s = score(e, i);
    if (s >= top) [best, top] = [e, s];
  });
  return best;
}
