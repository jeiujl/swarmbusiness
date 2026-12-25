import { plural } from "@/lib/sim/kit";
import type { Card, SimTime, Tapback } from "@/lib/sim/types";
import { clamp } from "./ease";
import { exchangesIn, type Pick, type Story } from "./story";

/*
 * One conversation, cut for a poster: which messages are on it and the second
 * each thing happens. Layout and drawing never look back at the simulator.
 */

export type Body =
  | { kind: "text"; text: string }
  | { kind: "photo"; photo: "receipt" | "doorstep" }
  | { kind: "note"; tone: "time" | "memory"; text: string }
  /** Every state the card goes through. The first is the one it arrives in. */
  | { kind: "card"; states: { at: number; card: Card }[] };

export type Item = {
  id: string;
  from: "me" | "pilot";
  /** When it lands, in seconds. */
  at: number;
  /** When the dots before it come up. */
  dots?: number;
  body: Body;
  tapback?: { at: number; tapback: Tapback };
};

export type Scene = {
  items: Item[];
  /** What "today" means on the cards. */
  now: SimTime;
  /** The first sentence, above the thread. Counts up when it's a count. */
  head: { at: number; text: string }[];
  /** The rest of the line, below it. */
  tail: { at: number; text: string };
  /** When the last thing has happened. The still is drawn from here on. */
  rest: number;
  length: number;
  /** Where people can try it: "textpilot.app/r/otter4729". */
  link: string;
  sample: boolean;
};

/** Seconds. */
export const LONGEST = 12;
const HOLD = 2.4;
/** The opening text has landed before the clip starts, so its first frame works as a cover. */
const EARLY = -0.3;
const OPENING = 1.25;

const words = (text: string) => text.split(/\s+/).length;
/** Long enough to read at a glance, short enough to keep up. */
const reading = (text: string) => clamp(0.25 + words(text) * 0.12, 0.5, 1.7);
const typing = (length: number) => clamp(0.45 + length * 0.005, 0.5, 0.95);

/** Splits "2 texts. Dinner for four, booked." after its first sentence. A lone sentence goes on top. */
export function splitLine(line: string): [string, string] {
  const text = line.trim().replace(/\s+/g, " ");
  const end = /^.*?[.!?](?= )/.exec(text)?.[0];
  return end ? [end, text.slice(end.length).trim()] : [text, ""];
}

type Beat = { wait: number; dots?: number; land: (at: number, dots?: number) => void };

export function sceneOf(story: Story, pick: Pick, options: { line: string; link: string; sample?: boolean }): Scene {
  const chosen = exchangesIn(story, pick);
  const own = new Set(chosen.flatMap((e) => e.own));
  const turns = story.turns.filter((t) => own.has(t.index));
  const items = new Map<string, Item>();
  const beats: Beat[] = [];
  const counts: Scene["head"] = [];
  let sent = 0;
  /** How long the thing before needs before the next one may start. */
  let pause = 0;

  const add = (item: Item, wait: number, dots?: number) => {
    items.set(item.id, item);
    beats.push({
      wait,
      dots,
      land(at, from) {
        item.at = at;
        item.dots = from;
        if (item.body.kind === "card") item.body.states[0].at = at;
      },
    });
  };

  for (const turn of turns) {
    if (turn.input.t === "text") sent++;
    for (const h of turn.happenings) {
      if (h.do === "add") {
        const m = h.message;
        if (!pick.has(m.id)) continue;
        const id = m.id;
        const wait = beats.length ? pause : 0;
        if (m.kind === "marker") {
          add({ id, from: "pilot", at: 0, body: { kind: "note", tone: m.tone, text: m.text } }, wait);
          pause = 0.8;
        } else if (m.from === "me") {
          const count = sent;
          add({ id, from: "me", at: 0, body: m.kind === "text" ? { kind: "text", text: m.text } : { kind: "photo", photo: m.kind === "photo" ? m.photo : "receipt" } }, wait + (beats.length ? 0.2 : 0));
          const beat = beats[beats.length - 1];
          const land = beat.land;
          beat.land = (at, from) => {
            land(at, from);
            counts.push({ at, text: `${plural(count, "text")}.` });
          };
          pause = 0.45;
        } else {
          const body: Body =
            m.kind === "card" ? { kind: "card", states: [{ at: 0, card: m.card }] } : m.kind === "photo" ? { kind: "photo", photo: m.photo } : { kind: "text", text: m.text };
          add({ id, from: "pilot", at: 0, body }, wait, m.kind === "text" ? typing(m.text.length) : 0.6);
          pause = m.kind === "text" ? reading(m.text) : 1.2;
        }
        continue;
      }
      const item = items.get(h.id);
      if (!item) continue;
      if (h.do === "change") {
        const { body } = item;
        if (body.kind !== "card") continue;
        const state = { at: 0, card: h.card };
        body.states.push(state);
        beats.push({ wait: pause, land: (at) => void (state.at = at) });
        pause = 0.95;
      } else {
        const { tapback } = h;
        if (!tapback) {
          item.tapback = undefined;
          continue;
        }
        const mark = { at: 0, tapback };
        item.tapback = mark;
        beats.push({ wait: Math.min(pause, 0.6), land: (at) => void (mark.at = at) });
        pause = 0.5;
      }
    }
  }

  // Someone has to be able to read the opening text before anything answers it.
  if (beats.length > 1) beats[1].wait = Math.max(beats[1].wait, OPENING - EARLY);

  const [first, rest] = splitLine(options.line);
  const close = 0.35 + (rest ? 0.07 * words(rest) + 0.5 : 0);
  const natural = beats.reduce((sum, b) => sum + b.wait + (b.dots ?? 0), EARLY) + (beats.length ? pause : 0);
  // A long exchange plays faster rather than longer.
  const room = LONGEST - HOLD - close;
  const pace = Math.min(1, (room - EARLY) / Math.max(0.01, natural - EARLY));

  let clock = EARLY;
  for (const beat of beats) {
    const dots = clock + beat.wait * pace;
    clock = dots + (beat.dots ?? 0) * pace;
    beat.land(clock, beat.dots === undefined ? undefined : dots);
  }
  const tailAt = clock + pause * pace;
  const settled = tailAt + close;

  // Count up only when the number on the poster is the number that was sent.
  const counting = counts.length > 0 && first === `${plural(sent, "text")}.`;
  if (counting) counts[counts.length - 1].text = first;

  return {
    items: [...items.values()],
    now: turns.at(-1)?.after.now ?? story.base,
    head: first ? (counting ? counts : [{ at: EARLY, text: first }]) : [],
    tail: { at: tailAt, text: rest },
    rest: settled,
    length: settled + HOLD,
    link: options.link,
    sample: options.sample ?? false,
  };
}
