import { DAYS, fmtDateShort, fmtDay, fmtRange, fmtTime, sayDay, weekday } from "@/lib/sim/clock";
import { summarize } from "@/lib/sim/summary";
import { capitalize, joinNames, money } from "@/lib/sim/text";
import type { AgendaItem, BriefingCard, Card, FareCard, OutboundCard, ReservationCard, SimTime, SplitCard, TrackingCard } from "@/lib/sim/types";
import { clamp, lerp, ramp, springAt } from "./ease";
import { mix, type Palette } from "./palette";
import { box, dot, ellipsis, line, wrap, type Pen, type Type } from "./pen";

/*
 * Cards for the poster, in the thread's own points. Each one is a single
 * function that walks down the card and returns its height, drawing as it goes
 * or only measuring, so the two can never disagree.
 */

export type Sheet = {
  pen: Pen;
  colors: Palette;
  w: number;
  now: SimTime;
  /** Off while measuring. */
  ink: boolean;
  /** Seconds since the card landed, and since it last changed. */
  age: number;
  since: number;
};

const TITLE: Type = { face: "semibold", size: 17, track: -0.34 };
const BODY: Type = { face: "regular", size: 15, track: -0.2 };
const STRONG: Type = { face: "semibold", size: 15, track: -0.2 };
const NOTE: Type = { face: "regular", size: 13, track: -0.08 };

/** Space inside the card. */
const X = 16;
const TOP = 14;
const FOOT = 41;

/** Where a line of Inter sits in a row of this height. */
export const baseline = (size: number, row: number) => (row - 1.21 * size) / 2 + 0.96875 * size;

function put(s: Sheet, text: string, x: number, y: number, row: number, type: Type, color: string, align: "left" | "right" = "left") {
  if (!s.ink || !text) return;
  const at = align === "right" ? x - s.pen.measure(text, type) : x;
  s.pen.text(text, at, y + baseline(type.size, row), type, color);
}

/** Wrapped text. Returns how tall it came out. */
function para(s: Sheet, text: string, x: number, y: number, width: number, row: number, type: Type, color: string): number {
  const lines = wrap(s.pen, text, type, width);
  lines.forEach((l, i) => put(s, l, x, y + i * row, row, type, color));
  return lines.length * row;
}

/** Words that may have just changed: the old ones leave upwards as the new ones arrive. */
function swap(s: Sheet, was: string, is: string, draw: (text: string) => void) {
  if (!s.ink) return;
  const p = springAt(s.since);
  if (was === is || p > 0.998) {
    draw(is);
    return;
  }
  s.pen.at({ y: -9 * p, alpha: clamp(1 - p * 2.2) }, () => draw(was));
  s.pen.at({ y: 9 * (1 - p), alpha: clamp(p * 1.8 - 0.8) }, () => draw(is));
}

/* ----------------------------------------------------------------- status */

type Status = { mark: "done" | "waiting" | "off"; text: string };

function statusOf(card: Card, now: SimTime): Status | null {
  const text = summarize(card, now).status ?? "";
  switch (card.kind) {
    case "reservation":
      if (card.state === "held") return { mark: "waiting", text: card.heldUntil ? `Holding until ${fmtTime(card.heldUntil)}` : text };
      return { mark: card.state === "booked" ? "done" : "off", text };
    case "event":
      return card.state === "cancelled" ? { mark: "off", text } : { mark: "done", text: card.state === "added" ? "On your calendar" : text };
    case "fare":
      if (card.state === "watching") return { mark: "waiting", text };
      return { mark: "done", text: card.state === "booked" && card.seat ? `Booked, seat ${card.seat}` : text };
    case "split":
      return { mark: card.state === "paid" ? "done" : "waiting", text };
    case "outbound":
      if (card.state === "draft") return { mark: "waiting", text: "Not sent yet" };
      return { mark: card.state === "discarded" ? "off" : card.state === "scheduled" ? "waiting" : "done", text };
    case "tracking":
      return { mark: card.state === "delivered" ? "done" : "waiting", text };
    default:
      return null;
  }
}

