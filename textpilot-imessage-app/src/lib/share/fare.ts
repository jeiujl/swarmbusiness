import { fmtDateShort, fmtTime } from "@/lib/sim/clock";
import type { FareCard } from "@/lib/sim/types";
import { clamp, lerp, ramp, springAt } from "./ease";
import { mix } from "./palette";
import { navy, PLANE } from "./objects";
import { box, dot, fade, line, type Type } from "./pen";
import { BIG, FIRM, NOTE, put, swap, TITLE, turned, X, type Sheet } from "./sheet";

/*
 * A price being watched, and the boarding pass it turns into once there's a seat.
 * The thread's version is cards/Fare.tsx. This one keeps the date between the
 * two times, so the whole card is a row shorter.
 */

/** Where the pass tears: the route above, the seat below. */
const TEAR = 74;
const CHART: Type = { face: "semibold", size: 11 };
/** There is room for one more day than has been seen. */
const DAYS_SHOWN = 9;

export function fare(s: Sheet, card: FareCard, was: FareCard): number {
  const { pen, colors, since, w } = s;
  const lower = clamp(s.view, 92, 112);
  const h = TEAR + lower + 8;
  if (!s.ink) return h;

  const booked = turned(s, was.state === "booked", card.state === "booked", ramp(since, 0, 0.42));
  const ink = mix(colors.onGray, "#ffffff", booked);
  const quiet = mix(colors.quiet, "#d5e0ec", booked);

  if (booked > 0) {
    pen.at({ alpha: booked }, () => {
      pen.fill(s.shell, navy(w, h));
      pen.stroke(line([[17, TEAR], [w - 15, TEAR]]), fade("#ffffff", 0.5), 1.6, [2.6, 6]);
      for (const x of [0, w]) pen.fill(dot(x, TEAR, 7.6), colors.ground);
    });
  }

  put(s, card.from, X, 11, 32, BIG, ink);
  put(s, card.to, w - X, 11, 32, BIG, ink, "right");
  put(s, fmtTime(card.depart), X, 43, 18, NOTE, quiet);
  put(s, fmtDateShort(card.depart), w / 2, 43, 18, NOTE, quiet, "middle");
  put(s, fmtTime(card.arrive), w - X, 43, 18, NOTE, quiet, "right");
  pen.at({ x: w / 2 - 54, y: 11 }, () => {
    pen.stroke("M5 24Q54 -6 103 24", fade(ink, 0.55), 1.5, [0.1, 4.4]);
    for (const x of [5, 103]) pen.fill(dot(x, 24, 2.6), ink);
    // The plane sets off along the arc once there's a seat on it.
    const u = lerp(0.16, 0.5, turned(s, was.state === "booked", card.state === "booked", ramp(since, 0.2, 1.1)));
    pen.at({ x: 5 + 98 * u, y: 24 - 60 * u * (1 - u), turn: (Math.atan2(-60 * (1 - 2 * u), 98) * 180) / Math.PI }, () => pen.fill(PLANE, ink));
  });

  pen.at({ x: w / 2, y: TEAR + lower / 2, scale: 1 - 0.04 * booked, alpha: 1 - booked }, () => pen.at({ x: -w / 2, y: -lower / 2 }, () => watch(s, card, was, lower)));
  pen.at({ y: TEAR + 12 * (1 - booked), alpha: clamp(booked * 2 - 1) }, () => pass(s, card, lower));
  return h;
}

