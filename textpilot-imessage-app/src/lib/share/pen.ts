import type { PhotoId } from "@/lib/sim/types";
import { photo } from "./photos";

/*
 * What the poster is drawn with. The preview, the still and every frame of a
 * clip use the canvas pen below. The link's preview image uses another one that
 * writes markup, so both come from the same drawing code.
 */

/** Only cuts that the server has font files for as well. */
export type Face = "serif" | "regular" | "semibold";

export type Type = {
  face: Face;
  size: number;
  /** Space added after each character, in the same units as the size. */
  track?: number;
};

type Spot = readonly [x: number, y: number];

/** How far along a blend, which colour it has there, and how solid it is. */
export type Stop = readonly [at: number, color: string, alpha?: number];

/** A flat colour, a blend from one spot to another, or a glow around one. */
export type Paint = string | { from: Spot; to: Spot; stops: readonly Stop[] } | { around: Spot; reach: number; stops: readonly Stop[] };

/** Straight down, between two heights. */
export const down = (top: string, bottom: string, y0: number, y1: number): Paint => ({ from: [0, y0], to: [0, y1], stops: [[0, top], [1, bottom]] });

/** A see-through version of a six-digit colour. */
export const fade = (color: string, alpha: number) =>
  `${color}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}`;

export type Place = {
  x?: number;
  y?: number;
  /** Degrees, clockwise. */
  turn?: number;
  scale?: number;
  /** Height on top of that: under 1 is squashed, -1 is upside down. */
  stretch?: number;
  alpha?: number;
  clip?: string;
};

export interface Pen {
  measure(text: string, type: Type): number;
  /** Draws from the left, with `y` on the baseline. */
  text(text: string, x: number, y: number, type: Type, color: string): void;
  /** Shapes are SVG path strings, which both pens understand. Colours are hex, with two more digits for see-through ones. */
  fill(path: string, paint: Paint): void;
  stroke(path: string, color: string, width: number, dash?: number[]): void;
  /** One of the thread's photos. */
  photo(id: PhotoId, x: number, y: number, w: number, h: number): void;
  /** Moves the origin, then turns and scales around it, for whatever is drawn inside. */
  at(place: Place, draw: () => void): void;
}

export type Families = { sans: string; serif: string };
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const shapes = new Map<string, Path2D>();

function shape(path: string): Path2D {
  let found = shapes.get(path);
  if (!found) {
    // Morphing shapes are new every frame, so start over rather than keep them all.
    if (shapes.size > 2000) shapes.clear();
    found = new Path2D(path);
    shapes.set(path, found);
  }
  return found;
}

const weight = (face: Face) => (face === "semibold" ? 600 : 400);

/** Scripts that are safe to draw letter by letter. */
const SIMPLE = /^[ -\u024f\u2010-\u2027\u20ac\u2212]*$/;

export function canvasPen(ctx: Ctx, families: Families): Pen {
  // Typed as always there, but Safari only learned it recently.
  const tracks: boolean = "letterSpacing" in (ctx as object);

  function set({ face, size, track = 0 }: Type) {
    ctx.font = `${weight(face)} ${size}px ${face === "serif" ? families.serif : families.sans}`;
    if (tracks) ctx.letterSpacing = `${track}px`;
  }

  return {
    measure(text, type) {
      set(type);
      const width = ctx.measureText(text).width;
      return tracks || !type.track || !SIMPLE.test(text) ? width : width + type.track * text.length;
    },
    text(text, x, y, type, color) {
      set(type);
      ctx.fillStyle = color;
      if (tracks || !type.track || !SIMPLE.test(text)) {
        ctx.fillText(text, x, y);
        return;
      }
      // Measuring from the start each time keeps the kerning.
      for (let i = 0; i < text.length; i++) {
        ctx.fillText(text[i], x + ctx.measureText(text.slice(0, i + 1)).width - ctx.measureText(text[i]).width + type.track * i, y);
      }
    },
    fill(path, paint) {
      if (typeof paint === "string") ctx.fillStyle = paint;
      else {
        const blend =
          "around" in paint ? ctx.createRadialGradient(...paint.around, 0, ...paint.around, paint.reach) : ctx.createLinearGradient(...paint.from, ...paint.to);
        for (const [at, color, alpha = 1] of paint.stops) blend.addColorStop(at, fade(color, alpha));
        ctx.fillStyle = blend;
      }
      ctx.fill(shape(path));
    },
    stroke(path, color, width, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);
      ctx.stroke(shape(path));
    },
    photo(id, x, y, w, h) {
      const print = photo(id);
      if (print) ctx.drawImage(print, x, y, w, h);
    },
    at({ x = 0, y = 0, turn = 0, scale = 1, stretch = 1, alpha = 1, clip }, draw) {
      if (alpha <= 0.002 || scale <= 0) return;
      ctx.save();
      ctx.translate(x, y);
      if (turn) ctx.rotate((turn * Math.PI) / 180);
      if (scale !== 1 || stretch !== 1) ctx.scale(scale, scale * stretch);
      if (alpha < 1) ctx.globalAlpha *= alpha;
      if (clip) ctx.clip(shape(clip));
      draw();
      ctx.restore();
    },
  };
}

/* ----------------------------------------------------------------- shapes */

const n = (v: number) => Math.round(v * 100) / 100;

export function box(x: number, y: number, w: number, h: number, radius = 0): string {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (!r) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  const arc = (dx: number, dy: number) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`;
  return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}${arc(r, r)}v${n(h - 2 * r)}${arc(-r, r)}h${n(2 * r - w)}${arc(-r, -r)}v${n(2 * r - h)}${arc(r, -r)}Z`;
}