const TICK = [
  [-3.7, 0.3],
  [-1.2, 2.8],
  [3.9, -2.7],
] as const;

/** The part of the tick drawn so far, for writing it on. */
function tick(p: number): string {
  const [a, b, c] = TICK;
  if (p >= 1) return line(TICK);
  const short = 0.33;
  return p < short
    ? line([a, [lerp(a[0], b[0], p / short), lerp(a[1], b[1], p / short)]])
    : line([a, b, [lerp(b[0], c[0], (p - short) / (1 - short)), lerp(b[1], c[1], (p - short) / (1 - short))]]);
}

function mark(s: Sheet, x: number, y: number, was: Status["mark"], is: Status["mark"]) {
  const { pen, colors } = s;
  const p = was === is ? 1 : springAt(s.since - 0.08, "bouncy");
  if (is !== "done") pen.stroke(dot(x, y, 7), colors.hollow, 1.8);
  if (is === "off") pen.stroke(line([[x - 3, y], [x + 3, y]]), colors.quiet, 1.8);
  if (is !== "done") return;
  if (p < 0.6) pen.stroke(dot(x, y, 7), colors.hollow, 1.8);
  pen.at({ x, y, scale: p }, () => {
    pen.fill(dot(0, 0, 8), colors.green);
    pen.stroke(tick(was === is ? 1 : ramp(s.since, 0.2, 0.5)), "#ffffff", 2);
  });
}

/** The bottom row: where the thing stands. Returns the card's full height. */
function foot(s: Sheet, y: number, card: Card, was: Card): number {
  const is = statusOf(card, s.now);
  if (!is) return y + 1;
  if (s.ink) {
    const before = statusOf(was, s.now) ?? is;
    s.pen.fill(box(X, y, s.w - 2 * X, 1 / 1.5), s.colors.rule);
    mark(s, X + 8, y + FOOT / 2 + 0.5, before.mark, is.mark);
    swap(s, before.text, is.text, (text) =>
      put(s, ellipsis(s.pen, text, STRONG, s.w - 2 * X - 26), X + 25, y + 0.5, FOOT, STRONG, is.mark === "done" ? s.colors.onGray : s.colors.quiet),
    );
  }
  return y + FOOT;
}

/* ------------------------------------------------------------ reservation */

/**
 * The table from above, laid for everyone, half of them down each side. The chairs
 * stand empty until it's booked. Then they fill one by one and the candle is lit.
 */
function table(s: Sheet, right: number, cy: number, card: ReservationCard, was: ReservationCard) {
  const { pen, colors } = s;
  const seats = clamp(card.party, 1, 12);
  const far = Math.ceil(seats / 2);
  const crowd = clamp((far - 2) / 4);
  const pitch = lerp(31, 14.5, crowd);
  const [w, h] = [far * pitch + lerp(6, 10, crowd), 40];
  const [x, y] = [right - w, cy - h / 2];
  const chair = { w: pitch - lerp(7, 3.5, crowd), h: 15 };
  const plate = lerp(6.6, 4.2, crowd);
  const places = Array.from({ length: seats }, (_, i) => {
    const above = i < far;
    const row = above ? far : seats - far;
    return { x: x + w / 2 + ((above ? i : i - far) - (row - 1) / 2) * pitch, side: above ? -1 : 1 };
  });
  places.forEach((at, i) => {
    const taken = card.state === "booked" ? (was.state === "booked" ? 1 : springAt(s.since - 0.1 - i * 0.07, "bouncy")) : 0;
    const shape = box(-chair.w / 2, -chair.h / 2, chair.w, chair.h, 6);
    pen.at({ x: at.x, y: cy + at.side * (h / 2 + 2.5) }, () => {
      if (taken < 0.8) pen.stroke(shape, colors.hollow, 1.8);
      pen.at({ scale: taken }, () => pen.fill(shape, colors.quiet));
    });
  });
  pen.fill(box(x - 2, y - 2, w + 4, h + 4, 13), colors.gray);
  pen.fill(box(x, y, w, h, 11), colors.raised);
  for (const at of places) {
    const middle = cy + at.side * (h / 2 - plate - 3.4);
    pen.fill(dot(at.x, middle, plate), colors.plate);
    for (const rim of [plate, plate * 0.58]) pen.stroke(dot(at.x, middle, rim), colors.hollow, 0.8);
  }
  const lit = card.state === "booked" ? (was.state === "booked" ? 1 : springAt(s.since - 0.2 - seats * 0.07, "bouncy")) : 0;
  pen.at({ x: x + w / 2, y: cy, scale: lit }, () => pen.fill(dot(0, 0, 2.7), colors.orange));
}

