import { isCalm, settle } from "./springs";

/*
 * When something changes, React puts every row where it now belongs in one go.
 * This remembers where each of them was and lets it travel from there. The
 * layout is never animated, only the difference, and differences add up: a
 * second change halfway through the first just bends the path.
 *
 * Anything marked `data-flow` takes part. Headings are marked `head`, because
 * they stick to the top and have to be measured by their section.
 */

type Place = { top: number; height: number; /** How far down the page a heading can stick. */ floor?: number; face?: Face };
type Opened = { body: HTMLElement; top: number; height: number };
/** What a row says before it's opened, and where in the row each line of that is. */
type Face = { height: number; words: string; ink: { top: number; width: number; height: number }; lines: Map<HTMLElement, number> };

/** How long a crossed-out row stays before the rest close up over it. */
const LINGER = 300;

const isRow = (el: HTMLElement) => el.tagName === "LI";
/** The topic or day beside a row, if it's the one that shows it. */
const labelOf = (row: HTMLElement) => row.querySelector<HTMLElement>(".drawer-lead > [aria-hidden]");

function faceOf(row: HTMLElement): Face | undefined {
  const fact = row.querySelector<HTMLElement>(".drawer-fact");
  const ink = fact?.querySelector<HTMLElement>(".drawer-ink");
  if (!fact || !ink) return;
  const lines = new Map<HTMLElement, number>();
  for (const line of fact.querySelectorAll<HTMLElement>(":scope > :is(.drawer-until, .drawer-note, .drawer-clash):not([data-trace])")) lines.set(line, line.offsetTop);
  return { height: fact.offsetHeight, words: ink.textContent, ink: { top: ink.offsetTop, width: ink.offsetWidth, height: ink.offsetHeight }, lines };
}

/** Rows that changed places, rather than being pushed along by one that did. */
export function strays<T>(was: readonly T[], is: readonly T[]): Set<T> {
  const index = new Map(was.map((x, i) => [x, i]));
  const kept = is.filter((x) => index.has(x));
  // The longest run still in its old order stayed put. Everything else moved.
  const best: { length: number; from: number }[] = [];
  let end = -1;
  kept.forEach((x, i) => {
    let mine = { length: 1, from: -1 };
    for (let j = 0; j < i; j++) if (index.get(kept[j])! < index.get(x)! && best[j].length >= mine.length) mine = { length: best[j].length + 1, from: j };
    best.push(mine);
    if (end < 0 || mine.length > best[end].length) end = i;
  });
  const moved = new Set(kept);
  for (let i = end; i >= 0; i = best[i].from) moved.delete(kept[i]);
  return moved;
}

export class Flow {
  private places = new Map<HTMLElement, Place>();
  private opened = new Map<HTMLElement, Opened>();
  private scroll = 0;
  private width = 0;
  private readonly changes: MutationObserver;
  private readonly resizes: ResizeObserver;

  constructor(
    private readonly scroller: HTMLElement,
    private readonly page: HTMLElement,
    private readonly on: {
      /** True when this change should simply be there, with nothing moving. */
      quiet: () => boolean;
      /** Everything has been put in place. These rows weren't there before, these items were seen to leave, and the rest start moving after `delay`. */
      settled: (arrived: HTMLElement[], left: string[], delay: number) => void;
    },
  ) {
    this.adopt();
    this.changes = new MutationObserver(() => this.change());
    this.changes.observe(page, { childList: true, subtree: true, characterData: true });
    // Lines wrap differently at another width. That's not a change worth showing.
    this.resizes = new ResizeObserver(() => {
      if (scroller.clientWidth !== this.width) this.adopt();
    });
    this.resizes.observe(scroller);
    void document.fonts.ready.then(() => this.adopt());
  }

  stop() {
    this.changes.disconnect();
    this.resizes.disconnect();
  }

  /** Tell it where the page is scrolled to, so it knows if the browser has to pull it back. */
  scrolled(top: number) {
    this.scroll = top;
  }

  placeOf(el: HTMLElement) {
    return this.places.get(el);
  }

  private adopt() {
    this.width = this.scroller.clientWidth;
    this.scroll = this.scroller.scrollTop;
    this.places = this.measure();
    this.opened = this.measureOpened();
  }

  private measure() {
    const places = new Map<HTMLElement, Place>();
    for (const el of this.page.querySelectorAll<HTMLElement>("[data-flow]")) {
      const section = el.closest<HTMLElement>("section")!;
      const height = el.offsetHeight;
      if (el.dataset.flow === "head") places.set(el, { top: section.offsetTop, height, floor: section.offsetTop + section.offsetHeight - height });
      else places.set(el, { top: section.offsetTop + el.offsetTop, height, face: faceOf(el) });
    }
    return places;
  }

