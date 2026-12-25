import type { SequenceStep } from "@/lib/types";
import { clamp } from "@/lib/utils";

const HOUR = 60;
const DAY = 24 * HOUR;

/** Heights in px at the normal text size, for all the waiting in a sequence together. */
const PER_DAY = 56;
const SHORTEST = 96;
const TALLEST = 420;
/** Small lines closer together than this turn into a grey bar. */
const CLOSEST = 4;

/** What one small line can stand for, finest first, and what the long lines count. */
const RULERS = [
  { small: HOUR, long: DAY, each: "an hour" },
  { small: 3 * HOUR, long: DAY, each: "three hours" },
  { small: 6 * HOUR, long: DAY, each: "six hours" },
  { small: DAY, long: 7 * DAY, each: "a day" },
  { small: 7 * DAY, long: 28 * DAY, each: "a week" },
] as const;

interface Tick {
  /** How far down the wait it stands, 0 to 1. */
  at: number;
  isLong: boolean;
}

/** The wait before one step. */
export interface Wait {
  minutes: number;
  /** In px, and always the same number of px for a minute anywhere in the sequence. */
  height: number;
  ticks: Tick[];
}

interface TimelineScale {
  /** "a day": what one small line stands for. */
  each: string;
  waits: Wait[];
}

/**
 * A ruler for the days a sequence takes. Half a year of silence and a ten-minute wait
 * have to fit on one page, so the scale differs between sequences but never inside one.
 */
export function timelineScale(steps: readonly Pick<SequenceStep, "offsetMin">[]): TimelineScale {
  const total = steps.at(-1)?.offsetMin ?? 0;
  const perMinute =
    total > 0 ? clamp((total / DAY) * PER_DAY, SHORTEST, TALLEST) / total : 0;
  const ruler =
    RULERS.find(({ small }) => small * perMinute >= CLOSEST) ?? RULERS[RULERS.length - 1];

  let from = 0;
  const waits = steps.map(({ offsetMin: to }) => {
    const minutes = to - from;
    const ticks: Tick[] = [];
    for (let at = (Math.floor(from / ruler.small) + 1) * ruler.small; at < to; at += ruler.small) {
      ticks.push({ at: (at - from) / minutes, isLong: at % ruler.long === 0 });
    }
    from = to;
    return { minutes, height: minutes * perMinute, ticks };
  });
  return { each: ruler.each, waits };
}
