import { fmtDateShort, fmtDay, fmtRange, fmtTime } from "@/lib/sim/clock";
import { summarize } from "@/lib/sim/summary";
import { joinNames, money } from "@/lib/sim/text";
import type { Card, SimTime } from "@/lib/sim/types";
import { linkArt } from "./art";
import { clamp } from "./ease";
import { dial, leaf, navy, PLANE, slip } from "./objects";
import { box, type Pen, type Type } from "./pen";
import { route } from "./route";
import { BODY, done, either, face, fit, mark, snug, swap, TITLE, type Mark, type Sheet } from "./sheet";
import { sky } from "./sky";
import { table } from "./table";

/*
 * A card when it has to share a poster with several others: a glimpse of its
 * picture, its name, and what came of it. A list of these reads as a day's work.
 */

const TALL = 64;
const TILE = 44;
const PAD = 10;
const LEFT = PAD + TILE + 12;

const MARKS: Partial<Record<string, Mark>> = {
  booked: "tick",
  paid: "tick",
  sent: "tick",
  replied: "tick",
  delivered: "tick",
  added: "tick",
  moved: "tick",
  set: "tick",
  done: "tick",
  held: "left",
  requested: "clock",
  scheduled: "clock",
  draft: "pencil",
  released: "off",
  cancelled: "off",
  discarded: "off",
};

const markOf = (card: Card) => ("state" in card ? MARKS[card.state] : undefined);
/** Kept free on the right, for the mark if it has one. */
const clear = (card: Card) => (markOf(card) ? 44 : 16);

/** The name on it, with the price where there's room. */
function named(card: Card, now: SimTime): string[] {
  const { title } = summarize(card, now);
  if (card.kind === "split") return [title, card.place];
  if (card.kind === "fare") return [title, `${card.from} to ${card.to}`];
  if (card.kind === "briefing") return [title, `${card.weather.now}° today`];
  return [title];
}

/** The line under it, in as many words as there's room for. */
function said(card: Card, now: SimTime): string[] {
  switch (card.kind) {
    case "reservation": {
      const day = fmtDay(card.start, now);
      return [`${day} at ${fmtTime(card.start)}, table for ${card.party}`, `${day} at ${fmtTime(card.start)}`, `${day}, ${fmtTime(card.start, "bare")}`];
    }
    case "fare": {
      const date = fmtDateShort(card.depart);
      if (card.state === "booked") return card.seat ? [`${date}, seat ${card.seat}`, date] : [date];
      return [card.state === "dropped" ? `Down $${(card.history.at(-2) ?? card.price) - card.price}` : `Watching for $${card.target}`];
    }
    case "split": {
      const others = card.shares.filter((share) => share.who !== "You");
      if (card.state === "paid") return others.length === 1 ? [`${others[0].who} paid ${money(others[0].cents)}`, `${others[0].who} paid`] : ["Everyone paid"];
      return [card.shares.map((share) => `${share.who} ${money(share.cents)}`).join(", "), `Split ${card.shares.length} ways`];
    }
    case "tracking": {
      if (card.state === "moving") return [`Arriving ${fmtRange(...card.window)}`, `By ${fmtTime(card.window[1])}`];
      return card.deliveredAt === undefined ? ["Delivered"] : [`Delivered at ${fmtTime(card.deliveredAt)}`, "Delivered"];
    }
    case "event":
      return [`${fmtDay(card.start, now)}, ${fmtRange(card.start, card.end)}`, `${fmtDay(card.start, now)} at ${fmtTime(card.start)}`, fmtDay(card.start, now)];
    case "briefing": {
      const next = card.items.find((item) => item.key) ?? card.items[0];
      return next ? [`${next.title} at ${fmtTime(next.at, "short")}`, next.title] : ["Nothing on today"];
    }
    case "prep":
      return [`${fmtDay(card.start, now)}, ${fmtRange(card.start, card.end)}`, `${fmtDay(card.start, now)} at ${fmtTime(card.start)}`];
    case "agenda":
      return card.items.length ? [joinNames(card.items.map((item) => item.title)), `${card.items[0].title} and ${card.items.length - 1} more`] : ["Nothing on"];
    default:
      return summarize(card, now).lines.slice(0, 1);
  }
}