  private measureOpened() {
    const opened = new Map<HTMLElement, Opened>();
    for (const el of this.page.querySelectorAll<HTMLElement>("[data-reveal]")) {
      opened.set(el, { body: el.parentElement!, top: el.offsetTop, height: el.offsetHeight });
    }
    return opened;
  }

  /** Distance from the top of the panel when it's scrolled to `scroll`. */
  private static seenAt = ({ top, floor }: Place, scroll: number) => (floor === undefined ? top : Math.max(top, Math.min(scroll, floor))) - scroll;

  private change() {
    const { scroller } = this;
    const was = this.places;
    const wasOpened = this.opened;
    const is = this.measure();
    const isOpened = this.measureOpened();
    const height = scroller.clientHeight;

    // A shorter page can make the browser scroll back by itself. Measure from where the visitor was.
    const limit = scroller.scrollHeight - height;
    const live = scroller.scrollTop;
    const from = live >= limit - 1 ? Math.max(live, this.scroll) : live;
    const quiet = this.on.quiet();
    const to = Math.max(0, Math.min(limit, from + (quiet ? 0 : this.drift(was, is, from))));
    if (Math.abs(to - live) > 0.5) scroller.scrollTop = to;

    this.places = is;
    this.opened = isOpened;
    this.scroll = to;

    const arrived = [...is.keys()].filter((el) => !was.has(el));
    const left: string[] = [];
    let delay = 0;
    if (!quiet) {
      const onScreen = (y: number, h: number) => y + h > -40 && y < height + 40;
      const gone = [...was].filter(([el, p]) => !is.has(el) && onScreen(Flow.seenAt(p, from), p.height));
      if (gone.some(([el]) => isRow(el)) && !isCalm()) delay = LINGER;
      const moved = strays([...was.keys()].filter(isRow), [...is.keys()].filter(isRow));
      for (const [el, place] of is) {
        const old = was.get(el);
        if (!old) continue;
        const [before, after] = [Flow.seenAt(old, from), Flow.seenAt(place, to)];
        if (!onScreen(before, old.height) && !onScreen(after, place.height)) continue;
        if (Math.abs(before - after) >= 1) this.shift(el, before - after, delay, moved.has(el));
        if (old.face && place.face) this.recompose(el, old.face, place.face, delay);
      }
      // Before any row leaves: one that's going takes its details with it.
      for (const [el, now] of isOpened) if (!wasOpened.has(el)) this.reveal(el, now);
      for (const [el, old] of wasOpened) if (!isOpened.has(el) && old.body.isConnected) this.conceal(el, old);
      for (const [el, place] of gone) {
        if (el.dataset.itemId) left.push(el.dataset.itemId);
        this.leave(el, Flow.seenAt(place, from) + to);
      }
    }
    // What was put back only to be seen leaving isn't a change.
    this.changes.takeRecords();
    this.on.settled(arrived, left, delay);
  }

  /** How far to scroll so that whatever the visitor is looking at stays put when something above it changes. */
  private drift(was: Map<HTMLElement, Place>, is: Map<HTMLElement, Place>, scroll: number): number {
    if (scroll < 4) return 0;
    let above: HTMLElement | undefined;
    for (const [el, { top, height, floor }] of was) {
      if (floor !== undefined) continue;
      const survives = is.has(el);
      if (top + height > scroll) {
        const anchor = survives ? el : above;
        return anchor ? is.get(anchor)!.top - was.get(anchor)!.top : 0;
      }
      if (survives) above = el;
    }
    return 0;
  }

  private shift(el: HTMLElement, by: number, delay: number, moved: boolean) {
    if (isCalm()) return;
    const run = el.animate([{ transform: `translateY(${by}px)` }, { transform: "translateY(0)" }], { ...settle, delay, fill: "backwards", composite: "add" });
    if (!moved) return;
    // It crosses the rows it's passing, so it needs something behind it.
    el.dataset.moving = "";
    run.onfinish = () => delete el.dataset.moving;
  }

