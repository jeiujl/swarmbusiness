import type { MapPoint } from "@/lib/types";
import { typeScale } from "./sizes";
import { textWidth } from "./text-width";

/**
 * Chooses which names a map can carry. Text keeps its size while the map grows, so two labels that
 * clear each other at one scale clear each other at every closer one. That gives each label a single
 * scale from which it is shown: names only ever appear on the way in and leave on the way out.
 */

export interface LabelBox {
  /** Map position the label belongs to. */
  u: number;
  v: number;
  /** Center of the box relative to that position, in pixels. */
  dx: number;
  dy: number;
  /** Size in pixels at `typeScale` 1. */
  width: number;
  height: number;
  /** Smallest scale at which the label suits its place. */
  from: number;
}

export interface PlannedLabel<T extends LabelBox> {
  box: T;
  /** Shown at this scale, in pixels per map unit, and closer. */
  from: number;
}

const FIRST_SCALE = 0.12;
const STEPS_PER_DOUBLING = 6;
const STEPS = 46;
const SCALES = Array.from({ length: STEPS }, (_, i) => FIRST_SCALE * 2 ** (i / STEPS_PER_DOUBLING));
/** Clear pixels kept between two labels. */
const GAP = 5;

function overlap(a: LabelBox, b: LabelBox, scale: number): boolean {
  const type = typeScale(scale);
  const across = Math.abs((a.u - b.u) * scale + (a.dx - b.dx) * type);
  const down = Math.abs((a.v - b.v) * scale + (a.dy - b.dy) * type);
  return (
    across < ((a.width + b.width) / 2) * type + GAP &&
    down < ((a.height + b.height) / 2) * type + GAP * 0.4
  );
}

const stepFor = (scale: number) =>
  Math.max(0, Math.ceil(Math.log2(scale / FIRST_SCALE) * STEPS_PER_DOUBLING - 1e-9));

/** Marks that names would rather not cover, although they may. */
export interface Marks {
  points: readonly MapPoint[];
  /** Half the size of a mark, in pixels. */
  reach: number;
}

/** Zoom steps a name waits, at most, to clear the marks around it. */
const PATIENCE = 3;
/** What covering one mark weighs, in zoom steps. */
const COVER_COST = 2.5;
const MOST_COUNTED = 2;

function covered(box: LabelBox, scale: number, { points, reach }: Marks): number {
  const type = typeScale(scale);
  const across = (box.width / 2) * type + reach;
  const down = (box.height / 2) * type + reach;
  let count = 0;
  for (const [u, v] of points) {
    if (Math.abs((u - box.u) * scale - box.dx * type) >= across) continue;
    if (Math.abs((v - box.v) * scale - box.dy * type) >= down) continue;
    if (++count === MOST_COUNTED) break;
  }
  return count;
}

/**
 * Places labels in order of importance. Each item offers one or more boxes, best first, and gets the
 * one that can be shown soonest, with a preference for one that leaves the marks uncovered. null
 * when none ever fits.
 */
export function planLabels<T extends LabelBox>(
  items: readonly (readonly T[])[],
  marks: Marks = { points: [], reach: 0 },
): (PlannedLabel<T> | null)[] {
  const placed: { box: LabelBox; step: number }[] = [];
  return items.map((options) => {
    let best: { box: T; step: number; cost: number } | null = null;
    for (const box of options) {
      let step = stepFor(box.from);
      for (const other of placed) {
        while (step < STEPS && overlap(box, other.box, SCALES[Math.max(step, other.step)])) step++;
        if (step >= STEPS) break;
      }
      for (let later = step; later <= step + PATIENCE && later < STEPS; later++) {
        if (best && later >= best.cost) break;
        const cost = later + covered(box, SCALES[later], marks) * COVER_COST;
        if (!best || cost < best.cost) best = { box, step: later, cost };
        if (cost === later) break;
      }
    }
    if (!best) return null;
    placed.push(best);
    return { box: best.box, from: SCALES[best.step] };
  });
}

/* -------------------------------------------------------------------------- */
/* Names of neighborhoods                                                     */
/* -------------------------------------------------------------------------- */

export interface AreaLabelBox extends LabelBox {
  lines: string[];
}

export const AREA_TYPE = { size: 11.5, leading: 12.5 };
/** Share of a line that may cross the boundary on each side. */
const OVERHANG = 0.1;
/** Rows to try for a name, up and down from its anchor, in clear radii. */
const ROW_SHIFTS = [0, -0.35, 0.35, -0.65, 0.65];

/** Clear distance to the left and right of a point inside a polygon, following one row. */
function clearRow(rings: readonly MapPoint[][], u: number, v: number): [number, number] {
  let left = Infinity;
  let right = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ui, vi] = ring[i];
      const [uj, vj] = ring[j];
      if (vi > v === vj > v) continue;
      const cross = ((uj - ui) * (v - vi)) / (vj - vi) + ui - u;
      if (cross <= 0) left = Math.min(left, -cross);
      else right = Math.min(right, cross);
    }
  }
  return [left, right];
}

function twoLines(name: string): string[] | null {
  const words = name.split(" ");
  if (words.length < 2) return null;
  let best: string[] | null = null;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(...lines.map((line) => line.length));
    if (!best || longest < Math.max(...best.map((line) => line.length))) best = lines;
  }
  return best;
}

