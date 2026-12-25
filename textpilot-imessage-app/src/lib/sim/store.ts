import { create } from "zustand";
import { askModel } from "@/lib/agent/ask";
import { plan } from "./brain";
import { baseFor, FALLBACK_BASE, MINUTE } from "./clock";
import { SCENARIOS } from "./data";
import { nextUp, offer, say } from "./kit";
import { answered, applyAll, correct, CORRECTION, note, simulate, tap } from "./simulate";
import { fire } from "./skills";
import type { Effect, Input, Outcome, ScenarioId, SimTime, Step, Tapback, World } from "./types";
import { applyStep, createWorld, markRead, MAX_TEXT, receive, record } from "./world";

/*
 * The live conversation. The engine decides what is said; this decides when.
 * One store for the whole page, so the phone, the drawer and the page itself
 * are always looking at the same thing.
 */

/** Where something was on the page, in viewport pixels. */
export type Origin = { x: number; y: number; width: number; height: number };

export type DrawerSection = "memory" | "nudges" | "calendar" | "tasks";

export type SimState = {
  world: World;
  /** False on the server and for the first paint, true once the visitor's own date is in. */
  ready: boolean;
  /** What's in the phone's composer. Shared, so the page can type into it. */
  draft: string;
  /** The draft is being typed by the opening demo or pitch mode, not by the visitor. */
  ghost: boolean;
  /** The three dots are showing. */
  typing: boolean;
  /** A reply is still on its way. */
  busy: boolean;
  /** The visitor has done something themselves. */
  touched: boolean;
  /** The bubble that should fly in from somewhere on the page. */
  launch: { messageId: string; from: Origin } | null;
  /** Full-screen Messages, on phones. */
  immersive: boolean;
  /** The big phone is on screen. While it isn't, the thread follows along in the dock. */
  phoneInView: boolean;
  /** The dock is open as a small thread, rather than a pill. */
  dock: boolean;
  /** The companion beside the big phone, on wide screens. */
  tray: boolean;
  /** The companion as a sheet over the page, everywhere else. */
  drawer: { open: boolean; section: DrawerSection };
  /** Something to scroll to and highlight. `n` goes up so the same target can be asked for twice. */
  focus: { on: "message" | "item"; id: string; n: number } | null;
  /** The last thing removed by a tap, for as long as it can be taken back. */
  undo: { label: string; at: number } | null;

  boot: (options?: { date?: Date; pace?: number }) => void;
  send: (text: string, options?: { from?: Origin; scenario?: ScenarioId; auto?: boolean }) => void;
  play: (id: ScenarioId, from?: Origin) => void;
  /** Types it into the composer letter by letter, then sends it. Resolves false if interrupted. */
  typeAndSend: (text: string, options?: { scenario?: ScenarioId; auto?: boolean }) => Promise<boolean>;
  /** The visitor stepped in: stop anything typing by itself. */
  interrupt: () => void;
  setDraft: (text: string) => void;
  react: (messageId: string, tapback: Tapback | null) => void;
  toggleTask: (key: string) => void;
  forgetMemory: (key: string) => void;
  cancelNudge: (key: string) => void;
  undoLast: () => void;
  reset: () => void;
  setImmersive: (on: boolean) => void;
  setPhoneInView: (on: boolean) => void;
  setDock: (open: boolean) => void;
  /** 1 is natural, 0 is instant. Pitch mode runs a little faster than life. */
  setPace: (pace: number) => void;
  setTray: (open: boolean) => void;
  setDrawer: (open: boolean, section?: DrawerSection) => void;
  focusMessage: (id: string) => void;
  /** Highlights a memory, nudge, event or task. Use `showItem` from page.ts to open the companion as well. */
  focusItem: (id: string) => void;
  clearFocus: () => void;
  /** The flown-in bubble has arrived. */
  clearLaunch: () => void;
};

export const sectionOf = (w: World, itemId: string): DrawerSection =>
  w.memories.some((x) => x.id === itemId) ? "memory" : w.nudges.some((x) => x.id === itemId) ? "nudges" : w.events.some((x) => x.id === itemId) ? "calendar" : "tasks";

/* ------------------------------------------------------------ the runner */

/** 1 is natural, 0 is instant (tests and replays). */
let pace = 1;
/** Bumped to abandon whatever is in flight. */
let run = 0;
/** What's left of the reply being played. */
let pending: Step[] = [];
let unread = false;
let undoWorld: World | null = null;
let clock: ReturnType<typeof setInterval> | undefined;
let lastTick = 0;
/** Real time not yet added to the simulated clock, which only moves in whole minutes. */
let drift = 0;

const sleep = (ms: number) => (pace === 0 ? Promise.resolve() : new Promise<void>((done) => setTimeout(done, ms * pace)));

/** How long the dots show before a message, like someone who types quickly. */
const typingTime = (step: Step) => (step.do === "say" ? Math.min(2100, Math.max(700, 480 + step.text.length * 17)) : 800);

