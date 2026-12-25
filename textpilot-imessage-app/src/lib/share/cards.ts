import { bubblePath } from "@/lib/bubble";
import { fmtDateShort, fmtDay, fmtRange, fmtTime, sameDay, sayRepeat, sendsLine } from "@/lib/sim/clock";
import { summarize } from "@/lib/sim/summary";
import { capitalize, joinNames, money } from "@/lib/sim/text";
import type { AgendaCard, AgendaItem, BriefingCard, Card, EventCard, FactsCard, LinkCard, OutboundCard, PrepCard, ReminderCard, ReservationCard, SimTime, SplitCard, TrackingCard } from "@/lib/sim/types";
import { linkArt } from "./art";
import { clamp, lerp, ramp, springAt } from "./ease";
import { fare } from "./fare";
import { dial, leaf, slip } from "./objects";
import { mix, type Palette } from "./palette";
import { atMost, box, dot, down, fade, line, tidy, type Pen, type Type } from "./pen";
import { route } from "./route";
import { BODY, done, either, face, FIRM, fit, hairline, mark, NOTE, para, put, standing, STRONG, swap, TITLE, turned, X, type Sheet, type Standing } from "./sheet";
import { sky } from "./sky";
import { slim } from "./slim";
import { table } from "./table";

/*
 * The thread's cards, drawn for the poster at the thread's own sizes. A poster
 * gets a second and a half, so each one keeps its picture and what came of it and
 * leaves the small print behind. Every card is one function that walks down it
 * and returns its height, drawing as it goes or only measuring, so the two can't
 * disagree.
 */

/* ------------------------------------------------------------ reservation */

const HELD: Record<ReservationCard["state"], Standing> = {
  held: { mark: "left", text: "Holding" },
  booked: { mark: "tick", text: "Booked" },
  released: { mark: "off", text: "Let go" },
};

function reservation(s: Sheet, card: ReservationCard, was: ReservationCard): number {
  const { colors, w } = s;
  const off = card.state === "released";
  let y = table(s, card, was) + 11;
  const beside = standing(s, HELD[was.state], HELD[card.state], w - X, y, 22);
  y += para(s, card.place, X, y, w - 2 * X - beside - 12, 22, TITLE, off ? colors.quiet : colors.onGray, 2);
  const say = (c: ReservationCard) => `${fmtDay(c.start, s.now)} at ${fmtTime(c.start)}, table for ${c.party}`;
  swap(s, say(was), say(card), (text) => fit(s, text, X, y, 20, BODY, off ? colors.quiet : colors.onGray, w - 2 * X));
  return y + 20 + 13;
}

/* ------------------------------------------------------------------ split */

const ASKED: Record<SplitCard["state"], Standing> = {
  draft: { mark: "pencil", text: "Draft" },
  requested: { mark: "clock", text: "Requested" },
  paid: { mark: "tick", text: "Paid" },
};

const CENTS: Type = { face: "semibold", size: 20, track: -0.44 };

