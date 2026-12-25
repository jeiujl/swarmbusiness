import { plural } from "@/lib/sim/kit";
import type { Card, Message, SimTime, Tapback } from "@/lib/sim/types";
import { beatsOf, countWords, lengthOf, schedule } from "./beats";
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
/** Whatever opens the clip has landed before it starts, so its first frame works as a cover. */
const EARLY = -0.3;
/** How long someone has to read that, before anything follows it. */
const OPENING = 1.25;

/** Splits "2 texts. Dinner for four, booked." after its first sentence. A lone sentence goes on top. */
export function splitLine(line: string): [string, string] {
  const text = line.trim().replace(/\s+/g, " ");
  const end = /^.*?[.!?](?= )/.exec(text)?.[0];
  return end ? [end, text.slice(end.length).trim()] : [text, ""];
}

function bodyOf(message: Message, at: number): Body {
  switch (message.kind) {
    case "text":
      return { kind: "text", text: message.text };
    case "photo":
      return { kind: "photo", photo: message.photo };
    case "card":
      return { kind: "card", states: [{ at, card: message.card }] };
    case "marker":
      return { kind: "note", tone: message.tone, text: message.text };
  }
}

export function sceneOf(story: Story, pick: Pick, options: { line: string; link: string; sample?: boolean }): Scene {
  const own = new Set(exchangesIn(story, pick).flatMap((e) => e.own));
  const turns = story.turns.filter((t) => own.has(t.index));
  const { beats, pause: last } = beatsOf(turns, (id) => pick.has(id));
  const reading = OPENING - EARLY;
  if (beats[0]) beats[0].dots = undefined;
  if (beats[1]) beats[1].wait = Math.max(beats[1].wait, reading);
  const pause = beats[1] ? last : Math.max(last, reading);

  const [first, rest] = splitLine(options.line);
  const close = 0.35 + (rest ? 0.07 * countWords(rest) + 0.5 : 0);
  // A long exchange plays faster rather than longer.
  const room = LONGEST - HOLD - close - EARLY;
  const pace = Math.min(1, room / Math.max(0.01, lengthOf(beats) + pause));
  const times = schedule(beats, EARLY, pace);

  const items = new Map<string, Item>();
  const counts: Scene["head"] = [];
  const sent = turns.filter((t) => t.input.t === "text").map((t) => t.index);
  beats.forEach(({ turn, happening: h }, i) => {
    const { at, dots } = times[i];
    if (h.do === "add") {
      const { message } = h;
      const mine = message.from === "me" && message.kind !== "marker";
      items.set(message.id, { id: message.id, from: mine ? "me" : "pilot", at, dots, body: bodyOf(message, at) });
      if (mine) counts.push({ at, text: `${plural(sent.filter((index) => index <= turn.index).length, "text")}.` });
      return;
    }
    const item = items.get(h.id);
    if (!item) return;
    if (h.do === "react") item.tapback = h.tapback && { at, tapback: h.tapback };
    else if (item.body.kind === "card") item.body.states.push({ at, card: h.card });
  });

  const tailAt = (times.at(-1)?.at ?? EARLY) + pause * pace;
  const settled = tailAt + close;
  // Count up only when the number on the poster is the number that was sent.
  const counting = counts.length > 0 && first === `${plural(sent.length, "text")}.`;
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
