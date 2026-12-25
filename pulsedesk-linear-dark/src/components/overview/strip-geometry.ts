/** Layout maths for the first-response strip, free of React so it can be tested. */

import { clamp } from "@/lib/utils";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Closer than this and ticks merge into a grey bar. */
const MIN_TICK_GAP = 3;

/** A day, or the first whole number of days that fits whoever waited longest. */
export function axisEnd(longestMs: number): number {
  return Math.max(1, Math.ceil(longestMs / DAY)) * DAY;
}

/** 0 to 1 along an axis where every step to the right is several times the last. */
export function shareAt(ms: number, endMs: number): number {
  return clamp(Math.log(ms / SECOND) / Math.log(endMs / SECOND), 0, 1);
}

interface AxisLabel {
  ms: number;
  text: string;
  /** Kept when two labels would touch. */
  isMain: boolean;
}

export function axisLabels(endMs: number): AxisLabel[] {
  const main = (ms: number, text: string) => ({ ms, text, isMain: true });
  const extra = (ms: number, text: string) => ({ ms, text, isMain: false });
  const days = endMs / DAY;
  return [
    main(SECOND, "1s"),
    extra(5 * SECOND, "5s"),
    main(10 * SECOND, "10s"),
    extra(30 * SECOND, "30s"),
    main(MINUTE, "1m"),
    extra(5 * MINUTE, "5m"),
    main(10 * MINUTE, "10m"),
    extra(30 * MINUTE, "30m"),
    main(HOUR, "1h"),
    extra(3 * HOUR, "3h"),
    main(8 * HOUR, "8h"),
    days > 1 ? extra(DAY, "1 day") : main(DAY, "1 day"),
    ...(days > 1 ? [main(endMs, `${days} days`)] : []),
  ];
}

export type TickLevel = "tall" | "mid" | "short";

interface AxisTick {
  ms: number;
  level: TickLevel;
}

/** Stretches of the axis with the tick spacings to try in each, finest first. */
function spans(endMs: number): { unit: number; from: number; to: number; steps: number[] }[] {
  const sixty = (unit: number) => [
    { unit, from: 1, to: 2, steps: [0.1, 0.2, 0.5, 1] },
    { unit, from: 2, to: 5, steps: [0.25, 0.5, 1] },
    { unit, from: 5, to: 10, steps: [0.5, 1, 5] },
    { unit, from: 10, to: 20, steps: [1, 2, 5] },
    { unit, from: 20, to: 60, steps: [2, 5, 10] },
  ];
  return [
    ...sixty(SECOND),
    ...sixty(MINUTE),
    { unit: HOUR, from: 1, to: 2, steps: [0.1, 0.25, 0.5, 1] },
    { unit: HOUR, from: 2, to: 8, steps: [0.25, 0.5, 1, 2] },
    { unit: HOUR, from: 8, to: 24, steps: [1, 2, 4] },
    ...(endMs > DAY ? [{ unit: DAY, from: 1, to: endMs / DAY, steps: [0.25, 0.5, 1] }] : []),
  ];
}

/** Ticks like those on a slide rule: as fine as the width allows in each stretch. */
export function axisTicks(width: number, endMs: number): AxisTick[] {
  const x = (ms: number) => shareAt(ms, endMs) * width;
  const levelOf = new Map(
    axisLabels(endMs).map(({ ms, isMain }) => [ms, isMain ? "tall" : "mid"] as const),
  );
  /* Every label gets a tick, whatever spacing is picked around it. */
  const ticks = new Map<number, TickLevel>(levelOf);
  for (const { unit, from, to, steps } of spans(endMs)) {
    /* The gaps shrink towards the right, so the last one decides. */
    const step =
      steps.find((size) => x(to * unit) - x((to - size) * unit) >= MIN_TICK_GAP) ??
      steps[steps.length - 1];
    for (let i = 0; i <= Math.round((to - from) / step); i++) {
      const value = from + i * step;
      const ms = Math.round(value * unit);
      const isWhole = Number.isInteger(value) && (value < 10 || value % 10 === 0 || unit >= HOUR);
      ticks.set(ms, levelOf.get(ms) ?? (isWhole ? "mid" : "short"));
    }
  }
  return [...ticks].map(([ms, level]) => ({ ms, level })).sort((a, b) => a.ms - b.ms);
}

export interface PlacedDot<T> {
  sample: T;
  /** Middle of the dot, in px from the left. */
  x: number;
  /** Space between the axis and the dot, in px. */
  lift: number;
}

interface Pile<T> {
  dots: PlacedDot<T>[];
  /** Size of one dot and the air around it. */
  pitch: number;
  height: number;
}

function stack<T extends { ms: number }>(
  samples: T[],
  width: number,
  endMs: number,
  pitch: number,
) {
  const lastColumn = Math.max(0, Math.floor(width / pitch) - 1);
  const rows = new Map<number, number>();
  const placed = samples.map((sample) => {
    const exact = shareAt(sample.ms, endMs) * width;
    const column = clamp(Math.round(exact / pitch - 0.5), 0, lastColumn);
    const row = rows.get(column) ?? 0;
    rows.set(column, row + 1);
    return { sample, x: (column + 0.5) * pitch, row };
  });
  return { placed, tallest: Math.max(0, ...rows.values()) };
}

/**
 * Stacks one dot per sample in columns from the axis outwards, in the order given, so
 * the same leads always land in the same places and a new one lands on top. Uses the
 * largest dots that keep the pile under `maxHeight`. When not even the smallest do, rows
 * overlap: the pile keeps its shape and its height.
 */
export function pileUp<T extends { ms: number }>(
  samples: T[],
  {
    width,
    endMs,
    pitches,
    maxHeight,
  }: {
    width: number;
    endMs: number;
    /** Largest first. */
    pitches: readonly number[];
    maxHeight: number;
  },
): Pile<T> {
  const smallest = pitches[pitches.length - 1];
  const fits = (size: number) => stack(samples, width, endMs, size).tallest * size <= maxHeight;
  const pitch = pitches.find(fits) ?? smallest;
  const { placed, tallest } = stack(samples, width, endMs, pitch);
  const step = tallest > 1 ? Math.min(pitch, (maxHeight - pitch) / (tallest - 1)) : pitch;
  return {
    pitch,
    dots: placed.map(({ sample, x, row }) => ({ sample, x, lift: row * step })),
    height: tallest === 0 ? 0 : (tallest - 1) * step + pitch,
  };
}

/** Height taken up by dots between two places, so words can be set clear of them. */
export function heightBetween(
  { dots, pitch }: { dots: { x: number; lift: number }[]; pitch: number },
  from: number,
  to: number,
): number {
  return dots
    .filter(({ x }) => x + pitch / 2 > from && x - pitch / 2 < to)
    .reduce((most, { lift }) => Math.max(most, lift + pitch), 0);
}

/** Middle value. NaN when there is nothing to take the middle of. */
export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  return sorted.length % 2 === 1
    ? sorted[Math.floor(middle)]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