/** The receipt, torn into one slip each. Theirs comes back marked once they've paid. */
function split(s: Sheet, card: SplitCard, was: SplitCard): number {
  const { pen, colors, w, since } = s;
  const total = money(card.totalCents);
  put(s, total, w - X, 12, 22, TITLE, colors.onGray, "right");
  fit(s, card.place, X, 12, 22, TITLE, colors.onGray, w - 2 * X - pen.measure(total, TITLE) - 12);
  standing(s, ASKED[was.state], ASKED[card.state], X, 35, 18, "left");
  const y = 61;

  const paid = turned(s, was.state === "paid", card.state === "paid", ramp(since, 0.1, 0.4));
  if (card.shares.length !== 2) return y + rows(s, card, paid, y) + 12;

  const half = (w - 24) / 2;
  // What each of them had, when there's room to say.
  const items = card.shares.map((share) =>
    s.view > 100 ? atMost(pen, share.items.split(", ").flatMap((item) => tidy(pen, capitalize(item), NOTE, half - 21)), 5, NOTE, half - 21) : [],
  );
  const longest = Math.max(...items.map((list) => list.length));
  const tall = 10 + 22 + (longest ? 6 + longest * 18 : 0) + 6 + 24 + 15;
  if (!s.ink) return y + tall + 12;

  const torn = turned(s, was.state !== "draft", card.state !== "draft", springAt(since, "bouncy"));
  const tilt = (c: SplitCard) => (c.state === "requested" ? 2.2 : 0);
  card.shares.forEach((share, i) => {
    const mine = share.who === "You";
    const x = 12 + i * half + (i ? 4 : -4) * torn;
    const turn = i ? lerp(tilt(was), tilt(card), springAt(since, "bouncy")) : 0;
    pen.at({ x: x + half / 2, y: y + tall / 2, turn }, () =>
      pen.at({ x: -half / 2, y: -tall / 2 }, () => {
        pen.fill(slip(half, tall, i ? "right" : "left"), colors.paper);
        face(s, share.who, 11, 10, 22);
        fit(s, share.who, 39, 10, 22, STRONG, colors.onGray, half - 50);
        items[i].forEach((item, n) => put(s, item, 11, 38 + n * 18, 18, NOTE, colors.quiet));
        const settled = mine ? 0 : paid;
        put(s, money(share.cents), 11, tall - 39, 24, CENTS, mix(colors.onGray, colors.good, settled));
        if (settled > 0) done(s, half - 21, tall - 27, 20, was.state === "paid" ? Infinity : since - 0.24);
      }),
    );
  });
  // Where it will tear.
  if (torn < 0.9) pen.stroke(line([[w / 2, y + 2], [w / 2, y + tall - 6]]), fade(colors.rule, 1 - torn), 1.6, [2.6, 5]);
  return y + tall + 12;
}

/** Three or more: one slip with a line for each. */
function rows(s: Sheet, card: SplitCard, paid: number, top: number): number {
  const { pen, colors, w } = s;
  const tall = card.shares.length * 40 + 6;
  if (!s.ink) return tall;
  pen.at({ x: 12, y: top }, () => pen.fill(slip(w - 24, tall, "both"), colors.paper));
  card.shares.forEach((share, i) => {
    const y = top + i * 40;
    if (i) pen.fill(box(24, y, w - 48, 0.75), colors.rule);
    face(s, share.who, 24, y + 9, 22);
    const cents = money(share.cents);
    put(s, cents, w - 24, y + 9, 22, TITLE, share.who === "You" ? colors.onGray : mix(colors.onGray, colors.good, paid), "right");
    fit(s, share.who, 54, y + 9, 22, STRONG, colors.onGray, w - 24 - pen.measure(cents, TITLE) - 12 - 54);
  });
  return tall;
}

/* --------------------------------------------------------------- outbound */

function outgoing(card: OutboundCard): Standing {
  switch (card.state) {
    case "draft":
      return { mark: "pencil", text: "Not sent yet" };
    case "scheduled":
      return { mark: "clock", text: sendsLine(card.sendAt, card.sendDay) };
    case "sent":
      return { mark: "tick", text: "Sent" };
    case "replied":
      return { mark: "tick", text: "Answered" };
    case "discarded":
      return { mark: "off", text: "Not sent" };
  }
}

/** Longest a message inside a card gets before it trails off, in lines. */
const SAID = 7;