function reservation(s: Sheet, card: ReservationCard, was: ReservationCard): number {
  // Leaves room for the table, which grows with the party.
  const words = s.w - 2 * X - (card.party > 6 ? 108 : 88);
  const day = (c: ReservationCard) => `${capitalize(sayDay(c.start, s.now))} at ${fmtTime(c.start)}`;
  let y = TOP;
  const name = para(s, card.place, X, y, words, 22, TITLE, s.colors.onGray);
  y += name + 2;
  swap(s, day(was), day(card), (text) => put(s, text, X, y, 21, BODY, s.colors.onGray));
  y += 21;
  swap(s, `Table for ${was.party}`, `Table for ${card.party}`, (text) => put(s, text, X, y, 21, BODY, s.colors.onGray));
  y += 21 + 15;
  if (s.ink) table(s, s.w - X, y / 2 + 1, card, was);
  return foot(s, y, card, was);
}

/* ------------------------------------------------------------------- fare */

function fare(s: Sheet, card: FareCard, was: FareCard): number {
  const { pen, colors } = s;
  const p = springAt(s.since);
  const fell = card.price < card.history[0] || card.price < was.price;
  const before = was.price > card.price ? was.price : (card.history.at(-2) ?? card.price);
  let y = TOP;
  if (s.ink) {
    put(s, card.from, X, y, 22, TITLE, colors.onGray);
    const from = X + pen.measure(card.from, TITLE) + 8;
    pen.stroke(line([[from, y + 11.5], [from + 20, y + 11.5]]) + line([[from + 15, y + 6.8], [from + 20, y + 11.5], [from + 15, y + 16.2]]), colors.quiet, 1.7);
    put(s, card.to, from + 28, y, 22, TITLE, colors.onGray);
    const price = `$${Math.round(lerp(was.price, card.price, p))}`;
    put(s, price, s.w - X, y, 22, TITLE, colors.onGray, "right");
    if (card.state !== "watching" && fell && before > card.price) {
      const old = `$${before}`;
      const right = s.w - X - pen.measure(`$${card.price}`, TITLE) - 7;
      const width = pen.measure(old, BODY);
      pen.at({ alpha: was.state === "watching" ? clamp(p * 2 - 1) : 1 }, () => {
        put(s, old, right, y, 23, BODY, colors.quiet, "right");
        pen.stroke(line([[right - width - 1, y + 12], [right + 1, y + 12]]), colors.quiet, 1.4);
      });
    }
    put(s, `${fmtDateShort(card.depart)}, ${fmtTime(card.depart)}`, X, y + 23, 19, BODY, colors.quiet);
  }
  y += 23 + 19 + 12;

  const tall = 58;
  if (s.ink) {
    const grown = card.history.length - was.history.length;
    const steps = lerp(was.history.length, card.history.length, p) - 1;
    const values = grown > 0 ? was.history : card.history;
    const span = (list: number[]) => [Math.min(card.target, ...list), Math.max(card.target, ...list)] as const;
    const [low, high] = [lerp(span(was.history)[0], span(card.history)[0], p), lerp(span(was.history)[1], span(card.history)[1], p)];
    const wide = s.w - 2 * X - 10;
    const at = (i: number, v: number) => [X + (i / Math.max(1, steps)) * wide, y + 5 + ((high - v) / Math.max(1, high - low)) * (tall - 10)] as const;
    const points = values.map((v, i) => at(i, v));
    if (grown > 0) points.push(at(steps, lerp(was.price, card.price, p)));
    // The line draws itself in as the card arrives.
    const seen = ramp(s.age, 0.1, 0.8) * (points.length - 1);
    const whole = Math.floor(seen);
    const drawn = points.slice(0, whole + 1);
    if (whole < points.length - 1) {
      const [a, b] = [points[whole], points[whole + 1]];
      drawn.push([lerp(a[0], b[0], seen - whole), lerp(a[1], b[1], seen - whole)]);
    }
    const goal = at(0, card.target)[1];
    pen.stroke(line([[X, goal], [s.w - X, goal]]), colors.quiet, 1.4, [0.1, 4.6]);
    put(s, `$${card.target}`, X, goal - 18, 16, NOTE, colors.quiet);
    const [ex, ey] = drawn[drawn.length - 1];
    const color = card.price <= card.target ? colors.green : colors.onGray;
    pen.stroke(line(drawn), colors.onGray, 2.4);
    pen.fill(dot(ex, ey, 6.4), colors.gray);
    pen.fill(dot(ex, ey, 4.4), was.price > card.target ? mix(colors.onGray, color, p) : color);
  }
  y += tall + 11;
  return foot(s, y, card, was);
}