  /** A row that has a line more or less than it had, or that steps forward because it's next. */
  private recompose(row: HTMLElement, was: Face, is: Face, delay: number) {
    if (isCalm()) return;
    const timing = { ...settle, delay, fill: "backwards" } as const;
    const title = row.querySelector<HTMLElement>(".drawer-text")!;
    const size = was.ink.width / is.ink.width;
    // The same words over the same number of lines. Otherwise there's nothing to grow from.
    if (was.words === is.words && Math.abs(size - was.ink.height / is.ink.height) < 0.2) {
      const y = was.ink.top - size * is.ink.top;
      if (Math.abs(size - 1) > 0.02 || Math.abs(y) >= 1) title.animate([{ transform: `translateY(${y}px) scale(${size})` }, { transform: "none" }], timing);
    }
    for (const [line, top] of is.lines) {
      const old = was.lines.get(line);
      // A new line shows once the one below has cleared it.
      if (old === undefined) line.animate([{ opacity: 0 }, { opacity: 0, offset: 0.22 }, { opacity: 1, offset: 0.55 }, { opacity: 1 }], { duration: settle.duration, delay, fill: "backwards" });
      else if (old !== top) line.animate([{ transform: `translateY(${old - top}px)` }, { transform: "none" }], timing);
    }
    for (const [line, top] of was.lines) {
      if (is.lines.has(line)) continue;
      trace(line, title.parentElement!, top);
      line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay, fill: "both" }).onfinish = () => line.remove();
    }
    const grew = is.height - was.height;
    if (!grew) return;
    row.querySelector(".drawer-more")?.animate([{ transform: `translateY(${-grew}px)` }, { transform: "none" }], timing);
    this.stretch(row, grew, delay);
  }

  /** Crossed out if it was a line of its own, then gone. */
  private leave(el: HTMLElement, top: number) {
    const section = [...this.page.querySelectorAll<HTMLElement>("section")].findLast((s) => s.offsetTop <= top);
    if (!section) return;
    const cross = isRow(el) && !isCalm();
    const name = labelOf(el)?.textContent;
    const heir = cross && name ? [...section.querySelectorAll("li")].map(labelOf).find((l) => l?.textContent === name) : undefined;
    trace(el, section, top - section.offsetTop);
    if (cross) {
      // Out of the way first, because the rows below are about to come up through it.
      el.querySelector(".drawer-more")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" });
      // The next row takes over its topic or its day, but not while this one is still there.
      heir?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: LINGER, fill: "backwards" });
      for (const ink of el.querySelectorAll(".drawer-ink")) {
        ink.animate([{ backgroundSize: "0 1.25px" }, { backgroundSize: "100% 1.25px" }], { duration: 240, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" });
      }
    }
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: cross ? 220 : 120, delay: cross ? LINGER - 60 : 0, fill: "forwards" }).onfinish = () => el.remove();
  }

  private reveal(el: HTMLElement, { height }: Opened) {
    if (isCalm()) return void el.animate([{ opacity: 0 }, { opacity: 1 }], 160);
    slide(el, [height, 0]);
    this.stretch(el, height);
  }

  private conceal(el: HTMLElement, { body, top, height }: Opened) {
    if (isCalm()) return;
    trace(el, body, top);
    slide(el, [0, height]).onfinish = () => el.remove();
    this.stretch(el, -height);
  }

  /** The yellow bar beside the row grows and shrinks with it. */
  private stretch(el: HTMLElement, by: number, delay = 0) {
    const row = el.closest<HTMLElement>("li");
    if (!row?.dataset.pen) return;
    const length = parseFloat(getComputedStyle(row, "::before").height);
    row.animate([{ transform: `scaleY(${(length - by) / length})` }, { transform: "scaleY(1)" }], { ...settle, delay, fill: "backwards", pseudoElement: "::before" });
  }
}

/** React is finished with this element. Put it back as a drawing of itself, for as long as it takes to leave. */
function trace(el: HTMLElement, into: HTMLElement, top: number) {
  for (const x of [el, ...el.querySelectorAll("[id], [data-reveal]")]) for (const name of ["id", "data-reveal"]) x.removeAttribute(name);
  for (const name of el.getAttributeNames()) if (name.startsWith("data-") && !["data-look", "data-pen"].includes(name)) el.removeAttribute(name);
  el.ariaHidden = "true";
  el.inert = true;
  el.dataset.trace = "";
  el.style.top = `${top}px`;
  into.append(el);
}

/**
 * Opens or shuts the details without moving a word of them. The window slides
 * one way and what's inside it the other, in step with the rows below.
 */
function slide(el: HTMLElement, [from, to]: [number, number]) {
  const y = (n: number) => ({ transform: `translateY(${n}px)` });
  const timing = { ...settle, fill: to ? "forwards" : "none" } as const;
  el.firstElementChild!.animate([y(from), y(to)], timing);
  return el.animate([y(-from), y(-to)], timing);
}
