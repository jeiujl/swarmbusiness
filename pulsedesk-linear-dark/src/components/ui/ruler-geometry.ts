/** Layout maths for LatencyRuler, free of React so it can be tested. */

import { clamp } from "@/lib/utils";

/** Spacings people already know how to count in. */
const STEPS_MS = [
  100, 200, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000,
];

/** Closer than this and lines merge into a grey bar. */
const MIN_TICK_GAP = 3.5;
/** Room for "10s" and some air on either side. */
const MIN_LABEL_GAP = 44;

interface RulerScale {
  /** Shortest ticks. */
  minorMs: number;
  /** Middle ticks, or null when nothing sits evenly between the other two. */
  midMs: number | null;
  /** Tallest ticks, the ones with a number under them. */
  labelMs: number;
}

/** Picks tick spacings that stay legible at this width and always divide evenly into each other. */
export function rulerScale({
  durationMs,
  width,
  minorMs,
  majorMs,
}: {
  durationMs: number;
  width: number;
  minorMs: number;
  majorMs: number;
}): RulerScale {
  const gap = (ms: number) => (ms / durationMs) * width;
  const from = (start: number) => [
    start,
    ...STEPS_MS.filter((step) => step > start && step % start === 0),
  ];
  const labelMs =
    from(majorMs).find((step) => step <= durationMs && gap(step) >= MIN_LABEL_GAP) ?? durationMs;
  const minor =
    from(minorMs).find((step) => labelMs % step === 0 && gap(step) >= MIN_TICK_GAP) ?? labelMs;
  const midMs =
    STEPS_MS.filter(
      (step) => step > minor && step < labelMs && labelMs % step === 0 && step % minor === 0,
    ).at(-1) ?? null;
  return { minorMs: minor, midMs, labelMs };
}

/** Every multiple of `step` up to and including `until`. */
export function multiples(step: number, until: number): number[] {
  return Array.from({ length: Math.floor(until / step + 1e-6) + 1 }, (_, i) => i * step);
}

/** Left edge of a mark of `markWidth`, landed on a whole device pixel and kept inside the track. */
export function rulerX(
  ms: number,
  track: { durationMs: number; width: number; dpr: number },
  markWidth = 1,
): number {
  const share = clamp(ms / track.durationMs, 0, 1);
  return Math.round(share * (track.width - markWidth) * track.dpr) / track.dpr;
}

export function rulerMsAt(share: number, durationMs: number): number {
  return Math.round((clamp(share, 0, 1) * durationMs) / 10) * 10;
}

export function scaleLabel(ms: number, durationMs: number): string {
  if (durationMs <= 90_000) return `${ms / 1000}s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Close enough to decide whether a short Inter label fits. Errs on the wide side. */
export function textWidth(text: string, fontPx: number): number {
  let ems = 0;
  for (const char of text) {
    if (/[iIjlftr.,:;'!|()\s]/.test(char)) ems += 0.36;
    else if (/[mwMW@%]/.test(char)) ems += 0.88;
    else if (/[A-Z0-9]/.test(char)) ems += 0.68;
    else ems += 0.58;
  }
  return Math.ceil(ems * fontPx);
}

interface LabelRequest {
  id: string;
  /** Point the label belongs to. */
  x: number;
  width: number;
  /** Higher wins when two would touch. Ties go to the earlier one. */
  weight: number;
}

/**
 * Left edge of each label that fits, centred on its point and pushed inside the track.
 * A label that would touch a more important one is left out rather than nudged:
 * a label that has drifted off its tick is worse than none.
 */
export function placeLabels(
  requests: LabelRequest[],
  trackWidth: number,
  gap = 10,
): Map<string, number> {
  const placed: { left: number; right: number }[] = [];
  const lefts = new Map<string, number>();
  const byWeight = [...requests].sort((a, b) => b.weight - a.weight);
  for (const { id, x, width } of byWeight) {
    if (width > trackWidth) continue;
    const left = clamp(x - width / 2, 0, trackWidth - width);
    const right = left + width;
    if (placed.some((box) => left < box.right + gap && right > box.left - gap)) continue;
    placed.push({ left, right });
    lefts.set(id, Math.round(left));
  }
  return lefts;
}