/* ------------------------------------------------------------------ split */

function split(s: Sheet, card: SplitCard, was: SplitCard): number {
  const { pen, colors } = s;
  const paid = card.state === "paid" ? (was.state === "paid" ? 1 : springAt(s.since)) : 0;
  let y = TOP;
  const total = money(card.totalCents);
  if (s.ink) {
    put(s, ellipsis(pen, card.place, TITLE, s.w - 2 * X - pen.measure(total, TITLE) - 12), X, y, 22, TITLE, colors.onGray);
    put(s, total, s.w - X, y, 22, TITLE, colors.onGray, "right");
  }
  y += 22 + 9;

  // Who had what, to scale. Yours is settled from the start. Everyone else's fills in once they pay.
  const gap = 3;
  const wide = s.w - 2 * X - gap * (card.shares.length - 1);
  const grow = ramp(s.age, 0.05, 0.6);
  let x = X;
  for (const share of card.shares) {
    const part = (share.cents / card.totalCents) * wide * grow;
    if (s.ink && part > 0) {
      const mine = share.who === "You";
      pen.fill(box(x, y, part, 12, 4), mine ? colors.onGray : colors.hollow);
      if (!mine && paid > 0) pen.fill(box(x, y, part * clamp(paid), 12, 4), colors.green);
    }
    x += part + gap;
  }
  y += 12 + 9;
  for (const share of card.shares) {
    put(s, share.who, X, y, 22, BODY, colors.onGray);
    put(s, money(share.cents), s.w - X, y, 22, BODY, colors.onGray, "right");
    y += 22;
  }
  y += 10;
  return foot(s, y, card, was);
}

/* --------------------------------------------------------------- outbound */

