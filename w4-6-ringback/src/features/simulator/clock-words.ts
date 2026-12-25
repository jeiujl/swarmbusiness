import type { PlaybackFrame } from "@/lib/engine";
import { formatSlot, formatSpan, secondsBetween } from "@/lib/time";
import type { Shop, SimRun } from "@/lib/types";

export interface ClockReading {
  /** "8.0 s" */
  figure: string;
  /** Finishes the sentence the figure starts. */
  words: string;
}

const DAY_SEC = 24 * 60 * 60;

/** Why the seconds matter: what this caller would have been waiting for. */
function otherwise(run: SimRun, waiting: boolean): string {
  if (!run.afterHours) {
    return waiting ? "The crew has its hands full." : "Nobody on the crew had to put a tool down.";
  }
  if (run.opensAt === null) return "The office is closed.";
  const wait = secondsBetween(run.missedAt, run.opensAt);
  // Over a weekend "60 h 18 m" is arithmetic. "8:00 AM Monday" is something a caller can picture.
  if (wait > DAY_SEC) return `The shop opens at ${formatSlot(run.opensAt, run.missedAt)}.`;
  // To the nearest minute, because a call at 7:42:10 is a call at 7:42.
  return `The shop opens in ${formatSpan(Math.round(wait / 60) * 60)}.`;
}

/** What the big clock on the track reads, before, during and after a call. */
export function clockReading({
  run,
  frame,
  usualSec,
  shop,
}: {
  run: SimRun | null;
  frame: Pick<PlaybackFrame, "phase" | "textBackSec"> | null;
  /** This shop's median over the last 30 days. Null with nothing to go on. */
  usualSec: number | null;
  shop: Pick<Shop, "shortName">;
}): ClockReading {
  if (!run || !frame) {
    return usualSec === null
      ? { figure: "0.0 s", words: "The clock starts the moment a call is missed." }
      : {
          figure: `${usualSec} s`,
          words: `is the usual wait for a first text at ${shop.shortName}, over the last 30 days.`,
        };
  }
  if (frame.textBackSec === null) {
    return { figure: "0.0 s", words: "on the clock. It starts when the ringing stops." };
  }
  const waiting = frame.phase === "texting";
  return {
    figure: `${frame.textBackSec.toFixed(1)} s`,
    words: `${waiting ? "and counting" : "to text back"}. ${otherwise(run, waiting)}`,
  };
}
