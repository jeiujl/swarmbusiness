import { companion, useCompanion, type Landing, type Part } from "./companion";
import { Flow } from "./flow";
import { arrival, mark, type Arrival } from "./ink";
import { isCalm } from "./springs";

/*
 * Shows each thing as it lands. If the row is on screen it's marked there and
 * then. If it isn't and nobody is using the panel, the panel goes to it. If
 * somebody is, it says so at the edge and leaves them be.
 */

export type EdgeNote = {
  id: string;
  title: string;
  /** How many others are waiting too. */
  more: number;
  /** Which way to go for it. Something that was taken out is nowhere to go to. */
  way: "up" | "down" | "gone";
};

/** Hands off this long after the visitor last did something in the panel. */
const IDLE = 4000;
/** Between one mark and the next, when several things land together. */
const BEAT = 170;
/** How long to stay with something before moving on to the next. */
const DWELL = 1100;
/** A new line is marked by its title. The rest of it is there to be read. */
const WHOLE: readonly Part[] = ["title"];

export type Live = {
  /** The panel is coming out, which takes `wait`, or going away. */
  setActive: (on: boolean, wait?: number) => void;
  /** Go to a row, whatever the visitor is doing: they asked. */
  goTo: (id: string, options?: { open?: boolean }) => void;
  goToSection: (name: string) => void;
  stop: () => void;
};

export type Holder = {
  /** How much of the panel is on screen, or will be once it has stopped moving. */
  reach: () => number;
  /** Take up more of the screen, if there's more to take. */
  makeRoom: () => void;
};

