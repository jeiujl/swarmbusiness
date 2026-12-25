import { summarize } from "@/lib/sim/summary";
import type { Card, Message } from "@/lib/sim/types";
import { standing, type Exchange } from "./exchange";
import type { Poster } from "./layout";
import { achievements, outcomeOf, presentable } from "./outcome";
import type { Pick, Story } from "./story";

/*
 * Chooses the messages for a poster. The visitor's own texts and the thing that
 * got done go on whenever they fit. What was said about it joins them only while
 * everything can stay big.
 */

/** How a pick fits: as it should, with less of the pictures, only in smaller words, or not at all. */
export type Fit = "bold" | "cut" | "small" | "over";
type Fits = (pick: Pick) => Fit;

export const fitOf = (poster: Poster | null): Fit => (!poster ? "over" : !poster.bold ? "small" : poster.whole ? "bold" : "cut");

/** Up to here a message only goes on when somebody asks for it. */
const ENOUGH = 10;

const DONE = new Set(["booked", "paid", "sent", "replied", "delivered", "done", "added", "moved", "dropped", "scheduled"]);

/** Two cards about one thing: a lunch, and the same lunch an hour later. */
const alike = (a: Card, b: Card) => a.kind === b.kind && summarize(a, 0).title === summarize(b, 0).title;

/** How much of the story a message carries. `main` is the card the line above it is about. */
function worth(message: Message, index: number, own: Message[], main?: string): number {
  const lastMine = own.findLastIndex((m) => m.from === "me");
  switch (message.kind) {
    case "card": {
      const { card } = message;
      if (message.id === main) return 99;
      if (own.slice(index + 1).some((m) => m.kind === "card" && alike(m.card, card))) return ENOUGH;
      return 80 + ("state" in card && DONE.has(card.state) ? 10 : 0) - (card.kind === "outbound" ? 6 : 0);
    }
    case "text":
      if (message.from === "me") return 100 - index * 0.1;
      // The answer to their last text carries the ending. Short ones are the better lines.
      return (index > lastMine ? 62 : 40) - message.text.length * 0.12 + (index === own.length - 1 ? 6 : 0);
    case "photo":
      return message.from === "me" ? 30 : 34;
    case "marker":
      // "Today 11:52 AM" is only worth its space when the visitor wrote back after the wait.
      return message.tone === "time" && index > 0 && index < lastMine ? 20 : 8;
  }
}

export const messagesOf = (story: Story, exchange: Exchange): Message[] => {
  const at = story.exchanges.indexOf(exchange);
  return story.messages.filter((m) => m.exchange === at).map((m) => m.message);
};

/** What can be ticked by hand: everything but time stamps that say nothing about the story. */
export const offeredFrom = (story: Story, exchange: Exchange): Message[] =>
  messagesOf(story, exchange).filter((m, i, own) => m.kind !== "marker" || m.tone !== "time" || worth(m, i, own) > ENOUGH);

/** The same for several errands at once, where only what started each one and what came of it matters. */
export const offeredAcross = (story: Story, exchanges: Exchange[]): Message[] =>
  exchanges.flatMap((e) => {
    const own = messagesOf(story, e);
    const opener = own.find((m) => m.from === "me" && m.kind === "text");
    return own.filter((m) => m === opener || m.kind === "card");
  });

/** Messages in the order they'd be given up last. */
const byWorth = (own: Message[], main?: string) =>
  own
    .map((message, i) => ({ message, worth: worth(message, i, own, main) }))
    .filter((m) => m.worth > ENOUGH)
    .sort((a, b) => b.worth - a.worth)
    .map((m) => m.message);

export function pickFrom(story: Story, exchange: Exchange, fits: Fits): Pick {
  const main = outcomeOf(exchange, story.turns).shownBy;
  const order = byWorth(messagesOf(story, exchange), main);
  const pick = new Set<string>();
  for (const message of order) {
    pick.add(message.id);
    const fit = fits(pick);
    const needed = message.id === main || (message.from === "me" && message.kind === "text");
    if (fit === "over" || (fit !== "bold" && !needed)) pick.delete(message.id);
  }
  // Something always has to be on it, even if it's one long text.
  if (!pick.size && order[0]) pick.add(order[0].id);
  return pick;
}

/** The errands worth telling: the ones something came of. Failing that, whatever got an answer. */
function worthTelling({ turns }: Story, exchanges: Exchange[]): Exchange[] {
  const done = achievements(exchanges, turns);
  if (done.length) return done;
  const told = standing(exchanges, turns).filter((e) => presentable(e, turns));
  return told.length ? told : exchanges;
}

/** Several errands on one poster: what came of each, and the text that started each one if they can all be big. */
export function pickAcross(story: Story, exchanges: Exchange[], fits: Fits): Pick {
  const told = worthTelling(story, exchanges);
  if (told.length === 1) return pickFrom(story, told[0], fits);
  const ranked = [...told]
    .sort((a, b) => outcomeOf(b, story.turns).weight - outcomeOf(a, story.turns).weight)
    .map((e) => byWorth(messagesOf(story, e), outcomeOf(e, story.turns).shownBy));
  const pick = new Set<string>();
  const openers: string[] = [];
  for (const order of ranked) {
    const text = order.find((m) => m.from === "me");
    const main = order.find((m) => m.kind === "card") ?? text;
    if (!main) continue;
    pick.add(main.id);
    if (fits(pick) === "over") pick.delete(main.id);
    else if (text) openers.push(text.id);
  }
  // Small talk has nothing to show for itself but the replies.
  if (!ranked.some((order) => order.some((m) => m.kind === "card"))) {
    for (const { id } of ranked.flat()) {
      pick.add(id);
      if (fits(pick) !== "bold" && !openers.includes(id)) pick.delete(id);
    }
    return pick;
  }
  const whole = new Set([...pick, ...openers]);
  const fit = fits(whole);
  return fit === "bold" || fit === "cut" ? whole : pick;
}

/** As much of a pick made by hand as this format has room for, keeping what matters most. */
export function trim(story: Story, wanted: Pick, fits: Fits): Pick {
  if (fits(wanted) !== "over") return wanted;
  const chosen = story.messages.filter((m) => wanted.has(m.message.id)).map((m) => m.message);
  const pick = new Set<string>();
  for (const message of byWorth(chosen)) {
    pick.add(message.id);
    if (fits(pick) === "over") pick.delete(message.id);
  }
  return pick;
}