/** The pause before a step that isn't typed. */
function beat(step: Step): number {
  switch (step.do) {
    case "patch":
      return 260;
    case "remember":
      return 420;
    case "nudge":
    case "nudge-status":
    case "event":
    case "event-cancel":
    case "task":
    case "task-done":
    case "forget":
      return 140;
    case "react":
      return 520;
    case "skip":
      return 500;
    case "wait":
      return step.ms;
    case "offer":
      return 240;
    default:
      return 0;
  }
}

/** Puts a waitlist email on the real list. The reply waits for the answer, so it never claims more than happened. */
async function perform(effect: Effect): Promise<Outcome> {
  try {
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: effect.email, source: "chat" }),
    });
    if (!res.ok) return "failed";
    const body = (await res.json()) as { stored?: boolean };
    return body.stored ? "saved" : "demo";
  } catch {
    return "failed";
  }
}

/** The conversation survives a reload, and is gone when the tab closes. Only the visitor's side is kept; the rest is replayed. */
const KEPT = "tp-thread";

function recallThread(base: SimTime): World | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null") as { base: SimTime; log: Input[] } | null;
    return kept && kept.base === base && Array.isArray(kept.log) && kept.log.length ? simulate(base, kept.log) : null;
  } catch {
    return null;
  }
}

function keepThread(w: World) {
  try {
    if (w.log.length) sessionStorage.setItem(KEPT, JSON.stringify({ base: w.base, log: w.log }));
    else sessionStorage.removeItem(KEPT);
  } catch {
    // Storage is off or full. The thread just won't survive a reload.
  }
}

