import type { Message, SimTime } from "@/lib/sim/types";
import { beatsOf, lengthOf, schedule } from "./beats";
import { notable } from "./outcome";
import type { Story } from "./story";
import type { Happening } from "./trace";

/*
 * A shared conversation as a thread that fills in while someone watches. Where a
 * clip picks messages for a poster, this shows all of them, the way they looked
 * on the sender's screen.
 */

export type Frame = {
  /** Seconds from the start. */
  at: number;
  messages: Message[];
  typing: boolean;
  /** The time on the phone's clock, and what "today" means on the cards. */
  now: SimTime;
};

/** Seconds. Past this it plays faster, because nobody waits longer for someone else's texts. */
const LONGEST = 9;
/** Any faster than this and it's only a blur. */
const FASTEST = 0.6;
/** A look at the empty thread before the first text arrives. */
const BREATH = 0.6;

/**
 * Where to start watching. A long conversation opens with most of it already
 * there and plays from the last errand that got something done.
 */
function startOf({ exchanges, turns }: Story, said: ReadonlySet<string>): number {
  if (lengthOf(beatsOf(turns, (id) => said.has(id)).beats) * FASTEST <= LONGEST) return 0;
  const last = exchanges.findLast((e) => notable(e, turns)) ?? exchanges[exchanges.length - 1];
  return turns.findIndex((t) => t.index === last.own[0]);
}

/** A memory opens the companion when it's tapped, and this one isn't the reader's. */
const readOnly = (message: Message): Message => (message.kind === "marker" && message.itemId ? { ...message, itemId: undefined } : message);

function apply(messages: Message[], h: Happening): Message[] {
  if (h.do === "add") return [...messages, readOnly(h.message)];
  return messages.map((m) => {
    if (m.id !== h.id) return m;
    if (h.do === "react") return { ...m, tapback: h.tapback };
    return m.kind === "card" ? { ...m, card: h.card, rev: m.rev + 1 } : m;
  });
}

/** Every state the thread goes through. The last one is the conversation as it ended. */
export function replayOf(story: Story): Frame[] {
  const said = new Set(story.messages.map((m) => m.message.id));
  const turns = story.turns.slice(startOf(story, said));
  const { before } = turns[0];
  const last = turns[turns.length - 1].after;
  // The day it happened, then what was said. The greeting everyone gets is left out.
  const day = last.messages[0].id;
  const shown = (messages: Message[]) => messages.filter((m) => m.id === day || said.has(m.id)).map(readOnly);

  const { beats } = beatsOf(turns, (id) => said.has(id));
  const times = schedule(beats, BREATH, Math.min(1, LONGEST / Math.max(0.01, lengthOf(beats))));

  let messages = shown(before.messages);
  let now = before.now;
  const frames: Frame[] = [{ at: 0, messages, typing: false, now }];
  beats.forEach(({ turn, happening }, i) => {
    const { at, dots } = times[i];
    if (dots !== undefined) frames.push({ at: dots, messages, typing: true, now });
    messages = apply(messages, happening);
    now = turn.after.now;
    frames.push({ at, messages, typing: false, now });
  });
  frames[frames.length - 1] = { ...frames[frames.length - 1], messages: shown(last.messages) };
  return frames;
}
