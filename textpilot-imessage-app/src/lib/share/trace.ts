import { plan } from "@/lib/sim/brain";
import { MINUTE } from "@/lib/sim/clock";
import { step } from "@/lib/sim/simulate";
import { fire } from "@/lib/sim/skills";
import type { Card, Input, Message, SimTime, Step, Tapback, World } from "@/lib/sim/types";
import { applyStep, createWorld, markRead, MAX_TEXT, receive, record } from "@/lib/sim/world";

/*
 * simulate() jumps to the end of a conversation. A clip has to show how it got
 * there, so this replays the same inputs one step at a time and notes what
 * appears on screen. The tests check that both end up in the same world.
 */

export type Happening =
  | { do: "add"; message: Message }
  | { do: "change"; id: string; card: Card }
  | { do: "react"; id: string; tapback: Tapback | undefined };

export type Turn = {
  /** Where the input sits in the log. */
  index: number;
  input: Input;
  steps: Step[];
  happenings: Happening[];
  before: World;
  after: World;
};

/** What a viewer would notice between two moments. */
function notice(before: World, after: World): Happening[] {
  const known = new Map(before.messages.map((m) => [m.id, m]));
  return after.messages.flatMap((m): Happening[] => {
    const old = known.get(m.id);
    if (old === m) return [];
    if (!old) return [{ do: "add", message: m }];
    const seen: Happening[] = [];
    if (m.kind === "card" && old.kind === "card" && m.rev !== old.rev) seen.push({ do: "change", id: m.id, card: m.card });
    if (m.tapback !== old.tapback) seen.push({ do: "react", id: m.id, tapback: m.tapback });
    return seen;
  });
}

export function traceTurn(before: World, input: Input, index = 0): Turn {
  let world: World;
  let steps: Step[];
  if (input.t === "text") {
    const now = input.m === undefined ? before.now : Math.max(before.now, before.base + input.m * MINUTE);
    world = markRead(receive({ ...before, now }, input.text, input.scenario, input.auto));
    steps = input.answer ?? plan(world, input.text.slice(0, MAX_TEXT), input.scenario);
  } else if (input.t === "fire") {
    const now = Math.max(before.now, before.base + input.m * MINUTE);
    world = record({ ...before, now, turn: before.turn + 1 }, input);
    steps = fire({ ...before, now }, input.key);
  } else {
    world = step(before, input);
    steps = [];
  }

  const happenings = notice(before, world);
  for (const s of steps) {
    const next = applyStep(world, s);
    happenings.push(...notice(world, next));
    world = next;
  }
  return { index, input, steps, happenings, before, after: world };
}

export function trace(base: SimTime, inputs: Input[]): Turn[] {
  let world = createWorld(base);
  return inputs.map((input, i) => {
    const turn = traceTurn(world, input, i);
    world = turn.after;
    return turn;
  });
}
