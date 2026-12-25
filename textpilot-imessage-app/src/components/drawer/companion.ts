import { create } from "zustand";
import { isWideScreen } from "@/lib/sim/page";
import { useSim, type DrawerSection, type SimState } from "@/lib/sim/store";
import type { World } from "@/lib/sim/types";
import { used } from "./used";

/*
 * What has landed and hasn't been looked at yet. The engine has no idea who is
 * looking; this does. While the companion is away the list is the count on its
 * button. Once it's out, the spotlight works through the list a row at a time.
 */

export type Part = "title" | "when" | "detail";

export type Landing = {
  id: string;
  key: string;
  section: DrawerSection;
  /** `back` is something undone. `gone` was taken out by a text, so there's no row left to light. */
  kind: "new" | "changed" | "back" | "gone";
  /** What the row says, for the note at the edge. */
  title: string;
  /** Which of the row's lines changed. */
  parts: Part[];
};

type CompanionState = {
  /** Oldest first. */
  landed: Landing[];
  /** Memories the latest reply leaned on, until they've been pointed out. */
  leaned: string[];
  /**
   * Goes up when everything is swapped at once: the visitor's real date, a
   * thread brought back after a reload, starting over. None of that is news.
   */
  epoch: number;
  /** The row that's open. One at a time. */
  open: string | null;
  /** The visitor has looked at this one. */
  seen: (id: string) => void;
  /** This one has been pointed out. */
  pointed: (id: string) => void;
  setOpen: (id: string | null) => void;
};

export const useCompanion = create<CompanionState>()((set) => ({
  landed: [],
  leaned: [],
  epoch: 0,
  open: null,
  seen: (id) => set((s) => ({ landed: s.landed.filter((l) => l.id !== id) })),
  pointed: (id) => set((s) => ({ leaned: s.leaned.filter((x) => x !== id) })),
  setOpen: (open) => set({ open }),
}));

export const companion = () => useCompanion.getState();

/* ------------------------------------------------------------ what changed */

type Line = { id: string; key: string; rev: number; section: DrawerSection; title: string } & Record<Part, string>;

/** Every row as it reads, so two worlds can be compared line by line. */
const lines = (w: World): Line[] => [
  ...w.memories.map((m) => ({ id: m.id, key: m.key, rev: m.rev, section: "memory" as const, title: m.text, when: "", detail: "" })),
  ...w.nudges
    .filter((n) => n.status !== "cancelled")
    .map((n) => ({
      id: n.id, key: n.key, rev: n.rev, section: "nudges" as const,
      title: n.title, when: `${n.at} ${n.repeat} ${n.trigger}`, detail: n.detail ?? "",
    })),
  ...w.events
    .filter((e) => e.status !== "cancelled")
    .map((e) => ({ id: e.id, key: e.key, rev: e.rev, section: "calendar" as const, title: e.title, when: `${e.start} ${e.end} ${e.repeat}`, detail: "" })),
  ...w.tasks.map((t) => ({ id: t.id, key: t.key, rev: t.rev, section: "tasks" as const, title: t.title, when: `${t.due}`, detail: "" })),
];

const PARTS: readonly Part[] = ["title", "when", "detail"];

/** What a reply did, in the order the companion lists it. */
export function compare(before: World, after: World): Landing[] {
  if (before.memories === after.memories && before.nudges === after.nudges && before.events === after.events && before.tasks === after.tasks) return [];
  const old = new Map(lines(before).map((l) => [l.id, l]));
  const found: Landing[] = [];
  for (const line of lines(after)) {
    const { id, key, section, title } = line;
    const was = old.get(id);
    old.delete(id);
    if (!was) found.push({ id, key, section, title, kind: "new", parts: line.detail ? [...PARTS] : ["title", "when"] });
    else if (was.rev !== line.rev) {
      const parts = PARTS.filter((p) => was[p] !== line[p]);
      found.push({ id, key, section, title, kind: "changed", parts: parts.length ? parts : ["title"] });
    }
  }
  for (const { id, key, section, title } of old.values()) found.push({ id, key, section, title, kind: "gone", parts: [] });
  return found;
}

/** Adds to what's waiting to be seen. Something that changes twice is still one thing. */
export function pile(waiting: Landing[], found: Landing[]): Landing[] {
  let all = waiting;
  for (const l of found) {
    const earlier = all.find((x) => x.id === l.id);
    all = all.filter((x) => x.id !== l.id);
    // Came and went before anyone looked.
    if (l.kind === "gone" && earlier?.kind === "new") continue;
    all = [...all, earlier && l.kind === "changed" ? { ...l, kind: earlier.kind, parts: PARTS.filter((p) => l.parts.includes(p) || earlier.parts.includes(p)) } : l];
  }
  return all;
}

/* ----------------------------------------------------------------- looking */

/** Some companion is out where the visitor can see it. */
export const isOut = (s: SimState) => s.drawer.open || (s.tray && s.phoneInView && isWideScreen());

const isNews = (l: Landing) => l.kind === "new" || l.kind === "changed";

/** How many things have landed since the companion was last out. */
export function useNewCount(): number {
  const out = useSim(isOut);
  const count = useCompanion((s) => s.landed.filter(isNews).length);
  return out ? 0 : count;
}

const BY_HAND = new Set(["task", "nudge", "forget", "react"]);
/** The world just before the last tap. Undo puts back exactly this one. */
let beforeTap: World | undefined;

useSim.subscribe((s, p) => {
  const { world } = s;
  const was = p.world;

  if (s.ready !== p.ready || (was.log.length > 0 && world.log.length === 0 && world !== beforeTap)) {
    beforeTap = undefined;
    useCompanion.setState((c) => ({ landed: [], leaned: [], epoch: c.epoch + 1, open: null }));
    return;
  }

  const out = isOut(s);
  if (!out && isOut(p)) useCompanion.setState({ landed: [] });
  if ((p.tray && !s.tray) || (p.drawer.open && !s.drawer.open)) useCompanion.setState({ open: null });
  if (world === was || !s.ready) return;

  const { leaned } = companion();
  const still = world.turn === was.turn ? leaned : [];
  const more = world.messages.slice(was.messages.length).flatMap((m) => used(world, m).map((x) => x.id));
  if (more.length || still.length < leaned.length) useCompanion.setState({ leaned: [...new Set([...still, ...more])] });

  const found = compare(was, world);
  if (world.log.length > was.log.length && BY_HAND.has(world.log.at(-1)!.t)) {
    // The visitor did this one and saw it happen.
    beforeTap = was;
    const gone = new Set(found.filter((l) => l.kind === "gone").map((l) => l.id));
    if (companion().landed.some((l) => gone.has(l.id))) useCompanion.setState((c) => ({ landed: c.landed.filter((l) => !gone.has(l.id)) }));
    return;
  }

  const undone = world === beforeTap;
  const news = found
    .filter((l) => l.kind !== "gone" || out)
    .map((l) => (undone && l.kind === "new" ? { ...l, kind: "back" as const } : l));
  if (news.length) useCompanion.setState((c) => ({ landed: pile(c.landed, news) }));
});
