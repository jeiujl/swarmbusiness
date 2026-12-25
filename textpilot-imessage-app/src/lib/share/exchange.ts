import type { Ask, Input, SimTime, World } from "@/lib/sim/types";
import { createWorld } from "@/lib/sim/world";
import { step } from "@/lib/sim/simulate";
import { trace, traceTurn, type Happening, type Turn } from "./trace";

/*
 * A thread is a run of separate errands. This works out where each one starts
 * and ends, and what it leans on, by replaying texts on their own and seeing
 * whether the replies still come out the same.
 */

export type Exchange = {
  /** Positions in the log of its texts, of tapbacks on its messages, and of any reminder that came due. */
  own: number[];
  /** Earlier inputs its replies depend on, such as something TextPilot was told to remember. */
  needs: number[];
};

/**
 * What a turn says, for comparing two replays. Leaves out ids, and the time stamp
 * that opens a text sent after a long pause: that is about the gap, not the text.
 */
const gist = (list: Happening[]) =>
  JSON.stringify(
    list.slice(Math.max(0, list.findIndex((h) => h.do === "add" && h.message.from === "me"))).map((h) => {
      if (h.do === "change") return [h.do, h.card];
      if (h.do === "react") return [h.do, h.tapback];
      const m = h.message;
      if (m.kind === "card") return [m.from, m.card];
      return m.kind === "photo" ? [m.from, m.photo] : [m.from, m.text];
    }),
  );

const replay = (base: SimTime, inputs: Input[], at: number[]): World => at.reduce((w, i) => step(w, inputs[i]), createWorld(base));

const inOrder = (...lists: number[][]) => [...new Set(lists.flat())].sort((a, b) => a - b);

/** Everything needed to replay these exchanges, in order. */
export const inputsOf = (list: Exchange[]) => inOrder(...list.flatMap((e) => [e.own, e.needs]));

const openAsks = (w: World): Ask[] => (w.ask ? [w.ask, ...w.parked] : w.parked);

export function exchangesOf(base: SimTime, inputs: Input[], turns: Turn[] = trace(base, inputs)): Exchange[] {
  const list: Exchange[] = [];
  /** Which exchange asked each open question, and which one each card belongs to. */
  const asked = new Map<Ask, Exchange>();
  const cards = new Map<string, Exchange>();
  const said = new Map<string, Exchange>();

  /** Would this turn read the same if only these inputs came before it? */
  const holds = (turn: Turn, before: number[]) => gist(traceTurn(replay(base, inputs, before), turn.input).happenings) === gist(turn.happenings);

  /** What a turn leans on beyond these: start from everything before it and take away what makes no difference, in big pieces first. */
  function leansOn(turn: Turn, own: number[]): number[] {
    let keep = inputs.map((_, i) => i).filter((i) => i < turn.index);
    for (let size = Math.ceil(keep.length / 2); size >= 1; size = size > 1 ? Math.ceil(size / 2) : 0) {
      for (let at = 0; at < keep.length; ) {
        const piece = keep.slice(at, at + size).filter((i) => !own.includes(i));
        const without = keep.filter((i) => !piece.includes(i));
        if (piece.length && holds(turn, without)) keep = without;
        else at += size;
      }
    }
    return keep.filter((i) => !own.includes(i));
  }

  /** The exchange this turn picks up again: it answered its question, or changed its card. */
  function continued(turn: Turn): Exchange | undefined {
    const still = new Set(openAsks(turn.after));
    const answered = openAsks(turn.before).find((a) => !still.has(a));
    if (answered) return asked.get(answered);
    for (const h of turn.happenings) {
      const owner = h.do === "change" ? cards.get(h.id) : undefined;
      if (owner) return owner;
    }
    return undefined;
  }

  for (const turn of turns) {
    if (turn.input.t === "react") said.get(turn.input.messageId)?.own.push(turn.index);
    if (turn.input.t !== "text" && turn.input.t !== "fire") continue;
    let home: Exchange | undefined;
    if (!holds(turn, [])) {
      home = continued(turn);
      // With no question or card to go by, a text that means nothing on its own follows up whatever makes sense of it.
      const lost = turn.input.t === "fire" || traceTurn(createWorld(base), turn.input).steps.some((s) => s.do === "unsure");
      if (!home && lost) home = [...list].reverse().find((e) => holds(turn, inputsOf([e])));
    }
    if (!home) {
      home = { own: [], needs: [] };
      list.push(home);
    }
    if (!holds(turn, inputsOf([home]))) home.needs = inOrder(home.needs, leansOn(turn, home.own));
    home.own.push(turn.index);
    for (const a of openAsks(turn.after)) if (!asked.has(a)) asked.set(a, home);
    for (const h of turn.happenings) {
      if (h.do !== "add") continue;
      said.set(h.message.id, home);
      if (h.message.kind === "card") cards.set(h.message.id, home);
    }
  }
  return list;
}