function outbound(s: Sheet, card: OutboundCard, was: OutboundCard): number {
  const { pen, colors } = s;
  let y = TOP - 2;
  put(s, ellipsis(pen, `To ${card.to}`, STRONG, s.w - 2 * X - 60), X, y, 20, STRONG, colors.onGray);
  put(s, card.via === "email" ? "Email" : "Text", s.w - X, y, 20, BODY, colors.quiet, "right");
  y += 20 + 8;
  // A conversation inside the conversation: what went out on the right, what came back on the left.
  const most = s.w - 2 * X - 24 - (card.via === "email" ? 0 : 26);
  const said = [...(card.subject ? wrap(pen, card.subject, STRONG, most).map((text) => ({ text, type: STRONG })) : []), ...wrap(pen, card.body, BODY, most).map((text) => ({ text, type: BODY }))];
  const wide = Math.max(...said.map((l) => pen.measure(l.text, l.type))) + 24;
  const tall = said.length * 20 + 14;
  if (s.ink) {
    const left = s.w - X - wide;
    pen.fill(box(left, y, wide, tall, 16), colors.raised);
    said.forEach((l, i) => put(s, l.text, left + 12, y + 7 + i * 20, 20, l.type, colors.onGray));
  }
  y += tall;
  if (card.reply) {
    const { from, text } = card.reply;
    // Only a group needs telling who wrote back.
    const name = from === card.to ? "" : from.split(" ")[0];
    const back = wrap(pen, text, BODY, most);
    const width = Math.max(...back.map((l) => pen.measure(l, BODY))) + 24;
    const height = back.length * 20 + 14;
    const landed = was.reply ? 1 : springAt(s.since, "bouncy");
    y += 7;
    if (name) {
      put(s, name, X + 12, y, 16, NOTE, colors.quiet);
      y += 17;
    }
    if (s.ink) {
      pen.at({ x: X, y: y + height, scale: landed, alpha: clamp(landed * 2) }, () => {
        pen.fill(box(0, -height, width, height, 16), colors.reply);
        back.forEach((l, i) => put(s, l, 12, -height + 7 + i * 20, 20, BODY, colors.onGray));
      });
    }
    y += height;
  }
  y += 12;
  return foot(s, y, card, was);
}

/* --------------------------------------------------------------- tracking */

/** A road that bends, from the depot to the door. `u` runs from 0 to 1. */
const road = (u: number, x: number, y: number, w: number): [number, number] => [x + u * w, y + Math.sin(u * Math.PI * 2) * 9 * (1 - u * 0.35)];

function tracking(s: Sheet, card: TrackingCard, was: TrackingCard): number {
  const { pen, colors } = s;
  const when = (c: TrackingCard) =>
    c.state === "delivered" && c.deliveredAt ? `Delivered at ${fmtTime(c.deliveredAt)}` : `Arriving ${fmtTime(c.window[0], "bare")} to ${fmtTime(c.window[1])}`;
  let y = TOP;
  put(s, ellipsis(pen, card.item, TITLE, s.w - 2 * X), X, y, 22, TITLE, colors.onGray);
  y += 24;
  swap(s, when(was), when(card), (text) => put(s, text, X, y, 20, BODY, colors.onGray));
  y += 20 + 10;
  if (s.ink) {
    const last = card.stops.length - 1;
    const reached = (c: TrackingCard) => (c.state === "delivered" ? last : Math.max(0, c.stops.filter((stop) => stop.done).length - 0.5));
    const moved = lerp(reached(was), reached(card), ramp(s.since, 0, 0.8));
    const u = clamp((moved * ramp(s.age, 0.1, 0.9)) / last);
    const [left, wide, middle] = [X + 6, s.w - 2 * X - 24, y + 22];
    const sample = (to: number) => {
      const steps = Math.max(1, Math.ceil(to * 48));
      return Array.from({ length: steps + 1 }, (_, i) => road((i / steps) * to, left, middle, wide));
    };
    pen.stroke(line(sample(1)), colors.hollow, 4);
    if (u > 0) pen.stroke(line(sample(u)), colors.onGray, 4);
    card.stops.slice(0, -1).forEach((_, i) => {
      const [x, h] = road(i / last, left, middle, wide);
      const passed = u >= i / last - 0.001;
      pen.fill(dot(x, h, 5), passed ? colors.onGray : colors.hollow);
      pen.fill(dot(x, h, 2), colors.gray);
    });
    // The door it's going to.
    const [hx, hy] = road(1, left, middle, wide);
    const home = u >= 0.995;
    const house = `M${hx - 11} ${hy - 1}L${hx} ${hy - 11.5}L${hx + 11} ${hy - 1}V${hy + 8.5}Q${hx + 11} ${hy + 10.5} ${hx + 9} ${hy + 10.5}H${hx - 9}Q${hx - 11} ${hy + 10.5} ${hx - 11} ${hy + 8.5}Z`;
    pen.stroke(house, colors.gray, 6);
    pen.fill(house, home ? colors.green : colors.hollow);
    pen.stroke(house, home ? colors.green : colors.hollow, 1.6);
    pen.fill(box(hx - 2.8, hy + 2.6, 5.6, 8, 1.2), colors.gray);
    if (!home) {
      const [tx, ty] = road(u, left, middle, wide);
      pen.fill(dot(tx, ty, 9), colors.gray);
      pen.fill(dot(tx, ty, 6.5), colors.orange);
    }
  }
  y += 44 + 6;
  return foot(s, y, card, was);
}

