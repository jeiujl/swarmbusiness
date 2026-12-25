import { capitalize } from "../../text";
import type { VoiceProfile } from "../../types";
import { toneOf } from "../../voice-kit";

/**
 * How a creator types back to people. It comes from the tone sliders, so moving
 * one changes the replies too.
 *
 * - `dry`: raises an eyebrow and lands it short
 * - `brisk`: orders and fragments
 * - `chatty`: warm, loose, a bit breathless
 * - `formal`: whole sentences with nothing shortened
 * - `plain`: friendly and neutral, for a voice there isn't enough of to imitate
 */
export type Manner = "dry" | "brisk" | "chatty" | "formal" | "plain";

export function mannerOf(voice: VoiceProfile): Manner {
  const tone = {
    casual: toneOf(voice, "casual"),
    playful: toneOf(voice, "playful"),
    blunt: toneOf(voice, "blunt"),
    skeptical: toneOf(voice, "skeptical"),
    punchy: toneOf(voice, "punchy"),
  };
  if (tone.casual < 35) return "formal";
  const setByHand = voice.tone.some((axis) => axis.overridden);
  if (voice.confidence.level === "low" && voice.phrases.length === 0 && !setByHand) return "plain";
  if (tone.blunt >= 62 && tone.blunt > tone.skeptical) return "brisk";
  if (tone.skeptical >= 58) return "dry";
  if (tone.playful >= 55) return tone.punchy >= 72 ? "dry" : "chatty";
  return "plain";
}

/* ---------------------------- Lines with gaps -------------------------- */

/**
 * Hand-written replies, one list per manner, best first. `{gaps}` are filled
 * with something the person said, and a line whose gap can't be filled is
 * skipped rather than printed half empty.
 */
export type Lines = Readonly<Record<Manner, readonly string[]>>;

export type Details = Readonly<Record<string, string | null | undefined>>;

const GAP = /\{(\w+)\}/g;

export function fillLine(line: string, details: Details): string | null {
  let filled = "";
  let from = 0;
  for (const match of line.matchAll(GAP)) {
    const value = details[match[1]!];
    if (!value) return null;
    filled += line.slice(from, match.index);
    filled += /(?:^|[.!?]["']? )$/.test(filled) ? capitalize(value) : value;
    from = match.index + match[0].length;
  }
  return filled + line.slice(from);
}

export function fillLines(lines: readonly string[], details: Details): string[] {
  return lines.flatMap((line) => fillLine(line, details) ?? []);
}

/** Close enough in tone to borrow a second version from. A formal voice borrows from nobody. */
const NEAREST: Readonly<Record<Manner, Manner | null>> = {
  dry: "brisk",
  brisk: "dry",
  chatty: "plain",
  formal: null,
  plain: null,
};

/** Everything a creator could say to one person. */
export interface Pool {
  /** In their own manner, best first. */
  own: string[];
  /** From the manner next door, for the second version. */
  spare: string[];
  /** The part that has to stay the same in every version, because it's the answer. */
  fact?: string;
}

/** Details that are worded differently in each manner can be given as a function. */
export function poolOf(manner: Manner, details: Details | ((manner: Manner) => Details), ...banks: readonly Lines[]): Pool {
  const nearest = NEAREST[manner];
  const from = (who: Manner) => {
    const said = typeof details === "function" ? details(who) : details;
    return banks.flatMap((lines) => fillLines(lines[who], said));
  };
  return { own: from(manner), spare: nearest ? from(nearest) : [] };
}