export const dot = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 1 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-2 * r)} 0Z`;

export const line = (points: readonly (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("");

/* ------------------------------------------------------------------- text */

/** Splits a word that is wider than the line, a link for example, so it can't run off the picture. */
function chop(pen: Pen, word: string, type: Type, width: number): string[] {
  if (pen.measure(word, type) <= width) return [word];
  const letters = [...word];
  const pieces: string[] = [];
  for (let from = 0; from < letters.length; ) {
    // As many letters as fit, and always at least one.
    let [low, high] = [from + 1, letters.length];
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (pen.measure(letters.slice(from, middle).join(""), type) <= width) low = middle;
      else high = middle - 1;
    }
    pieces.push(letters.slice(from, low).join(""));
    from = low;
  }
  return pieces;
}

/** Where a line may end: at a space, or after a hyphen or a slash inside a word. */
const BREAKS = / +|(?<=[\p{L}\d][-–/])(?=\p{L})/u;

export function wrap(pen: Pen, text: string, type: Type, width: number): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let current = "";
    let at = 0;
    for (const piece of paragraph.split(BREAKS)) {
      const next = paragraph.indexOf(piece, at);
      const joined = next === at ? "" : " ";
      at = next + piece.length;
      const longer = current ? current + joined + piece : piece;
      if (pen.measure(longer, type) <= width) {
        current = longer;
        continue;
      }
      if (current) lines.push(current);
      const parts = chop(pen, piece, type, width);
      current = parts.pop() ?? "";
      lines.push(...parts);
    }
    return [...lines, current];
  });
}

/** Little words and numbers, which belong with the word after them. */
const LITTLE = "a|an|the|of|to|for|at|on|in|by|with|my|your|\\d+";
const LEADS = new RegExp(`(?<=^| )(${LITTLE}|and|or) (?=\\S)`, "gi");
const STRAY = new RegExp(`(?:^| )(?:${LITTLE})$`, "i");
const HANGING = new RegExp(`^(?:${LITTLE}|and|or)$`, "i");
/** Whether any line but the last ends on one of them. After "and" is no bad place to breathe. */
export const strays = (lines: string[]) => lines.slice(0, -1).some((l) => STRAY.test(l));
/** Holds two words together. */
const TIE = "\u00a0";

/** Wraps a headline: evenly, because a lone last word shows at that size, and without ending a line on "a" if it can be helped. */
export function balance(pen: Pen, text: string, type: Type, width: number): string[] {
  const plain = even(pen, text, type, width);
  const tied = text.replace(LEADS, `$1${TIE}`);
  // As long as it takes no extra line.
  if (plain.length < 2 || tied === text || longest(pen, tied, type) > width) return plain;
  const nicer = even(pen, tied, type, width);
  return nicer.length === plain.length ? nicer.map((l) => l.replaceAll(TIE, " ")) : plain;
}

const longest = (pen: Pen, text: string, type: Type) => Math.max(...text.split(/[ \n]+/).map((word) => pen.measure(word, type)));

/** Wraps to as many lines as it takes, all about as long. */
function even(pen: Pen, text: string, type: Type, width: number): string[] {
  const lines = wrap(pen, text, type, width);
  if (lines.length < 2) return lines;
  // No narrower than the longest word, which would be cut in two.
  let low = Math.min(width, Math.max(width / lines.length, longest(pen, text, type) + 0.5));
  let high = width;
  while (high - low > type.size / 20) {
    const middle = (low + high) / 2;
    if (wrap(pen, text, type, middle).length > lines.length) low = middle;
    else high = middle;
  }
  return wrap(pen, text, type, high);
}

/** Wraps as Messages does, unless that leaves a scrap of a last line, which a poster would only draw attention to. */
export function tidy(pen: Pen, text: string, type: Type, width: number): string[] {
  const lines = wrap(pen, text, type, width);
  if (lines.length < 2 || text.includes("\n")) return lines;
  return pen.measure(lines[lines.length - 1], type) < width * 0.3 ? even(pen, text, type, width) : lines;
}

/** The first few lines, and a sign that there were more. */
export function atMost(pen: Pen, lines: string[], most: number, type: Type, width: number): string[] {
  if (lines.length <= most) return lines;
  return [...lines.slice(0, most - 1), shorten(pen, lines[most - 1], type, width)];
}

/** Keeps text to one line, and shows it when something had to go. */
export const ellipsis = (pen: Pen, text: string, type: Type, width: number) => (pen.measure(text, type) <= width ? text : shorten(pen, text, type, width));

/** As much as fits with "…" after it, ending on a whole word unless that loses too much. */
function shorten(pen: Pen, text: string, type: Type, width: number): string {
  let end = text.length;
  while (end > 1 && pen.measure(`${settle(text.slice(0, end))}…`, type) > width) end--;
  const word = end < text.length ? text.lastIndexOf(" ", end) : -1;
  return `${settle(text.slice(0, word > end * 0.6 ? word : end))}…`;
}

/**
 * Drops the punctuation and little words a shortened line would be left hanging
 * on. It walks back by hand, because a pattern that does this can take minutes
 * over a long row of dashes, and anyone can send one in a link.
 */
function settle(text: string): string {
  let kept = text;
  for (;;) {
    let end = kept.length;
    while (end && " \n\t.,;:–-".includes(kept[end - 1])) end--;
    kept = kept.slice(0, end);
    const word = kept.slice(kept.lastIndexOf(" ") + 1);
    if (word === kept || !HANGING.test(word)) return kept;
    kept = kept.slice(0, -word.length);
  }
}