/* ------------------------------------------------- calendar and the day */

function event(s: Sheet, card: Extract<Card, { kind: "event" }>, was: Extract<Card, { kind: "event" }>): number {
  const { pen, colors } = s;
  const tile = 58;
  const left = X + tile + 13;
  const width = s.w - left - X;
  const off = card.state === "cancelled";
  let y = TOP + 1;
  const title = wrap(pen, card.title, TITLE, width).slice(0, 2);
  const lines = [fmtRange(card.start, card.end).replace(" – ", " to "), ...(card.place ? [card.place] : [])];
  const tall = Math.max(tile, title.length * 22 + lines.length * 20);
  if (s.ink) {
    const day = (c: typeof card) => String(new Date(c.start).getUTCDate());
    const middle = y + (tall - tile) / 2;
    pen.fill(box(X, middle, tile, tile, 14), colors.raised);
    const name = DAYS[weekday(card.start)].slice(0, 3);
    put(s, name, X + (tile - pen.measure(name, NOTE)) / 2, middle + 7, 16, NOTE, colors.red);
    const big: Type = { face: "semibold", size: 28, track: -0.8 };
    pen.at({ clip: box(X, middle, tile, tile, 14) }, () =>
      swap(s, day(was), day(card), (text) => put(s, text, X + (tile - pen.measure(text, big)) / 2, middle + 21, 32, big, off ? colors.quiet : colors.onGray)),
    );
    let at = y + (tall - title.length * 22 - lines.length * 20) / 2;
    for (const l of title) {
      put(s, l, left, at, 22, TITLE, off ? colors.quiet : colors.onGray);
      if (off) pen.stroke(line([[left, at + 11.5], [left + pen.measure(l, TITLE), at + 11.5]]), colors.quiet, 1.5);
      at += 22;
    }
    swap(s, fmtRange(was.start, was.end).replace(" – ", " to "), lines[0], (text) => put(s, text, left, at, 20, BODY, colors.quiet));
    if (card.place) put(s, ellipsis(pen, card.place, BODY, width), left, at + 20, 20, BODY, colors.quiet);
  }
  y += tall + 14;
  return foot(s, y, card, was);
}

