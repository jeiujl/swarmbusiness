import type { SimTime } from "@/lib/sim/types";
import { clamp, lerp, ramp, springAt } from "./ease";
import type { Palette } from "./palette";
import { atMost, box, dot, down, ellipsis, fade, line, tidy, type Pen, type Type } from "./pen";

/*
 * What the poster's cards are made of: their type, their marks, and the way
 * words change. The same parts the cards in the thread are made of, at the same
 * sizes in points.
 */

export type Sheet = {
  pen: Pen;
  colors: Palette;
  w: number;
  /** How tall the picture along the top of a card may be. Wide posters have less room for it. */
  view: number;
  /** The card's outline as it is now, tail and all, for a card that isn't grey. */
  shell: string;
  now: SimTime;
  /** Off while measuring. */
  ink: boolean;
  /** Seconds since the card last changed. */
  since: number;
};

export const TITLE: Type = { face: "semibold", size: 17, track: -0.34 };
export const BODY: Type = { face: "regular", size: 15, track: -0.21 };
export const STRONG: Type = { face: "semibold", size: 15, track: -0.21 };
export const NOTE: Type = { face: "regular", size: 13, track: -0.08 };
export const FIRM: Type = { face: "semibold", size: 13, track: -0.08 };
export const BIG: Type = { face: "semibold", size: 28, track: -0.56 };

/** Space down the sides of a card. */
export const X = 16;
export const CORNER = 20;

/** Where a line of Inter sits in a row of this height. */
export const baseline = (size: number, row: number) => (row - 1.21 * size) / 2 + 0.96875 * size;

type Align = "left" | "middle" | "right";

export function put(s: Sheet, text: string, x: number, y: number, row: number, type: Type, color: string, align: Align = "left") {
  if (!s.ink || !text) return;
  const wide = align === "left" ? 0 : s.pen.measure(text, type);
  s.pen.text(text, x - (align === "right" ? wide : wide / 2), y + baseline(type.size, row), type, color);
}

const smaller = (type: Type, by: number): Type => ({ ...type, size: type.size * by, track: (type.track ?? 0) * by });

/** One line that has to fit: a little smaller if that will do it, and shortened if it won't. */
export function squeeze(pen: Pen, text: string, type: Type, width: number): { text: string; type: Type } {
  let small = type;
  // Small letters are wider for their size, so it can take a few goes to find the one that fits.
  for (let go = 0; go < 4; go++) {
    const wide = pen.measure(text, small);
    if (wide <= width) return { text, type: small };
    small = smaller(type, Math.max(0.84, ((small.size / type.size) * width) / wide));
  }
  // Half a point of grace, because no measure is exact.
  return { text: ellipsis(pen, text, small, width + 0.5), type: small };
}

export function fit(s: Sheet, text: string, x: number, y: number, row: number, type: Type, color: string, width: number, align: Align = "left") {
  if (!s.ink) return;
  const made = squeeze(s.pen, text, type, width);
  put(s, made.text, x, y, row, made.type, color, align);
}

/** The least room a line needs, set as much smaller as nobody would notice. */
export const snug = (pen: Pen, text: string, type: Type) => pen.measure(text, smaller(type, 0.93));

/** The first of these ways of saying it that has room. */
export const either = (pen: Pen, ways: string[], type: Type, width: number) => ways.find((way) => snug(pen, way, type) <= width) ?? ways[ways.length - 1];

/** Wrapped text. Returns how tall it came out. */
export function para(s: Sheet, text: string, x: number, y: number, width: number, row: number, type: Type, color: string, most = 4): number {
  const lines = atMost(s.pen, tidy(s.pen, text, type, width), most, type, width);
  lines.forEach((l, i) => put(s, l, x, y + i * row, row, type, color));
  return lines.length * row;
}

/** Something that may have just changed: the old one leaves upwards as the new one arrives. */
export function swap<T>(s: Sheet, was: T, is: T, draw: (which: T) => void) {
  if (!s.ink) return;
  const p = springAt(s.since);
  if (was === is || p > 0.998) {
    draw(is);
    return;
  }
  s.pen.at({ y: -8 * p, alpha: clamp(1 - p * 2.4) }, () => draw(was));
  s.pen.at({ y: 9 * (1 - p), alpha: clamp(p * 1.8 - 0.7) }, () => draw(is));
}

/** How far something has come along since the card changed: 0 if it isn't so, 1 if it always was. */
export const turned = (s: Sheet, was: boolean, is: boolean, p: number) => (is ? (was ? 1 : p) : was ? 1 - p : 0);

/* ----------------------------------------------------------------- shapes */

/**
 * The picture along the top of a card, cut to the card's own corners. It is drawn
 * `wide` by `tall`, and when there is less room than that the edges go first.
 * `centre` is the height that has to stay in the middle. Returns how tall it came out.
 */