/** The ways a neighborhood's name can sit inside its boundary. */
export function areaLabelOptions(
  name: string,
  [anchorU, anchorV, radius]: readonly [number, number, number],
  rings: readonly MapPoint[][],
): AreaLabelBox[] {
  const layouts = [[name], twoLines(name)].filter((lines) => lines !== null);
  const spots = ROW_SHIFTS.flatMap((shift): MapPoint[] => {
    const v = anchorV + radius * shift;
    const [left, right] = clearRow(rings, anchorU, v);
    if (!Number.isFinite(left)) return [];
    const middle = anchorU + (right - left) / 2;
    return Math.abs(middle - anchorU) < radius * 0.25
      ? [[anchorU, v]]
      : [
          [anchorU, v],
          [middle, v],
        ];
  });
  return layouts.flatMap((lines) => {
    const widths = lines.map((line) => textWidth(line, AREA_TYPE.size, "serif"));
    const height = lines.length * AREA_TYPE.leading;
    return spots.flatMap(([u, v]): AreaLabelBox[] => {
      const step = SCALES.findIndex((scale) => {
        const type = typeScale(scale);
        return lines.every((_, i) => {
          const middle = (i - (lines.length - 1) / 2) * AREA_TYPE.leading;
          const half = (widths[i] / 2 - widths[i] * OVERHANG) * type;
          return [-0.35, 0.35].every((edge) => {
            const row = v + ((middle + edge * AREA_TYPE.size) * type) / scale;
            const [left, right] = clearRow(rings, u, row);
            return Number.isFinite(left) && left * scale >= half && right * scale >= half;
          });
        });
      });
      if (step < 0) return [];
      return [
        { lines, u, v, dx: 0, dy: 0, width: Math.max(...widths), height, from: SCALES[step] },
      ];
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Names beside a point                                                       */
/* -------------------------------------------------------------------------- */

export interface PointLabelBox extends LabelBox {
  /** Where the text starts relative to the point, in pixels, and how it is aligned. */
  x: number;
  y: number;
  align: "start" | "middle" | "end";
}

/** Right, left, below and above a point, clear of a mark with the given radius. */
export function pointLabelOptions(
  text: string,
  [u, v]: MapPoint,
  { size, clear, from }: { size: number; clear: number; from: number },
): PointLabelBox[] {
  const width = textWidth(text, size, "sans");
  const height = size * 1.2;
  const baseline = size * 0.36;
  const base = { u, v, width, height, from };
  return [
    { ...base, dx: clear + width / 2, dy: 0, x: clear, y: baseline, align: "start" },
    { ...base, dx: -clear - width / 2, dy: 0, x: -clear, y: baseline, align: "end" },
    {
      ...base,
      dx: 0,
      dy: clear + height / 2,
      x: 0,
      y: clear + height / 2 + baseline,
      align: "middle",
    },
    {
      ...base,
      dx: 0,
      dy: -clear - height / 2,
      x: 0,
      y: -clear - height / 2 + baseline,
      align: "middle",
    },
  ];
}

/** Holds a name back until the circle around it is wide enough on screen to contain it. */
export function insideCircle<T extends LabelBox>(box: T, [u]: MapPoint, radius: number): T {
  const half = box.width / 2;
  const right = (box.dx + half) / (radius - (box.u - u));
  const left = (half - box.dx) / (radius + (box.u - u));
  return { ...box, from: Math.max(box.from, right, left) };
}

/* -------------------------------------------------------------------------- */
/* Still pictures                                                             */
/* -------------------------------------------------------------------------- */

/** A rectangle on a picture, in pixels. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Clear pixels kept between two labels on a picture. */
const PICTURE_GAP = 2;

const touches = (a: Rect, b: Rect) =>
  a.left < b.right + PICTURE_GAP &&
  a.right > b.left - PICTURE_GAP &&
  a.top < b.bottom &&
  a.bottom > b.top;

/** Where a box lands on a picture drawn at one fixed scale. */
export function boxRect(box: LabelBox, toPixels: (point: MapPoint) => MapPoint): Rect {
  const [x, y] = toPixels([box.u, box.v]);
  return {
    left: x + box.dx - box.width / 2,
    right: x + box.dx + box.width / 2,
    top: y + box.dy - box.height / 2,
    bottom: y + box.dy + box.height / 2,
  };
}

/** The first of these places that nothing is drawn in, or else the least crowded one. */
export function quietest(places: readonly Rect[], drawn: readonly Rect[]): Rect {
  const crowd = places.map((place) => drawn.filter((other) => touches(place, other)).length);
  return places[crowd.indexOf(Math.min(...crowd))];
}

export interface PictureLabels<T extends LabelBox> {
  /** Positions to try, best first. */
  options: readonly T[];
  /** Lines this label should not sit on, although others may. */
  avoid?: readonly Rect[];
}

/**
 * Picks a free position for each label, most important first. A label keeps clear of everything
 * already placed and of `taken`, and stays inside the picture. null when no position is free.
 */
export function placeLabels<T extends LabelBox>(
  items: readonly PictureLabels<T>[],
  toPixels: (point: MapPoint) => MapPoint,
  { width, height, taken }: { width: number; height: number; taken: readonly Rect[] },
): (T | null)[] {
  const placed = taken.slice();
  return items.map(({ options, avoid = [] }) => {
    for (const box of options) {
      const rect = boxRect(box, toPixels);
      const inside =
        rect.left >= 4 && rect.right <= width - 4 && rect.top >= 4 && rect.bottom <= height - 4;
      if (!inside || [...placed, ...avoid].some((other) => touches(rect, other))) continue;
      placed.push(rect);
      return box;
    }
    return null;
  });
}