function sky(s: Sheet, x: number, y: number, icon: BriefingCard["weather"]["icon"]) {
  const { pen, colors } = s;
  const cloud = (cx: number, cy: number) =>
    `M${cx - 9} ${cy + 7}a6.5 6.5 0 0 1 -.6 -12.9a8.5 8.5 0 0 1 16.2 -1.8a7.4 7.4 0 0 1 1.9 14.7Z`;
  if (icon === "sun" || icon === "fog") {
    const [cx, cy] = icon === "sun" ? [x, y] : [x + 2, y - 5];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI;
      if (icon === "fog" && Math.sin(a) > 0.1) continue;
      pen.stroke(line([[cx + Math.cos(a) * 12, cy + Math.sin(a) * 12], [cx + Math.cos(a) * 15.5, cy + Math.sin(a) * 15.5]]), colors.orange, 2.4);
    }
    pen.fill(dot(cx, cy, 8), colors.orange);
  }
  if (icon === "fog") {
    pen.fill(box(x - 17, y - 4.5, 36, 22, 0), colors.gray);
    pen.stroke(line([[x - 13, y - 1], [x + 14, y - 1]]), colors.hollow, 3);
    pen.stroke(line([[x - 9, y + 6], [x + 16, y + 6]]), colors.hollow, 3);
    pen.stroke(line([[x - 13, y + 13], [x + 8, y + 13]]), colors.hollow, 3);
  }
  if (icon === "cloud" || icon === "rain") pen.fill(cloud(x, y - (icon === "rain" ? 4 : 0)), colors.hollow);
  if (icon === "rain") for (const dx of [-6, 1, 8]) pen.stroke(line([[x + dx, y + 8], [x + dx - 2.5, y + 14]]), colors.quiet, 2.2);
}

/** Times down the left, what's on down the right. */
function rows(s: Sheet, y: number, items: AgendaItem[]): number {
  const { pen, colors } = s;
  const times = items.map((i) => fmtTime(i.at, "short"));
  const left = X + Math.max(0, ...times.map((t) => pen.measure(t, BODY))) + 13;
  items.forEach((item, i) => {
    put(s, times[i], X, y, 22, BODY, colors.quiet);
    put(s, ellipsis(pen, item.title, item.key ? STRONG : BODY, s.w - left - X), left, y, 22, item.key ? STRONG : BODY, colors.onGray);
    y += 22;
  });
  return y;
}

function briefing(s: Sheet, card: BriefingCard): number {
  const { pen, colors } = s;
  const { weather } = card;
  let y = TOP;
  if (s.ink) {
    const big: Type = { face: "regular", size: 38, track: -1.4 };
    const now = `${weather.now}°`;
    put(s, now, X - 1, y - 2, 40, big, colors.onGray);
    const left = X + pen.measure(now, big) + 8;
    put(s, ellipsis(pen, weather.text, STRONG, s.w - left - X - 44), left, y, 19, STRONG, colors.onGray);
    put(s, `${weather.low}° to ${weather.high}°`, left, y + 19, 18, BODY, colors.quiet);
    sky(s, s.w - X - 17, y + 18, weather.icon);
  }
  y += 38 + 11;
  if (s.ink) pen.fill(box(X, y, s.w - 2 * X, 1 / 1.5), colors.rule);
  y = rows(s, y + 9, card.items.slice(0, 4)) + 7;
  for (const todo of card.todo.slice(0, 2)) {
    if (s.ink) pen.stroke(dot(X + 7, y + 11, 6), colors.hollow, 1.7);
    put(s, ellipsis(pen, todo, BODY, s.w - 2 * X - 24), X + 23, y, 22, BODY, colors.onGray);
    y += 22;
  }
  return y + 11;
}

/* --------------------------------------------------------- everything else */

/** Longest any one card gets, so that a list can't push the conversation off the poster. */
const MOST = 5;

function plain(s: Sheet, card: Card, was: Card): number {
  const { colors } = s;
  const { title, lines } = summarize(card, s.now);
  let y = TOP;
  y += para(s, title, X, y, s.w - 2 * X, 22, TITLE, colors.onGray) + 2;
  const wrapped = lines.flatMap((l) => wrap(s.pen, l, BODY, s.w - 2 * X));
  const shown = wrapped.length > MOST ? wrapped.slice(0, MOST - 1) : wrapped;
  for (const l of shown) {
    put(s, l, X, y, 20, BODY, colors.onGray);
    y += 20;
  }
  if (shown.length < wrapped.length) {
    put(s, "And more", X, y, 20, BODY, colors.quiet);
    y += 20;
  }
  y += 13;
  return foot(s, y, card, was);
}