export function panorama(s: Sheet, wide: number, tall: number, centre: number, draw: (shown: number) => void): number {
  const scale = s.w / wide;
  const h = Math.min(tall * scale, s.view);
  if (!s.ink) return h;
  const r = CORNER;
  const shown = h / scale;
  const top = clamp(centre - shown / 2, 0, tall - shown);
  s.pen.at({ clip: `M0 ${h}V${r}a${r} ${r} 0 0 1 ${r} ${-r}H${s.w - r}a${r} ${r} 0 0 1 ${r} ${r}V${h}Z` }, () =>
    s.pen.at({ y: -top * scale, scale }, () => draw(shown)),
  );
  return h;
}

/** A soft shadow under a rounded box, built up in layers. */
export function shade(pen: Pen, x: number, y: number, w: number, h: number, radius: number, color: string, alpha: number, spread: number) {
  const layers = 7;
  const each = 1 - (1 - alpha) ** (1 / layers);
  for (let i = 0; i < layers; i++) {
    const out = lerp(-spread, spread, i / (layers - 1));
    pen.fill(box(x - out, y - out, w + 2 * out, h + 2 * out, radius + out), fade(color, each));
  }
}

/** The grey circle with initials that stands in for a photo of someone. */
export function face(s: Sheet, name: string, x: number, y: number, size: number) {
  if (!s.ink) return;
  const letters = name
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("");
  s.pen.fill(dot(x + size / 2, y + size / 2, size / 2), down(s.colors.faceTop, s.colors.faceBottom, y, y + size));
  put(s, letters, x + size / 2, y, size, { face: "semibold", size: size * 0.42 }, "#ffffff", "middle");
}

export const hairline = (s: Sheet, y: number, inset = X) => {
  if (s.ink) s.pen.fill(box(inset, y, s.w - 2 * inset, 0.75), s.colors.rule);
};

/* ------------------------------------------------------------------ marks */

export type Mark = "tick" | "off" | "left" | "clock" | "pencil";
export type Standing = { mark: Mark; text: string };

/** The part of the tick drawn so far, for writing it on. */
export function tick(p: number, points: readonly [readonly [number, number], readonly [number, number], readonly [number, number]]): string {
  const [a, b, c] = points;
  const short = 0.33;
  const between = (from: readonly [number, number], to: readonly [number, number], at: number) => [lerp(from[0], to[0], at), lerp(from[1], to[1], at)] as const;
  return p < short ? line([a, between(a, b, p / short)]) : line([a, b, between(b, c, clamp((p - short) / (1 - short)))]);
}

/** The green disc, `size` across, popping in and then ticked, `since` seconds ago. */
export function done(s: Sheet, x: number, y: number, size: number, since: number) {
  s.pen.at({ x, y, scale: (springAt(since, "bouncy") * size) / 16 }, () => {
    s.pen.fill(dot(0, 0, 8), s.colors.green);
    s.pen.stroke(tick(ramp(since, 0.16, 0.44), [[-3.5, 0.4], [-1, 2.9], [3.6, -2.6]]), "#ffffff", 1.8);
  });
}

export function mark(s: Sheet, which: Mark, x: number, y: number, since = Infinity) {
  const { pen, colors } = s;
  if (which === "tick") return done(s, x + 8, y + 8, 16, since);
  pen.at({ x, y }, () => {
    if (which === "pencil") return pen.stroke("m2.4 13.6.7-3.1 7.6-7.6a1.5 1.5 0 0 1 2.1 0l.3.3a1.5 1.5 0 0 1 0 2.1l-7.6 7.6-3.1.7ZM9.6 4l2.4 2.4", colors.quiet, 1.5);
    pen.stroke(dot(8, 8, 6.6), which === "left" ? fade(colors.quiet, 0.35) : colors.quiet, 1.5);
    if (which === "off") pen.stroke("M5 8h6", colors.quiet, 1.5);
    if (which === "clock") pen.stroke("M8 4.4V8l2.3 1.6", colors.quiet, 1.5);
    // Time running out: about two thirds of it left.
    if (which === "left") pen.stroke("M8 1.4A6.6 6.6 0 1 1 2.28 11.3", colors.quiet, 1.5);
  });
}

/** Where the thing stands: beside its title on the right, or under it on the left. Returns the width it takes. */
export function standing(s: Sheet, was: Standing, is: Standing, x: number, y: number, row: number, align: "left" | "right" = "right"): number {
  const width = (of: Standing) => 16 + 5 + s.pen.measure(of.text, FIRM);
  const same = was.mark === is.mark && was.text === is.text;
  swap(s, same ? is : was, is, (which) => {
    const left = align === "left" ? x : x - width(which);
    mark(s, which.mark, left, y + (row - 16) / 2, which === is && !same ? s.since - 0.06 : Infinity);
    put(s, which.text, left + 21, y, row, FIRM, which.mark === "tick" ? s.colors.good : s.colors.quiet);
  });
  return width(is);
}