export const useSim = create<SimState>()((set, get) => {
  /** The sign-up answer came back after the reply had already claimed it worked. */
  function amend(outcome: Outcome) {
    const line = CORRECTION[outcome];
    if (line) set((s) => ({ world: note(applyStep(s.world, say(line)), outcome) }));
  }

  /** Finish the current reply at once. Whatever was going to be said still gets said. */
  function flush() {
    run += 1;
    if (!pending.length && !unread) return;
    const rest = pending;
    pending = [];
    for (const step of rest) if (step.do === "effect") void perform(step.effect).then(amend);
    set((s) => ({ world: applyAll(unread ? markRead(s.world) : s.world, rest), typing: false, busy: false }));
    unread = false;
  }

  async function reply(steps: Step[], readAfter: number) {
    const mine = ++run;
    pending = steps;
    set({ busy: true });

    await sleep(readAfter);
    if (mine !== run) return;
    if (unread) {
      unread = false;
      set((s) => ({ world: markRead(s.world) }));
    }

    while (pending.length) {
      const step = pending[0];

      if (step.do === "unsure") {
        // The built-in answer stays in `pending` meanwhile, so a new text can still cut in.
        pending = pending.slice(1);
        const world = get().world;
        const asked = world.messages.findLast((m) => m.from === "me");
        await sleep(220);
        if (mine !== run) return;
        set({ typing: true });
        const answer = asked?.kind === "text" ? await askModel(world, asked.text) : null;
        if (mine !== run) return;
        if (answer) {
          const steps = answer.some((s) => s.do === "offer") ? answer : [...answer, offer(...nextUp(world, null, 3))];
          pending = steps;
          set((s) => ({ world: answered(s.world, steps) }));
        }
        continue;
      }

      const typed = step.do === "say" || step.do === "card" || step.do === "photo";
      if (typed) {
        await sleep(220);
        if (mine !== run) return;
        set({ typing: true });
        await sleep(typingTime(step));
      } else {
        await sleep(beat(step));
      }
      if (mine !== run) return;

      if (step.do === "effect") {
        pending = pending.slice(1);
        const outcome = await perform(step.effect);
        if (mine !== run) return amend(outcome);
        pending = correct(pending, outcome);
        set((s) => ({ world: note(s.world, outcome) }));
        continue;
      }

      pending = pending.slice(1);
      // The dots leave in the same frame the message arrives, so one can turn into the other.
      set((s) => ({ typing: false, world: applyStep(s.world, step) }));
      if (step.do === "skip") await sleep(900);
      if (mine !== run) return;
    }
    set({ busy: false, typing: false });
  }

  /** Move the simulated clock along with the real one, and ring anything that came due. */
  function tick() {
    const real = Date.now();
    drift += Math.max(0, real - lastTick);
    lastTick = real;
    const { busy, world, ghost } = get();
    if (busy || ghost || world.paused) return;

    const due = world.nudges.find((n) => n.status === "scheduled" && n.at !== undefined && n.at <= world.now + drift && !n.seeded);
    if (due) {
      const m = Math.max(0, Math.round((Math.max(world.now, due.at!) - world.base) / MINUTE));
      const input: Input = { t: "fire", key: due.key, m };
      const now = Math.max(world.now, world.base + m * MINUTE);
      drift = Math.max(0, world.now + drift - now);
      const heard = record({ ...world, now, turn: world.turn + 1 }, input);
      set({ world: heard });
      void reply(fire(heard, due.key), 0);
      return;
    }
    const minutes = Math.floor(drift / MINUTE);
    if (minutes > 0) {
      drift -= minutes * MINUTE;
      set({ world: { ...world, now: world.now + minutes * MINUTE } });
    }
  }

  function startClock() {
    if (clock !== undefined || typeof window === "undefined") return;
    lastTick = Date.now();
    clock = setInterval(tick, 1000);
  }

  /** A tap that changes the world without a reply, and can be taken back. */
  function change(input: Parameters<typeof tap>[1], undo?: string) {
    flush();
    const before = get().world;
    undoWorld = undo ? before : null;
    set({ world: tap(before, input), touched: true, undo: undo ? { label: undo, at: before.log.length } : null });
  }

  const start = (base: SimTime) => ({
    world: createWorld(base), draft: "", ghost: false, typing: false, busy: false, launch: null, focus: null, undo: null,
  });

  return {
    ...start(FALLBACK_BASE),
    ready: false,
    touched: false,
    immersive: false,
    phoneInView: false,
    dock: false,
    tray: false,
    drawer: { open: false, section: "memory" },

    boot({ date = new Date(), pace: speed } = {}) {
      if (speed !== undefined) pace = speed;
      startClock();
      if (get().ready) return;
      const base = baseFor(date);
      const kept = recallThread(base);
      set({ ready: true, ...(get().touched ? null : start(base)), ...(kept ? { world: kept, touched: true } : null) });
    },

    send(text, { from, scenario, auto = false } = {}) {
      const clean = text.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
      if (!clean) return;
      flush();
      const world = receive(get().world, clean, scenario, auto);
      const mine = world.messages.findLast((m) => m.from === "me")!;
      unread = true;
      undoWorld = null;
      set((s) => ({ world, draft: "", ghost: false, touched: s.touched || !auto, launch: from ? { messageId: mine.id, from } : null, undo: null }));
      void reply(plan(world, clean, scenario), 460);
    },

    play(id, from) {
      get().send(SCENARIOS[id].text, { scenario: id, from });
    },

    async typeAndSend(text, { scenario, auto = false } = {}) {
      flush();
      const mine = run;
      set({ draft: "", ghost: true });
      for (let i = 1; i <= text.length; i++) {
        // A little uneven, slower after a space, like thumbs.
        await sleep(34 + ((i * 7919) % 41) + (text[i - 2] === " " ? 40 : 0));
        if (mine !== run || !get().ghost) return false;
        set({ draft: text.slice(0, i) });
      }
      await sleep(320);
      if (mine !== run || !get().ghost) return false;
      get().send(text, { scenario, auto });
      return true;
    },

    interrupt() {
      if (get().ghost) set({ ghost: false, draft: "" });
      if (!get().touched) set({ touched: true });
    },

    setDraft(draft) {
      set({ draft: draft.slice(0, MAX_TEXT), ghost: false, touched: true });
    },

    react(messageId, tapback) {
      change({ t: "react", messageId, tapback });
    },

    toggleTask(key) {
      change({ t: "task", key });
    },

    forgetMemory(key) {
      const m = get().world.memories.find((x) => x.key === key);
      if (m) change({ t: "forget", key }, `Forgot “${m.text}”`);
    },

    cancelNudge(key) {
      const n = get().world.nudges.find((x) => x.key === key);
      if (n) change({ t: "nudge", key }, `Cancelled “${n.title}”`);
    },

    undoLast() {
      const { undo, world } = get();
      // Only straight after. Once the conversation has moved on, putting it back would rewrite what came later.
      if (undo && undoWorld && world.log.length === undo.at + 1) set({ world: undoWorld });
      undoWorld = null;
      set({ undo: null });
    },

    reset() {
      run += 1;
      pending = [];
      unread = false;
      drift = 0;
      undoWorld = null;
      set({ ...start(get().world.base), touched: true });
    },

    setImmersive(immersive) {
      set({ immersive });
    },

    setPhoneInView(phoneInView) {
      if (get().phoneInView !== phoneInView) set({ phoneInView, ...(phoneInView ? { dock: false } : null) });
    },

    setDock(dock) {
      set({ dock });
    },

    setPace(next) {
      pace = Math.max(0, next);
    },

    setTray(tray) {
      set({ tray });
    },

    setDrawer(open, section) {
      set((s) => ({ drawer: { open, section: section ?? s.drawer.section } }));
    },

    focusMessage(id) {
      set((s) => ({ focus: { on: "message", id, n: (s.focus?.n ?? 0) + 1 } }));
    },

    focusItem(id) {
      set((s) => ({ drawer: { ...s.drawer, section: sectionOf(s.world, id) }, focus: { on: "item", id, n: (s.focus?.n ?? 0) + 1 } }));
    },

    clearFocus() {
      set({ focus: null });
    },

    clearLaunch() {
      set({ launch: null });
    },
  };
});

let kept: Input[] | undefined;
useSim.subscribe(({ world, ready }) => {
  if (!ready || world.log === kept) return;
  kept = world.log;
  keepThread(world);
});

/** The store, read outside React. */
export const sim = () => useSim.getState();