export function startLive({ frame, scroller, page, tell, holder }: {
  frame: HTMLElement;
  scroller: HTMLElement;
  page: HTMLElement;
  /** Something landed where the visitor can't see it. */
  tell: (note: EdgeNote | null) => void;
  holder?: Holder;
}): Live {
  let active = false;
  let epoch = companion().epoch;
  let usedAt = -Infinity;
  let nextAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let trip: { frame: number } | null = null;
  const held = new Map<string, Arrival>();
  /** Already mentioned at the edge. The panel doesn't go to these by itself. */
  const mentioned = new Set<string>();
  /** The last thing that was taken out while nobody was looking at it. */
  let parting: EdgeNote | null = null;

  /* ------------------------------------------------------------- where */

  const rowOf = (id: string) => page.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`);
  const ruleOf = (key: string) => page.querySelector<HTMLElement>(`[data-rule="${CSS.escape(key)}"]`);
  const headHeight = () => page.querySelector<HTMLElement>(".drawer-head")!.offsetHeight;
  /** The part of the panel that's on screen, below the heading. */
  function band() {
    const { top, bottom } = scroller.getBoundingClientRect();
    const reach = holder?.reach() ?? Math.min(bottom, innerHeight) - top;
    return { from: headHeight() - 6, to: Math.min(reach, scroller.clientHeight) - 14 };
  }
  function spot(row: HTMLElement) {
    const place = flow.placeOf(row);
    return place && { top: place.top - scroller.scrollTop, bottom: place.top + place.height - scroller.scrollTop };
  }
  function isSeen(row: HTMLElement | null): row is HTMLElement {
    const at = row && spot(row);
    if (!at) return false;
    const { from, to } = band();
    return at.top >= from - 2 && Math.min(at.bottom, at.top + 48) <= to;
  }

  /* -------------------------------------------------------------- going */

  function halt() {
    if (trip) cancelAnimationFrame(trip.frame);
    trip = null;
  }

  /** Scrolls until these rows are in view, wherever they've got to by then. */
  function travel(rows: HTMLElement[], then: () => void, tries = 3) {
    halt();
    let from = scroller.scrollTop;
    const way = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, wayTo(rows))) - from;
    if (isCalm() || !tries || Math.abs(way) < 2) {
      if (Math.abs(way) >= 2) scroller.scrollTop = from + way;
      return then();
    }
    const length = Math.min(760, 360 + Math.abs(way) * 0.45);
    let start: number | undefined;
    let last = from;
    const mine = { frame: 0 };
    trip = mine;
    const go = (now: number) => {
      start ??= now;
      // Something landed further up and the page moved along with it. So does the trip.
      const pushed = scroller.scrollTop - last;
      if (Math.abs(pushed) > 1) from += pushed;
      const t = Math.min(1, (now - start) / length);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      scroller.scrollTop = from + way * eased;
      last = scroller.scrollTop;
      if (t < 1) return void (mine.frame = requestAnimationFrame(go));
      trip = null;
      // Something landed on the way there. Go the rest of it.
      if (rows.every((r) => r.isConnected)) travel(rows, then, tries - 1);
      else then();
    };
    mine.frame = requestAnimationFrame(go);
  }

  /** The least scrolling that brings a row into view, along with whatever landed after it if there's room for both. */
  function wayTo(rows: HTMLElement[]): number {
    const { from, to } = band();
    const places = rows.map((r) => flow.placeOf(r)!);
    let { top } = places[0];
    let bottom = top + places[0].height;
    for (const p of places.slice(1)) {
      const [t, b] = [Math.min(top, p.top), Math.max(bottom, p.top + p.height)];
      if (b - t <= to - from - 24) [top, bottom] = [t, b];
    }
    const now = scroller.scrollTop;
    const margin = 12;
    if (top - margin < now + from) return top - from - margin;
    if (bottom + margin > now + to) return Math.min(bottom + margin - to, top - from - margin);
    return now;
  }

  /* ------------------------------------------------------------ showing */

  function release(id: string) {
    held.get(id)?.play();
    held.delete(id);
  }

  function show(l: Landing, rows: HTMLElement[]) {
    release(l.id);
    // A new line is read before it's marked. One that was there already only needs the mark.
    for (const row of rows) mark(row, l.kind === "changed" ? l.parts : WHOLE, l.kind === "changed" ? 40 : 260);
    mentioned.delete(l.id);
    companion().seen(l.id);
    nextAt = performance.now() + BEAT;
  }

  function again(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(step, Math.max(0, ms));
  }

  function step() {
    clearTimeout(timer);
    if (!active || trip) return;
    const { landed: all, open } = companion();
    for (const l of all) {
      if (l.kind !== "gone" || rowOf(l.id)) continue;
      parting = { id: l.id, title: l.title, more: 0, way: "gone" };
      companion().seen(l.id);
    }
    // React can be a moment behind the store. What isn't on the page yet has its turn when it is.
    const landed = all.filter((l) => l.kind !== "gone" && rowOf(l.id));
    if (!landed.length) return tell(parting);

    const now = performance.now();
    if (now < nextAt) return again(nextAt - now);

    for (const l of landed) {
      const rows = [rowOf(l.id), l.section === "nudges" ? ruleOf(l.key) : null].filter(isSeen);
      if (!rows.length) continue;
      show(l, rows);
      return again(BEAT);
    }

    const away = landed.filter((l) => !mentioned.has(l.id));
    if (away.length && now - usedAt > IDLE && open === null) {
      const stay = nextAt - BEAT + DWELL - now;
      if (nextAt > 0 && stay > 0) return again(stay);
      const rows = away.map((l) => rowOf(l.id)!);
      mentioned.add(away[0].id);
      holder?.makeRoom();
      return travel(rows, step);
    }
    for (const l of landed) {
      mentioned.add(l.id);
      release(l.id);
    }
    const last = landed.at(-1)!;
    parting = null;
    tell({ id: last.id, title: last.title, more: landed.length - 1, way: spot(rowOf(last.id)!)!.top < 0 ? "up" : "down" });
  }

  /* ----------------------------------------------------------- noticing */

  const flow = new Flow(scroller, page, {
    quiet() {
      const { epoch: is } = companion();
      const swapped = is !== epoch;
      epoch = is;
      return swapped || !active || document.hidden;
    },
    settled(arrived, left) {
      if (!active) return;
      for (const id of left) if (companion().landed.some((l) => l.id === id)) companion().seen(id);
      for (const el of arrived) {
        const coming = arrival(el);
        const id = el.dataset.itemId;
        // Still out of sight. It comes in when somebody can see it.
        if (id && !isSeen(el) && companion().landed.some((l) => l.id === id)) held.set(id, coming);
        else coming.play();
      }
      step();
    },
  });

  const used = () => {
    usedAt = performance.now();
    if (!trip) return;
    halt();
    again(0);
  };
  /** Moving the pointer over it is only a sign of reading. */
  const hovered = () => {
    usedAt = Math.max(usedAt, performance.now() - IDLE + 1500);
  };
  const scrolled = () => {
    flow.scrolled(scroller.scrollTop);
    frame.toggleAttribute("data-scrolled", scroller.scrollTop >= page.querySelector<HTMLElement>("section")!.offsetTop - 1);
    if (active && !trip && companion().landed.length) again(80);
  };

  const uses = ["wheel", "touchstart", "touchmove", "pointerdown", "keydown"] as const;
  for (const type of uses) frame.addEventListener(type, used, { passive: true });
  frame.addEventListener("pointermove", hovered, { passive: true });
  scroller.addEventListener("scroll", scrolled, { passive: true });

  const unsubscribe = useCompanion.subscribe((s, p) => {
    if (!active) return;
    // Rows that only changed don't move anything, so the page has nothing to report.
    if (s.landed !== p.landed && s.landed.length) again(0);
    if (s.open !== null && s.open !== p.open) requestAnimationFrame(() => fit(s.open!));
  });

  /** What's inside a row that was just opened should be on screen too. */
  function fit(id: string) {
    const row = page.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
    const at = row && spot(row);
    if (!at || at.bottom <= band().to) return;
    holder?.makeRoom();
    travel([row], () => again(0));
  }

  return {
    setActive(on, wait = 0) {
      if (on === active) return;
      active = on;
      halt();
      clearTimeout(timer);
      for (const id of [...held.keys()]) release(id);
      mentioned.clear();
      parting = null;
      tell(null);
      if (!on) return;
      usedAt = -Infinity;
      nextAt = performance.now() + wait;
      const rows = companion().landed.map((l) => rowOf(l.id)).filter((r) => r !== null);
      if (!rows.length) return;
      // Open at what's new. Whatever doesn't fit is mentioned, not scrolled to: they've only just got here.
      scroller.scrollTop = wayTo(rows);
      flow.scrolled(scroller.scrollTop);
      for (const l of companion().landed) mentioned.add(l.id);
      again(wait);
    },
    goTo(id, { open = false } = {}) {
      const row = rowOf(id);
      if (!row) return;
      if (open) companion().setOpen(id);
      // Once it has opened, so there's room for what's in it.
      requestAnimationFrame(() => {
        holder?.makeRoom();
        travel([row], () => {
          setTimeout(() => {
            const landing = companion().landed.find((l) => l.id === id);
            if (landing) show(landing, [row]);
            else mark(row, WHOLE, 40);
            again(BEAT);
          }, Math.max(0, nextAt - performance.now()));
        });
      });
    },
    goToSection(name) {
      const section = page.querySelector<HTMLElement>(`[data-section="${CSS.escape(name)}"]`);
      if (!section || name === "memory") return;
      scroller.scrollTop = section.offsetTop;
      flow.scrolled(scroller.scrollTop);
    },
    stop() {
      active = false;
      halt();
      clearTimeout(timer);
      flow.stop();
      unsubscribe();
      for (const type of uses) frame.removeEventListener(type, used);
      frame.removeEventListener("pointermove", hovered);
      scroller.removeEventListener("scroll", scrolled);
    },
  };
}
