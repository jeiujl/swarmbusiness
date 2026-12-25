import { WORDS_PER_MINUTE } from "../../rubrics";

/**
 * How many people are still there at the end of each line. A model for
 * comparing two versions of one script, not a forecast.
 *
 * - The first three seconds are steep, because that's when people decide.
 * - After that a steady few leave every second.
 * - Every problem in a line loses a few more.
 * - A turn, a number or a result wins some of them back, so the curve flattens
 *   there. It never climbs: people who left don't come back.
 *
 * Every line costs something, so a script with a line taken out never does worse.
 */
const DECIDING_SECONDS = 3;
/** Share of whoever is left that goes each second. */
const LEAVING = { deciding: 0.1, settled: 0.018 };
/** Share of whoever is left that goes with each problem in a line. */
const PROBLEM = 0.045;
/** What something new wins back: about two seconds' worth, and never more than most of what the line cost. */
const RECOVERY = { most: 0.036, share: 0.7 };

export interface CurveLine {
  words: number;
  problems: number;
  /** A turn, a number or a result: something new to stay for. */
  hasSpark: boolean;
}

const seconds = (words: number) => (words / WORDS_PER_MINUTE) * 60;

/** Everything lost by a moment, if nothing went wrong. */
function lostBy(second: number): number {
  return Math.min(second, DECIDING_SECONDS) * LEAVING.deciding + Math.max(0, second - DECIDING_SECONDS) * LEAVING.settled;
}

export function holdingCurve(lines: readonly CurveLine[]): number[] {
  let spoken = 0;
  let lost = 0;
  return lines.map(({ words, problems, hasSpark }) => {
    const before = lostBy(seconds(spoken));
    spoken += words;
    const cost = lostBy(seconds(spoken)) - before + problems * PROBLEM;
    lost += cost - (hasSpark ? Math.min(RECOVERY.most, cost * RECOVERY.share) : 0);
    return Math.round(Math.exp(-lost) * 1000) / 1000;
  });
}