/** A message to someone else, in a small thread of its own. Only a tint until it's sent. */
function outbound(s: Sheet, card: OutboundCard, was: OutboundCard): number {
  const { pen, colors, w, since } = s;
  const names = card.to.split(/, | and /);
  const beside = standing(s, outgoing(was), outgoing(card), w - X, 11, 24);
  names.slice(0, 3).forEach((name, i) => {
    if (s.ink && i) pen.fill(dot(24 + i * 20, 23, 14), colors.gray);
    face(s, name, 12 + i * 20, 11, 24);
  });
  const left = 44 + (Math.min(3, names.length) - 1) * 20;
  put(s, "To", left, 11, 24, BODY, colors.quiet);
  const to = left + pen.measure("To ", BODY);
  fit(s, card.to, to, 11, 24, STRONG, colors.onGray, w - X - beside - 10 - to);

  const top = 45;
  const email = card.via === "email";
  const inner = w - 16 - 20;
  const most = email ? inner - 24 : inner * 0.88 - 24;
  const said = (text: string, width: number) => atMost(pen, tidy(pen, text, BODY, width), SAID, BODY, width);
  const subject = card.subject ? atMost(pen, tidy(pen, card.subject, STRONG, most), 2, STRONG, most) : [];
  const body = said(card.body, most);
  const wide = email ? inner : Math.max(...subject.map((l) => pen.measure(l, STRONG)), ...body.map((l) => pen.measure(l, BODY))) + 24;
  const tall = (subject.length ? subject.length * 20 + 4 : 0) + body.length * 20 + 14;
  const back = card.reply ? said(card.reply.text, inner * 0.88 - 24) : [];
  // Only a group needs telling who wrote back.
  const by = card.reply && names.length > 1 ? 15 : 0;
  const more = back.length ? 13 + by + back.length * 20 + 14 : 0;
  const panel = 10 + tall + more + 13;
  const h = top + panel + 8;
  if (!s.ink) return h;

  pen.fill(box(8, top, w - 16, panel, 14), colors.ground);
  const out = (c: OutboundCard) => c.state === "sent" || c.state === "replied";
  const sent = turned(s, out(was), out(card), ramp(since, 0, 0.3));
  const landed = turned(s, out(was), out(card), springAt(since, "bouncy"));
  const ink = mix(colors.onTint, colors.onBlue, sent);
  const x = w - 18 - wide;
  pen.at({ x: x + wide, y: top + 10 + tall, scale: out(card) ? 0.965 + 0.035 * landed : 1, alpha: card.state === "discarded" ? 0.5 : 1 }, () =>
    pen.at({ x: -wide, y: -tall }, () => {
      pen.fill(box(0, 0, wide, tall, email ? 12 : 17), colors.tint);
      const shape = email ? box(0, 0, wide, tall, 12) : bubblePath(0, 0, wide, tall, { radius: 17 });
      pen.at({ alpha: sent }, () => pen.fill(shape, down(mix(colors.blueTop, colors.blueBottom, 0.7), colors.blueBottom, 0, tall)));
      subject.forEach((l, i) => put(s, l, 12, 7 + i * 20, 20, STRONG, ink));
      const from = 7 + (subject.length ? subject.length * 20 + 4 : 0);
      body.forEach((l, i) => put(s, l, 12, from + i * 20, 20, BODY, ink));
    }),
  );
  if (card.reply) {
    const width = Math.max(...back.map((l) => pen.measure(l, BODY))) + 24;
    const height = back.length * 20 + 14;
    const bottom = top + 10 + tall + more;
    const p = was.reply ? 1 : springAt(since - 0.1, "bouncy");
    if (by) pen.at({ alpha: clamp(p) }, () => put(s, card.reply!.from, 30, bottom - height - 15, 13, { face: "regular", size: 11 }, colors.quiet));
    pen.at({ x: 18, y: bottom, scale: 0.6 + 0.4 * p, alpha: clamp(p * 1.6) }, () =>
      pen.at({ y: -height }, () => {
        pen.fill(bubblePath(0, 0, width, height, { side: "left", radius: 17 }), colors.gray);
        back.forEach((l, i) => put(s, l, 12, 7 + i * 20, 20, BODY, colors.onGray));
      }),
    );
  }
  return h;
}

/* --------------------------------------------------------------- tracking */

function tracking(s: Sheet, card: TrackingCard, was: TrackingCard): number {
  const { colors, w } = s;
  const y = route(s, card, was) + 11;
  const say = (c: TrackingCard) => (c.state === "delivered" ? `Delivered${c.deliveredAt ? ` at ${fmtTime(c.deliveredAt)}` : ""}` : `Arriving ${fmtRange(c.window[0], c.window[1])}`);
  swap(s, say(was), say(card), (text) => fit(s, text, X, y, 22, TITLE, colors.onGray, w - 2 * X));
  fit(s, card.item, X, y + 23, 20, BODY, colors.onGray, w - 2 * X);
  return y + 43 + 13;
}

/* --------------------------------------------------- calendar, reminders */

const KEPT: Record<EventCard["state"], Standing> = {
  added: { mark: "tick", text: "On your calendar" },
  moved: { mark: "tick", text: "Moved" },
  cancelled: { mark: "off", text: "Off your calendar" },
};