function prep(s: Sheet, card: Extract<Card, { kind: "prep" }>): number {
  const { colors } = s;
  let y = TOP;
  y += para(s, card.title, X, y, s.w - 2 * X, 22, TITLE, colors.onGray);
  y += para(s, `${fmtRange(card.start, card.end).replace(" – ", " to ")}, with ${joinNames(card.people.map((p) => p.name.split(" ")[0]))}`, X, y, s.w - 2 * X, 20, BODY, colors.quiet) + 10;
  if (s.ink) s.pen.fill(box(X, y, s.w - 2 * X, 1 / 1.5), colors.rule);
  y += 10;
  // The first thing to know is enough for a poster. The rest is in the thread.
  const [first] = card.sections;
  if (!first) return y;
  y += para(s, first.label, X, y, s.w - 2 * X, 20, STRONG, colors.onGray);
  y += para(s, first.text, X, y, s.w - 2 * X, 20, BODY, colors.onGray);
  return y + 13;
}

function agenda(s: Sheet, card: Extract<Card, { kind: "agenda" }>): number {
  put(s, fmtDay(card.day, s.now), X, TOP, 22, TITLE, s.colors.onGray);
  if (card.items.length) return rows(s, TOP + 26, card.items.slice(0, 5)) + 11;
  put(s, "Nothing on", X, TOP + 24, 20, BODY, s.colors.quiet);
  return TOP + 24 + 20 + 13;
}

function reminder(s: Sheet, card: Extract<Card, { kind: "reminder" }>, was: Extract<Card, { kind: "reminder" }>): number {
  const { pen, colors } = s;
  const left = X + 36;
  const [when] = summarize(card, s.now).lines;
  let y = TOP;
  y += para(s, card.title, left, y, s.w - left - X, 22, TITLE, card.state === "cancelled" ? colors.quiet : colors.onGray);
  if (when) y += para(s, when, left, y, s.w - left - X, 20, BODY, colors.quiet);
  y += 13;
  if (s.ink) {
    const done = card.state === "done" ? (was.state === "done" ? 1 : springAt(s.since, "bouncy")) : 0;
    const middle = y / 2 + 0.5;
    if (done < 0.9) pen.stroke(dot(X + 11, middle, 10.5), colors.hollow, 2);
    pen.at({ x: X + 11, y: middle, scale: done * 1.45 }, () => {
      pen.fill(dot(0, 0, 8), colors.green);
      pen.stroke(tick(was.state === "done" ? 1 : ramp(s.since, 0.12, 0.42)), "#ffffff", 2);
    });
  }
  return y;
}

/** Draws a card that may have just turned into this from `was`. Returns its height. */
export function drawCard(s: Sheet, card: Card, was: Card = card): number {
  switch (card.kind) {
    case "reservation":
      return reservation(s, card, was.kind === "reservation" ? was : card);
    case "fare":
      return fare(s, card, was.kind === "fare" ? was : card);
    case "split":
      return split(s, card, was.kind === "split" ? was : card);
    case "outbound":
      return outbound(s, card, was.kind === "outbound" ? was : card);
    case "tracking":
      return tracking(s, card, was.kind === "tracking" ? was : card);
    case "event":
      return event(s, card, was.kind === "event" ? was : card);
    case "reminder":
      return reminder(s, card, was.kind === "reminder" ? was : card);
    case "briefing":
      return briefing(s, card);
    case "agenda":
      return agenda(s, card);
    case "prep":
      return prep(s, card);
    case "facts":
    case "link":
      return plain(s, card, was);
  }
}

export const cardHeight = (pen: Pen, colors: Palette, card: Card, w: number, now: SimTime) =>
  drawCard({ pen, colors, w, now, ink: false, age: Infinity, since: Infinity }, card);
