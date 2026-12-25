import { fmtSpoken, sayClock } from "@/lib/sim/clock";
import { RESTAURANTS } from "@/lib/sim/data";
import { plural, spell } from "@/lib/sim/kit";
import { capitalize, joinNames } from "@/lib/sim/text";
import type { Card, Input, ReservationCard } from "@/lib/sim/types";
import { handled } from "@/lib/sim/world";
import { standing, type Exchange } from "./exchange";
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
  /** Nothing left to wait for or decide, so it can be called done. */
  finished?: true;
  /** The message with the card that shows it. */
  shownBy?: string;
};

/** From this weight on it's something that happened, not only something that was said. */
const NOTABLE = 40;

/** "Dinner", going by the hour, or by the place if it only does one meal. */
export function mealOf(card: ReservationCard): string {
  const meals = RESTAURANTS.find((r) => r.name === card.place)?.meals;
  if (meals?.length === 1) return capitalize(meals[0]);
  const hour = new Date(card.start).getUTCHours();
  return hour < 11 ? "Breakfast" : hour < 16 ? "Lunch" : "Dinner";
}

const firstNames = (to: string) => to.split(/, | and /).map((name) => name.split(" ")[0]);

/** Reads the last state a card was in. The ones before it tell how it got there. */
function fromCard(states: Card[]): Outcome {
  const card = states[states.length - 1];
  switch (card.kind) {
    case "reservation": {
      const meal = mealOf(card);
      const noun = meal.toLowerCase();
      if (card.state === "booked") return { text: `${meal} for ${spell(card.party)}, booked.`, noun, weight: 100, finished: true };
      if (card.state === "held") return { text: `A table for ${spell(card.party)}, on hold.`, noun, weight: 45 };
      return { text: "Table let go.", noun, weight: 15 };
    }
    case "fare": {
      const fares = states.filter((s) => s.kind === "fare");
      const saved = fares[0].price - card.price;
      const cheaper = `${card.toCity}, $${saved} cheaper.`;
      if (card.state === "booked") return { text: saved > 0 ? cheaper : `${card.toCity}, booked.`, noun: "a flight", weight: 100, finished: true };
      if (fares.some((s) => s.state === "booked")) return { text: `${card.toCity}, called off.`, noun: "a flight", weight: 20 };
      if (card.state === "dropped" && saved > 0) return { text: cheaper, noun: "a flight", weight: 85 };
      return { text: `Watching fares to ${card.toCity}.`, noun: "a flight", weight: 55 };
    }
    case "split": {
      const others = card.shares.filter((s) => s.who !== "You").map((s) => s.who);
      if (card.state === "paid") return { text: others.length === 1 ? `${others[0]} paid.` : "Everyone paid.", noun: "the bill", weight: 98, finished: true };
      return { text: "The bill, split to the cent.", noun: "the bill", weight: card.state === "requested" ? 85 : 60 };
    }
    case "tracking":
      return card.state === "delivered" && card.deliveredAt !== undefined
        ? { text: `Delivered at ${fmtSpoken(card.deliveredAt)}.`, noun: "a package", weight: 90, finished: true }
        : { text: "Package found.", noun: "a package", weight: 55 };
    case "prep":
      return { text: `Ready for ${sayClock(card.start)}.`, noun: "a call", weight: 72, finished: true };
    case "briefing":
      return { text: "The whole day, covered.", noun: "the day", weight: 70, finished: true };
    case "event": {
      const how = { added: "on the calendar", moved: "moved", cancelled: "off the calendar" }[card.state];
      return { text: card.title.length <= 20 ? `${card.title}, ${how}.` : `${capitalize(how)}.`, noun: "the calendar", weight: 75, finished: true };
    }
    case "reminder":
      if (card.state === "set") return { text: "One less thing to remember.", noun: "a reminder", weight: 74, finished: true };
      return card.state === "done"
        ? { text: "Reminded, right on time.", noun: "a reminder", weight: 76, finished: true }
        : { text: "Reminder called off.", noun: "a reminder", weight: 20 };
    case "outbound": {
      const names = firstNames(card.to);
      if (card.state === "sent" || card.state === "replied") {
        return { text: `${joinNames(names)} ${names.length === 1 ? "knows" : "know"}.`, noun: "a message", weight: 80, finished: true };
      }
      if (card.state === "scheduled") return { text: `A note to ${joinNames(names)}, set to send.`, noun: "a message", weight: 68 };
      return card.state === "draft"
        ? { text: `A note to ${joinNames(names)}, ready.`, noun: "a message", weight: 35 }
        : { text: "Nothing sent.", noun: "a message", weight: 10 };
    }
    case "agenda":
      return { text: "The day, at a glance.", noun: "the day", weight: 38 };
    case "facts":
    case "link":
      return { text: "One good answer.", noun: "an answer", weight: 25 };
  }
}