/** The price so far, against the one being waited for. */
function watch(s: Sheet, card: FareCard, was: FareCard, tall: number) {
  const { pen, colors, w } = s;
  pen.fill(box(8, 0, w - 16, tall, 12), colors.paper);
  const p = springAt(s.since);
  put(s, `$${Math.round(lerp(was.price, card.price, p))}`, 20, 8, 32, BIG, colors.onGray);
  const say = (c: FareCard) => (c.state === "watching" ? `Watching for $${c.target}` : `Down $${(c.history.at(-2) ?? c.price) - c.price}`);
  swap(s, say(was), say(card), (text) => {
    const right = w - 20;
    if (text.startsWith("Watching")) return put(s, text, right, 9, 32, NOTE, colors.quiet, "right");
    put(s, text, right, 9, 32, FIRM, colors.good, "right");
    pen.at({ x: right - pen.measure(text, FIRM) - 15, y: 18.5, scale: 13 / 16 }, () => pen.stroke("M8 3v9.6M4 8.8l4 4l4 -4", colors.good, 1.9));
  });

  const [left, top, wide, deep] = [20, 48, w - 48, tall - 61];
  const seen = card.history.slice(-DAYS_SHOWN);
  const old = was.history.slice(-DAYS_SHOWN);
  const span = (c: FareCard, list: number[]) => [Math.floor(Math.min(...list, c.target) / 100) * 100 - 12, Math.max(...list) + 6] as const;
  const [a, b] = [span(was, old), span(card, seen)];
  const [low, high] = [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
  const at = (i: number, dollars: number) => [left + (i / (DAYS_SHOWN - 1)) * wide, top + clamp(1 - (dollars - low) / (high - low)) * deep] as const;

  const goal = at(0, lerp(was.target, card.target, p))[1];
  pen.stroke(line([[left, goal], [w - 20, goal]]), colors.good, 1.3, [2.4, 4.4]);
  put(s, `$${card.target}`, left, goal > top + deep * 0.75 ? goal - 16 : goal + 3, 13, CHART, colors.good);

  // The day it fell through the line draws itself in.
  const news = seen.length > old.length;
  const points = seen.map((v, i) => at(i, v));
  if (news) {
    const [from, to] = points.slice(-2);
    points[points.length - 1] = [lerp(from[0], to[0], p), lerp(from[1], to[1], p)];
  }
  pen.stroke(line(points), colors.hollow, 2);
  const [x, y] = points[points.length - 1];
  const hit = (c: FareCard) => c.state !== "watching";
  pen.fill(dot(x, y, 6.2), colors.paper);
  pen.fill(dot(x, y, 4.2), mix(colors.onGray, colors.green, turned(s, hit(was), hit(card), ramp(s.since, 0.3, 0.6))));
}

/** Stripes, the same ones every time for the same booking. */
function bars(of: string, wide: number, tall: number): string {
  let seed = 7;
  for (const c of of) seed = (seed * 31 + c.charCodeAt(0)) % 9973;
  let path = "";
  for (let x = 0; x < wide - 3; ) {
    seed = (seed * 137 + 41) % 9973;
    const width = 1 + (seed % 3);
    path += box(x, 0, width, tall);
    x += width + 1 + (Math.floor(seed / 7) % 3);
  }
  return path;
}

function pass(s: Sheet, card: FareCard, tall: number) {
  const { pen, w } = s;
  const quiet = "#d5e0ec";
  const parts = [["Seat", card.seat], ["Confirmation", card.code], ["Paid", `$${card.price}`]] as const;
  parts.forEach(([name, value], i) => {
    if (!value) return;
    const type = i ? TITLE : BIG;
    const x = i === 0 ? X : i === 1 ? w / 2 - pen.measure(name, NOTE) / 2 : w - X - Math.max(pen.measure(name, NOTE), pen.measure(value, type));
    put(s, name, x, 8, 18, NOTE, quiet);
    put(s, value, x, i ? 29 : 25, i ? 24 : 32, type, "#ffffff");
  });
  const y = 64;
  const deep = tall - y - 2;
  pen.fill(box(8, y, w - 16, deep, 12), "#ffffff");
  pen.at({ x: 24, y: y + 8 }, () => pen.fill(bars(`${card.flight}${card.code ?? ""}`, w - 48, deep - 16), "#0b1420"));
}
