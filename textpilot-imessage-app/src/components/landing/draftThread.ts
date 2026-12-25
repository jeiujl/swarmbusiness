import { create } from "zustand";
import { plan } from "@/lib/sim/brain";
import { FALLBACK_BASE } from "@/lib/sim/clock";
import { step } from "@/lib/sim/simulate";
import type { OutboundCard, Step, World } from "@/lib/sim/types";
import { applyStep, createWorld, markRead, receive } from "@/lib/sim/world";

/*
 * One draft, in a thread of its own. It runs on the same engine as the phone,
 * but nothing said here reaches the visitor's own conversation.
 */

const OPENING = step(createWorld(FALLBACK_BASE), { t: "text", text: "Tell Sam I’m running late. Start without me" });

/** The greeting belongs to the live thread. This one starts with the text. */
const FIRST = OPENING.messages.findIndex((m) => m.from === "me");

/** The beat before each step, a little quicker than the real thread. */
const pause = (s: Step) => (s.do === "wait" ? s.ms : s.do === "say" ? 760 : s.do === "patch" ? 260 : 0);
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

let run = 0;

type Rehearsal = {
  world: World;
  typing: boolean;
  /** From an answer until everything it set off has been said. */
  busy: boolean;
  say: (text: string) => Promise<void>;
  again: () => void;
};

export const useRehearsal = create<Rehearsal>()((set, get) => ({
  world: OPENING,
  typing: false,
  busy: false,

  say: async (text) => {
    const mine = ++run;
    const sent = receive(get().world, text);
    set({ world: sent, busy: true });
    // It's read once it has landed, not while it's still on its way up.
    await sleep(520);
    if (mine !== run) return;
    set({ world: markRead(sent) });
    for (const s of plan(sent, text)) {
      if (s.do === "say") set({ typing: true });
      await sleep(pause(s));
      if (mine !== run) return;
      set((r) => ({ world: applyStep(r.world, s), typing: false }));
    }
    set({ busy: false });
  },

  again: () => {
    run += 1;
    set({ world: OPENING, typing: false, busy: false });
  },
}));

export const conversation = (w: World) => w.messages.slice(FIRST);

/** The message to Sam, as it stands. */
export function draft(w: World): OutboundCard {
  const m = w.messages.findLast((x) => x.kind === "card" && x.card.kind === "outbound");
  return (m as { card: OutboundCard }).card;
}

/** The visitor has said yes or no. */
export const decided = (w: World) => draft(w).state !== "draft";