/** The narrowest it can be before its name, and before the line under it, has to be cut short. */
export function narrowest(pen: Pen, card: Card, now: SimTime): number[] {
  const least = (ways: string[], type: Type) => LEFT + Math.min(...ways.map((way) => snug(pen, way, type))) + 0.5 + clear(card);
  return [least(named(card, now), TITLE), least(said(card, now), BODY)];
}

/** Part of a card's picture, drawn `across` wide with this spot of it as near the middle of the tile as its edges allow. */
function glimpse(s: Sheet, across: number, [u, v]: readonly [number, number], picture: (part: Sheet) => number) {
  const part = { ...s, w: across, view: Infinity };
  const tall = picture({ ...part, ink: false });
  s.pen.at({ x: clamp(TILE / 2 - u * across, TILE - across, 0), y: clamp(TILE / 2 - v * tall, TILE - tall, 0) }, () => picture(part));
}

function tile(s: Sheet, card: Card, was: Card) {
  const { pen, colors } = s;
  const framed = (draw: () => void) => pen.at({ clip: box(0, 0, TILE, TILE, 11) }, draw);
  switch (card.kind) {
    case "reservation":
      return framed(() => glimpse(s, 124, [0.5, 0.5], (part) => table(part, card, was.kind === card.kind ? was : card)));
    case "tracking":
      return framed(() => glimpse(s, 210, [0.3, 0.79], (part) => route(part, card, was.kind === card.kind ? was : card)));
    case "briefing":
      return framed(() => glimpse(s, 128, [0.76, 0.42], (part) => sky(part, card.weather.icon)));
    case "link":
      return framed(() => glimpse(s, 104, [0.5, 0.5], (part) => linkArt(part, card.art)));
    case "fare":
      return framed(() => {
        pen.fill(box(0, 0, TILE, TILE), navy(TILE, TILE));
        pen.at({ x: 22, y: 22, turn: -32, scale: 1.75 }, () => pen.fill(PLANE, "#ffffff"));
      });
    case "event":
    case "agenda":
      return pen.at({ x: 1.5, scale: TILE / 58 }, () => leaf(s, card.kind === "event" ? card.start : card.day, colors.paper));
    case "reminder":
      return pen.at({ scale: TILE / 56 }, () => dial(s, card.at, card.state === "done" ? (was.kind === card.kind && was.state === "done" ? Infinity : s.since) : -1));
    case "prep":
      return face(s, card.people[0]?.name ?? card.title, 0, 0, TILE);
    case "outbound":
      return face(s, card.to, 0, 0, TILE);
    case "split":
    case "facts":
      return pen.at({ x: 5 }, () => {
        pen.fill(slip(34, TILE, "both"), colors.paper);
        pen.stroke("M11 9h12", colors.onGray, 2.6);
        pen.stroke("M8 17h9M24 17h2M8 23.500h7M24 23.500h2", colors.hollow, 2);
        pen.stroke("M8 32h5M21 32h5", colors.onGray, 2.6);
      });
  }
}

/** Draws the slim form of a card that may have just turned into this from `was`. Returns its height. */
export function slim(s: Sheet, card: Card, was: Card): number {
  if (!s.ink) return TALL;
  const { pen, colors, w, now, since } = s;
  const off = markOf(card) === "off";
  pen.at({ x: PAD, y: PAD, alpha: off ? 0.5 : 1 }, () => tile(s, card, was));

  const wide = w - LEFT - clear(card);
  fit(s, either(pen, named(card, now), TITLE, wide), LEFT, 11, 22, TITLE, off ? colors.quiet : colors.onGray, wide);
  const say = (c: Card) => either(pen, said(c, now), BODY, wide);
  swap(s, say(was), say(card), (text) => fit(s, text, LEFT, 33, 20, BODY, colors.quiet, wide));

  const [before, after] = [markOf(was), markOf(card)];
  if (after) swap(s, before === after ? after : before, after, (which) => {
    if (which === "tick") done(s, w - 25, TALL / 2, 22, which === after && before !== after ? since - 0.06 : Infinity);
    else if (which) mark(s, which, w - 33, TALL / 2 - 8);
  });
  return TALL;
}
