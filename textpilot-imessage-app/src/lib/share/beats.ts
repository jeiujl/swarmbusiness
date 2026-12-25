import { clamp } from "./ease";
import type { Happening, Turn } from "./trace";

/*
 * The rhythm of a conversation being played back: what happens, how long to
 * leave before it, how long the dots are up. Clips and shared pages both keep
 * this time, in seconds.
 */

export type Beat = {
  turn: Turn;
  happening: Happening;
  /** Quiet before it. */
  wait: number;
  /** How long the dots are up first. Not set for things that don't start as dots. */
  dots?: number;
};

export const countWords = (text: string) => text.split(/\s+/).length;

/** Long enough to read at a glance, short enough to keep up. */
const reading = (text: string) => clamp(0.25 + countWords(text) * 0.12, 0.5, 1.7);
const typing = (length: number) => clamp(0.45 + length * 0.005, 0.5, 0.95);

/** Everything that happens to the messages that are shown, and the pause the last of it needs. */
export function beatsOf(turns: Turn[], shown: (id: string) => boolean): { beats: Beat[]; pause: number } {
  const beats: Beat[] = [];
  let pause = 0;
  const add = (turn: Turn, happening: Happening, wait: number, next: number, dots?: number) => {
    beats.push({ turn, happening, wait: beats.length ? wait : 0, dots });
    pause = next;
  };
  for (const turn of turns) {
    for (const h of turn.happenings) {
      if (!shown(h.do === "add" ? h.message.id : h.id)) continue;
      if (h.do === "change") add(turn, h, pause, 0.95);
      else if (h.do === "react") add(turn, h, Math.min(pause, 0.6), 0.5);
      else if (h.message.kind === "marker") add(turn, h, pause, 0.8);
      else if (h.message.from === "me") add(turn, h, pause + 0.2, 0.45);
      else if (h.message.kind === "text") add(turn, h, pause, reading(h.message.text), typing(h.message.text.length));
      else add(turn, h, pause, 1.2, 0.6);
    }
  }
  return { beats, pause };
}

/** How long it all takes at its own speed. */
export const lengthOf = (beats: Beat[]) => beats.reduce((sum, b) => sum + b.wait + (b.dots ?? 0), 0);

/** The second each beat lands, and the second its dots come up. A `pace` under 1 plays it faster. */
export function schedule(beats: Beat[], start: number, pace = 1): { at: number; dots?: number }[] {
  let clock = start;
  return beats.map((beat) => {
    const dots = clock + beat.wait * pace;
    clock = dots + (beat.dots ?? 0) * pace;
    return beat.dots === undefined ? { at: clock } : { at: clock, dots };
  });
}
