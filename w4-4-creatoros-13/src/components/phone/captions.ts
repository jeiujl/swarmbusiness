import type { ReelBeat } from "@/lib/engine/types";
import { clamp } from "@/lib/engine/text";

/** A few words of a spoken line, and when they are on screen. */
interface Caption {
  text: string;
  start: number;
  end: number;
}

const MAX_WORDS = 6;
const MAX_CHARS = 30;

/**
 * Breaks a spoken line into captions the way auto-captions do: a few words at a
 * time, ending on a pause where there is one. Each stays up for as long as its
 * share of the words takes to say. A [gap] is one word, so it is never split.
 */
export function captionsFor(beat: Pick<ReelBeat, "spoken" | "start" | "end">): Caption[] {
  const tokens = beat.spoken.match(/\[[^\]\n]*\]\S*|\S+/g) ?? [];
  const groups: string[][] = [];
  let group: string[] = [];
  for (const token of tokens) {
    const isFull = group.length >= MAX_WORDS || [...group, token].join(" ").length > MAX_CHARS;
    if (group.length > 0 && isFull) {
      groups.push(group);
      group = [];
    }
    group.push(token);
    if (/[.!?…:;]["'”’)]*$/.test(token) || (group.length > 2 && /,$/.test(token))) {
      groups.push(group);
      group = [];
    }
  }
  if (group.length > 0) groups.push(group);

  const secondsPerWord = (beat.end - beat.start) / Math.max(1, tokens.length);
  let spokenSoFar = 0;
  return groups.map((words) => {
    const start = beat.start + spokenSoFar * secondsPerWord;
    spokenSoFar += words.length;
    return { text: words.join(" "), start, end: beat.start + spokenSoFar * secondsPerWord };
  });
}

/** The last item that has started by `time`. */
export function indexAt(items: readonly { start: number }[], time: number): number {
  const next = items.findIndex((item) => item.start > time + 0.001);
  return clamp((next === -1 ? items.length : next) - 1, 0, Math.max(0, items.length - 1));
}