function event(s: Sheet, card: EventCard, was: EventCard): number {
  const { pen, colors, w, since } = s;
  const left = 14 + 54 + 13;
  const wide = w - left - X;
  const off = card.state === "cancelled";
  const ink = off ? colors.quiet : colors.onGray;
  const title = atMost(pen, tidy(pen, card.title, TITLE, wide), 2, TITLE, wide);
  const say = (c: EventCard) => {
    const day = fmtDay(c.start, s.now);
    return either(pen, [`${day}, ${fmtRange(c.start, c.end)}`, `${day} at ${fmtTime(c.start)}`, `${day}, ${fmtTime(c.start, "short")}`], BODY, wide);
  };
  const extra = [card.repeat ? sayRepeat(card.repeat, card.start) : "", card.place ?? ""].filter(Boolean).join(", ");
  const words = title.length * 22 + 20 + (extra ? 18 : 0) + 19;
  const tall = Math.max(58, words);
  if (!s.ink) return 14 + tall + 13;

  pen.at({ x: 14, y: 14 + (tall - 58) / 2, alpha: off ? 1 - 0.55 * turned(s, was.state === "cancelled", true, ramp(since, 0, 0.3)) : 1 }, () => {
    const p = was.start === card.start ? 1 : springAt(since, "bouncy");
    // Where it was, going out from under where it is.
    const before = card.was !== undefined && !sameDay(card.was, card.start) ? card.was : undefined;
    if (before !== undefined) {
      pen.at({ x: 27, y: 29, turn: -13 * p }, () => pen.at({ x: -27 - 6 * p, y: -29 + p }, () => leaf(s, before, mix(colors.gray, colors.paper, 0.62))));
    }
    pen.at({ x: 27, y: 29 - 14 * (1 - p), turn: 5 * (1 - p), alpha: clamp(p * 1.4) }, () => pen.at({ x: -27, y: -29 }, () => leaf(s, card.start, colors.paper)));
  });

  let y = 14 + (tall - words) / 2;
  for (const l of title) {
    put(s, l, left, y, 22, TITLE, ink);
    const struck = off ? turned(s, was.state === "cancelled", true, ramp(since, 0.05, 0.35)) : 0;
    if (struck > 0) pen.stroke(line([[left, y + 11.6], [left + pen.measure(l, TITLE) * struck, y + 11.6]]), ink, 1.3);
    y += 22;
  }
  swap(s, say(was), say(card), (text) => fit(s, text, left, y, 20, BODY, ink, wide));
  y += 20;
  if (extra) {
    fit(s, extra, left, y, 18, NOTE, colors.quiet, wide);
    y += 18;
  }
  standing(s, KEPT[was.state], KEPT[card.state], left, y + 1, 18, "left");
  return 14 + tall + 13;
}

function reminder(s: Sheet, card: ReminderCard, was: ReminderCard): number {
  const { pen, colors, w, since } = s;
  const left = 14 + 56 + 13;
  const wide = w - left - X;
  const off = card.state === "cancelled";
  const say = (c: ReminderCard) => (c.state === "set" ? (summarize(c, s.now).lines[0] ?? "") : c.state === "done" ? "Done" : "Cancelled");
  const title = atMost(pen, tidy(pen, card.title, TITLE, wide), 5, TITLE, wide);
  const when = say(card) ? tidy(pen, say(card), BODY, wide) : [];
  const words = title.length * 22 + when.length * 20;
  const tall = Math.max(56, words);
  if (!s.ink) return 14 + tall + 13;

  const over = card.state === "done" ? (was.state === "done" ? Infinity : since) : -1;
  pen.at({ x: 14, y: 14 + (tall - 56) / 2, alpha: off ? 0.45 : 1 }, () => dial(s, card.at, over));
  let y = 14 + (tall - words) / 2;
  for (const l of title) {
    put(s, l, left, y, 22, TITLE, off ? colors.quiet : colors.onGray);
    if (off) pen.stroke(line([[left, y + 11.6], [left + pen.measure(l, TITLE), y + 11.6]]), colors.quiet, 1.3);
    y += 22;
  }
  swap(s, say(was), say(card), (text) =>
    tidy(pen, text, BODY, wide).forEach((l, i) => put(s, l, left, y + i * 20, 20, card.state === "done" && text === "Done" ? STRONG : BODY, text === "Done" ? colors.good : off ? colors.quiet : colors.onGray)),
  );
  return 14 + tall + 13;
}

/* ---------------------------------------------------------------- the day */