/** Between equals, the last word counts: "off the calendar" rather than "on the calendar". */
const strongest = (list: Outcome[]) => list.reduce((best, o) => (o.weight >= best.weight ? o : best));

export function outcomeOf(exchange: Exchange, turns: Turn[]): Outcome {
  const own = exchange.own.map((i) => turns[i]);
  const cards = new Map<string, Card[]>();
  for (const h of own.flatMap((t) => t.happenings)) {
    if (h.do === "add" && h.message.kind === "card") cards.set(h.message.id, [h.message.card]);
    else if (h.do === "change") cards.get(h.id)?.push(h.card);
  }
  if (cards.size) return strongest([...cards].map(([id, states]) => ({ ...fromCard(states), shownBy: id })));

  // No card: see whether anything was kept.
  const before = handled(own[0].before);
  const after = handled(own[own.length - 1].after);
  if (after.done > before.done) return { text: "One less thing to remember.", noun: "a to-do", weight: 50, finished: true };
  if (after.memories > before.memories) return { text: "Remembered.", noun: "a detail", weight: 35 };
  if (own.some(answered)) return { text: "One good answer.", noun: "an answer", weight: 10 };
  // Small talk is no achievement, so the count can stand on its own. Something it couldn't help with is the last thing to show.
  return { text: "", noun: "a chat", weight: own.every(lost) ? -40 : 2 };
}

/** It had no answer to this one. */
const lost = (turn: Turn) => turn.steps.some((s) => s.do === "unsure");

const QUESTION = /\?$|^(what|how|who|when|where|why|which|can|could|do|does|is|are|will|should)\b/i;

/** Asked something and got it: a question with a real reply, or a sum with a number in it. */
function answered(turn: Turn): boolean {
  if (turn.input.t !== "text" || lost(turn)) return false;
  const reply = turn.steps.map((s) => (s.do === "say" ? s.text : "")).join(" ");
  return QUESTION.test(turn.input.text.trim()) || /\d/.test(reply);
}

/** Whether there's anything in it that someone would want to show. */
export const presentable = (exchange: Exchange, turns: Turn[]) => outcomeOf(exchange, turns).weight > 0;

/** Whether something came of it. */
export const notable = (exchange: Exchange, turns: Turn[]) => outcomeOf(exchange, turns).weight >= NOTABLE;

/** The ones something came of, as things stand now. */
export const achievements = (list: Exchange[], turns: Turn[]) => standing(list, turns).filter((e) => notable(e, turns));

/** How many texts the visitor sent across these exchanges. */
export const textsIn = (list: Exchange[], inputs: Input[]) => list.flatMap((e) => e.own).filter((i) => inputs[i].t === "text").length;

/** "Dinner and a flight, handled.", or nothing when they're too many or too much alike to list. */
function listed(outcomes: Outcome[], how: string): string {
  const nouns = [...new Set(outcomes.map((o) => o.noun))];
  return nouns.length > 1 && nouns.length <= 3 ? `${capitalize(joinNames(nouns))}, ${how}.` : "";
}

/** What several errands came to. A number is only ever how many are finished, so anyone can count them on the poster. */
function together(outcomes: Outcome[]): string {
  const finished = outcomes.filter((o) => o.finished);
  if (finished.length > 1) return listed(finished, "handled") || `${capitalize(spell(finished.length))} things done.`;
  const started = finished.length ? "" : listed(outcomes.filter((o) => o.weight >= NOTABLE), "under way");
  return started || strongest(outcomes).text;
}

/** "2 texts. Dinner for four, booked." */
export function lineFor(list: Exchange[], turns: Turn[]): string {
  if (!list.length) return "";
  const count = `${plural(textsIn(list, turns.map((t) => t.input)), "text")}.`;
  return `${count} ${together(standing(list, turns).map((e) => outcomeOf(e, turns)))}`.trim();
}

/** The exchange most worth showing: something finished and not undone since, in a few texts, and recent. */
export function bestOf(all: Exchange[], turns: Turn[]): Exchange | undefined {
  const list = standing(all, turns);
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