/** The ones worth showing when there isn't room for them all: whatever matters most, then whatever comes first. */
const pickItems = (items: AgendaItem[], most: number) =>
  [...items]
    .sort((a, b) => Number(b.key ?? false) - Number(a.key ?? false) || a.at - b.at)
    .slice(0, most)
    .sort((a, b) => a.at - b.at);

const NOW: Type = { face: "regular", size: 42, track: -1.7 };

function briefing(s: Sheet, card: BriefingCard): number {
  const { pen, colors, w } = s;
  const { weather } = card;
  const h = sky(s, weather.icon);
  // The lower it can sit in the sky, the better it reads.
  const roomy = h >= 110;
  let y = h - (roomy ? 96 : 77);
  put(s, `${weather.now}°`, X - 2, y, 46, NOW, "#ffffff");
  put(s, weather.text, X, y + 46, 20, STRONG, "#ffffff");
  if (roomy) put(s, `High ${weather.high}°, low ${weather.low}°`, X, y + 66, 18, NOTE, "#ffffff");

  y = h + 9;
  const items = pickItems(card.items, roomy ? 3 : 2);
  const at = (item: AgendaItem) => fmtTime(item.at, roomy ? "full" : "short");
  const left = X + Math.max(0, ...items.map((i) => pen.measure(at(i), i.key ? FIRM : NOTE))) + 22;
  const wide = w - left - X;
  for (const item of items) {
    if (!item.key) {
      put(s, at(item), X, y + 4, 20, NOTE, colors.quiet);
      fit(s, item.title, left, y + 4, 20, STRONG, colors.onGray, wide);
      y += 28;
      continue;
    }
    // The one that matters lies on paper of its own.
    const tall = item.note ? 52 : 34;
    if (s.ink) {
      pen.fill(box(8, y, w - 16, tall, 12), colors.paper);
      pen.fill(box(15, y + 8, 3, tall - 16, 1.5), colors.blue);
    }
    put(s, at(item), 24, y + 7, 20, FIRM, colors.onGray);
    fit(s, item.title, left, y + 7, 20, STRONG, colors.onGray, wide);
    if (item.note) fit(s, item.note, left, y + 27, 18, NOTE, colors.quiet, wide);
    y += tall + 4;
  }
  const [todo] = card.todo;
  if (todo && roomy) {
    if (items.length) hairline(s, y + 4);
    y += items.length ? 9 : 0;
    if (s.ink) pen.stroke(dot(X + 7, y + 13, 7), colors.hollow, 1.5);
    fit(s, todo, X + 24, y + 3, 20, BODY, colors.onGray, w - 2 * X - 24);
    y += 27;
  }
  return y + 7;
}

/** A day's plans, each a strip of paper with its colour down the side. */
function agenda(s: Sheet, card: AgendaCard): number {
  const { pen, colors, w } = s;
  const day = fmtDay(card.day, s.now);
  const date = fmtDateShort(card.day);
  put(s, day, X, 12, 22, TITLE, colors.onGray);
  if (day !== date) put(s, date, w - X, 12, 22, NOTE, colors.quiet, "right");
  let y = 42;
  if (!card.items.length) {
    put(s, "Nothing on.", X, y - 6, 20, BODY, colors.quiet);
    return y + 14 + 13;
  }
  const items = pickItems(card.items, s.view > 100 ? 4 : 3);
  const times = Math.max(...items.map((i) => pen.measure(fmtTime(i.at), NOTE))) + 10;
  for (const i of items) {
    put(s, fmtTime(i.at), X, y, 34, NOTE, colors.quiet);
    if (s.ink) {
      pen.fill(box(X + times, y, w - 2 * X - times + 6, 34, 8), colors.paper);
      pen.fill(box(X + times + 5, y + 6, 3, 22, 1.5), i.key ? colors.blue : colors.hollow);
    }
    fit(s, i.title, X + times + 15, y, 34, STRONG, colors.onGray, w - 2 * X - times - 18);
    y += 38;
  }
  const rest = card.items.length - items.length;
  if (rest) {
    put(s, `And ${rest} more`, X + times + 15, y, 20, NOTE, colors.quiet);
    y += 20;
  }
  return y + 9;
}

/** One page for the minute before a call: who it's with, and what to say. */
function prep(s: Sheet, card: PrepCard): number {
  const { pen, colors, w } = s;
  if (s.ink) pen.at({ x: X, y: 14, scale: 14 / 16 }, () => mark(s, "clock", 0, 0));
  put(s, `${fmtDay(card.start, s.now)}, ${fmtRange(card.start, card.end)}`, X + 19, 12, 18, FIRM, colors.quiet);
  let y = 32;
  y += para(s, card.title, X, y, w - 2 * X, 28, { face: "semibold", size: 22, track: -0.53 }, colors.onGray) + 9;
  if (s.view > 100) {
    for (const person of card.people.slice(0, 2)) {
      face(s, person.name, X, y, 34);
      fit(s, person.name, X + 44, y - 1, 20, STRONG, colors.onGray, w - 2 * X - 44);
      fit(s, person.role, X + 44, y + 18, 17, NOTE, colors.quiet, w - 2 * X - 44);
      y += 42;
    }
  } else {
    card.people.slice(0, 3).forEach((person, i) => face(s, person.name, X + i * 22, y, 26));
    const from = X + (Math.min(3, card.people.length) - 1) * 22 + 35;
    fit(s, joinNames(card.people.map((p) => p.name.split(" ")[0])), from, y, 26, STRONG, colors.onGray, w - X - from);
    y += 34;
  }
  const move = card.sections.at(-1);
  if (!move) return y + 5;
  y += 4;
  const lines = atMost(pen, tidy(pen, move.text, TITLE, w - 40), 5, TITLE, w - 40);
  const tall = 10 + 18 + 1 + lines.length * 22 + 12;
  if (s.ink) pen.fill(box(8, y, w - 16, tall, 12), colors.paper);
  put(s, move.label, 20, y + 10, 18, FIRM, colors.quiet);
  lines.forEach((l, i) => put(s, l, 20, y + 29 + i * 22, 22, TITLE, colors.onGray));
  return y + tall + 8;
}

/* --------------------------------------------------------- answers, links */

/** Longest a list gets, so that it can't push the conversation off the poster. */
const MOST = 5;

function facts(s: Sheet, card: FactsCard): number {
  const { colors, w } = s;
  let y = 12;
  y += para(s, card.title, X, y, w - 2 * X, 22, TITLE, colors.onGray) + 5;
  const shown = card.items.length > MOST ? card.items.slice(0, MOST - 1) : card.items;
  const rest = card.items.length - shown.length;
  [...shown, ...(rest ? [`And ${rest} more`] : [])].forEach((item, i) => {
    if (i) hairline(s, y);
    y += i ? 8 : 3;
    y += para(s, item, X, y, w - 2 * X, 20, BODY, rest && i === shown.length ? colors.quiet : colors.onGray) + 8;
  });
  return y + 3;
}

function link(s: Sheet, card: LinkCard): number {
  const { colors, w } = s;
  let y = linkArt(s, card.art) + 11;
  y += para(s, card.title, X, y, w - 2 * X, 20, STRONG, colors.onGray) + 1;
  y += para(s, card.description, X, y, w - 2 * X, 18, NOTE, colors.quiet);
  return y + 13;
}

/* ------------------------------------------------------------------ whole */

/** Draws a card that may have just turned into this from `was`. Returns its height. */
export function drawCard(s: Sheet, card: Card, was: Card = card): number {
  if (!s.view) return slim(s, card, was);
  switch (card.kind) {
    case "reservation":
      return reservation(s, card, was.kind === card.kind ? was : card);
    case "fare":
      return fare(s, card, was.kind === card.kind ? was : card);
    case "split":
      return split(s, card, was.kind === card.kind ? was : card);
    case "outbound":
      return outbound(s, card, was.kind === card.kind ? was : card);
    case "tracking":
      return tracking(s, card, was.kind === card.kind ? was : card);
    case "event":
      return event(s, card, was.kind === card.kind ? was : card);
    case "reminder":
      return reminder(s, card, was.kind === card.kind ? was : card);
    case "briefing":
      return briefing(s, card);
    case "agenda":
      return agenda(s, card);
    case "prep":
      return prep(s, card);
    case "facts":
      return facts(s, card);
    case "link":
      return link(s, card);
  }
}

export const cardHeight = (pen: Pen, colors: Palette, card: Card, size: { w: number; view: number }, now: SimTime) =>
  drawCard({ pen, colors, ...size, now, shell: "", ink: false, since: Infinity }, card);
