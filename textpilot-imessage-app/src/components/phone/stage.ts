import { bubblePath, type BubbleSide } from "@/lib/bubble";
import { advance, clamp, mix, prefersCalm, type Mover, type SpringShape } from "./spring";

/*
 * Everything that moves in a thread, in one loop that sleeps when nothing does.
 *
 * Scrolling is the browser's own. On top of it every row hangs from a spring:
 * when the content moves, a row far from your finger follows a little late, and
 * when a message arrives the rows it pushes up spring to their new places.
 * React never hears about any of it.
 */

/** How the browser's layout places a row, and how far from there it is being drawn. */
type Row = Mover & {
  el: HTMLElement;
  id: string;
  mine: boolean;
  top: number;
  height: number;
  spring: SpringShape;
  /** The bubbles whose blue depends on where they are on the screen. */
  blues: { el: HTMLElement; top: number; height: number; shade: string }[];
  time: HTMLElement | null;
  near: boolean;
  drawn: string;
};

/** Runs every frame until it returns false. */
export type Act = (dt: number) => boolean;

/** What a new row should do as it appears. */
export type Arrival = {
  /** Starts out where this other row was, because it takes its place. */
  replaces?: string;
  start: (el: HTMLElement) => void;
};

export type Size = { width: number; height: number; radius: number };

/** Rows this far past the edge of the screen still move, so nothing starts moving in view. */
const MARGIN = 260;
const REST = 0.05;
/** From the finger to here, a row goes from moving with it to not following at all. */
const REACH = 1500;
/** Bubbles squeezed together by a fast scroll stop just short of touching. */
const CLOSEST = 1.5;

export const CARD_RADIUS = 20;

const TIGHT: SpringShape = { response: 0.36, damping: 0.84 };
export const LOOSE: SpringShape = { response: 0.46, damping: 0.8 };
const KEYBOARD: SpringShape = { response: 0.4, damping: 0.96 };
const RELEASE: SpringShape = { response: 0.34, damping: 0.86 };

export class Stage {
  /** Following the conversation, as opposed to reading back through it. */
  stuck = true;
  /** On the way down to the latest message, which counts as being there. */
  private heading = false;

  private rows: Row[] = [];
  private byId = new Map<string, Row>();
  private acts = new Set<Act>();
  private frame = 0;
  private last = 0;
  private scroll = 0;
  private view = 0;
  private limit = 0;
  private finger = 0;
  /** Height of the messages alone, without the space kept free for the composer. */
  private content = 0;

  private bar: Mover = { x: 0, v: 0 };
  private barTo = 0;
  private lift: Mover = { x: 0, v: 0 };
  private liftTo = 0;
  private peek: Mover = { x: 0, v: 0 };
  private peekTo = 0;
  private peeked = 0;
  private away = false;
  private shifted = 0;
  private size = "";
  /** Whether changes should be seen happening, or just be there. */
  private live = false;

  constructor(
    private readonly scroller: HTMLElement,
    private readonly list: HTMLElement,
    /** Raised and lowered with the keyboard. Each is told how far up it is, in points. */
    private readonly onLift: (points: number) => void,
    private readonly onAway: (away: boolean) => void,
  ) {
    this.view = scroller.clientHeight;
    this.finger = this.view / 2;
  }

  /** Points on this surface to pixels on the page. Read when it's needed: full screen is still small while it opens. */
  get scale() {
    return this.scroller.getBoundingClientRect().width / this.scroller.offsetWidth || 1;
  }

  listen() {
    const { scroller } = this;
    const point = (e: PointerEvent | WheelEvent) => {
      const box = scroller.getBoundingClientRect();
      this.finger = (e.clientY - box.top) / this.scale;
      this.heading = false;
    };
    const touch = (e: TouchEvent) => {
      const box = scroller.getBoundingClientRect();
      this.finger = (e.touches[0].clientY - box.top) / this.scale;
    };
    const wake = () => this.wake();
    // Also hears about changes that were just committed. Those are already on their way.
    const resized = new ResizeObserver(() => {
      if (this.measure() !== this.size) this.commit({ animate: this.live && scroller.clientHeight === this.view });
    });
    resized.observe(scroller);
    resized.observe(this.list, { box: "border-box" });
    scroller.addEventListener("scroll", wake, { passive: true });
    scroller.addEventListener("wheel", point, { passive: true });
    scroller.addEventListener("pointerdown", point, { passive: true });
    scroller.addEventListener("touchmove", touch, { passive: true });
    return () => {
      resized.disconnect();
      scroller.removeEventListener("scroll", wake);
      scroller.removeEventListener("wheel", point);
      scroller.removeEventListener("pointerdown", point);
      scroller.removeEventListener("touchmove", touch);
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.acts.clear();
    };
  }

  /* ------------------------------------------------------------- layout */

  /**
   * Call after the DOM has changed and before it is painted. Rows that have
   * moved start from where they were and spring to where they belong.
   */
  commit({ animate, arrivals, follow }: { animate: boolean; arrivals?: Map<string, Arrival>; follow?: boolean }) {
    const { scroller, list } = this;
    const calm = !animate || prefersCalm();
    this.live = animate;
    if (follow) this.stuck = true;
    if (!this.stuck) this.scroll = scroller.scrollTop;

    list.style.paddingBottom = `${this.barTo + this.liftTo}px`;
    this.view = scroller.clientHeight;
    this.size = this.measure();
    this.content = list.offsetHeight - this.barTo - this.liftTo;
    this.limit = Math.max(0, list.offsetHeight - this.view);

    const was = this.scroll - this.shifted;
    const next = this.stuck ? this.limit : Math.min(this.scroll, this.limit);
    if (Math.abs(scroller.scrollTop - next) > 0.5) scroller.scrollTop = next;
    this.scroll = scroller.scrollTop;
    // The part of a move that belongs to the keyboard is kept out of the springs, so the list rides it exactly.
    const is = this.scroll - (calm ? 0 : this.pending());

    const old = this.byId;
    const rows: Row[] = [];
    const fresh: [Row, Arrival][] = [];
    const grown: [Row, number][] = [];
    this.byId = new Map();
    for (const child of list.children) {
      const el = child as HTMLElement;
      const id = el.dataset.row;
      if (!id) continue;
      const known = old.get(id);
      const row = known?.el === el ? known : blank(el, id);
      const top = el.offsetTop;
      const height = el.offsetHeight;
      if (calm) {
        row.x = 0;
        row.v = 0;
      } else if (row === known) {
        const x = row.x + (row.top - was) - (top - is);
        // Something a whole screen away hasn't moved, it has been replaced.
        row.x = Math.abs(x) > this.view ? 0 : x;
        if (height !== row.height && el.dataset.kind === "card") grown.push([row, height - row.height]);
      } else {
        const arrival = arrivals?.get(id);
        const seat = arrival?.replaces ? old.get(arrival.replaces) : undefined;
        if (seat) row.x = seat.x + (seat.top - was) - (top - is);
        if (arrival) fresh.push([row, arrival]);
      }
      row.top = top;
      row.height = height;
      row.blues = [...el.querySelectorAll<HTMLElement>('.bubble[data-tone="blue"]')].map((b) => ({ el: b, ...within(b, el), shade: "" }));
      rows.push(row);
      this.byId.set(id, row);
    }
    this.rows = rows;
    if (calm) {
      this.bar = { x: this.barTo, v: 0 };
      this.lift = { x: this.liftTo, v: 0 };
      this.onLift(this.liftTo);
    }

    // Whatever is furthest from the new message sets off first, so the thread stretches as it makes room.
    const last = rows.at(-1);
    for (const row of rows) {
      const far = last ? clamp((last.top - row.top) / 520, 0, 1) : 0;
      row.spring = { response: mix(LOOSE.response, TIGHT.response, far), damping: mix(LOOSE.damping, TIGHT.damping, far) };
    }

    this.draw();
    if (calm) return;
    for (const [row, by] of grown) this.regrow(row, by);
    for (const [row, arrival] of fresh) arrival.start(row.el);
    this.wake();
  }

  private measure() {
    return `${this.scroller.offsetWidth} ${this.scroller.clientHeight} ${this.list.offsetHeight}`;
  }

  /** The space under the last message: the composer, plus the keyboard when it's up. */
  setInset(bar: number, lift: number, animate: boolean) {
    if (bar === this.barTo && lift === this.liftTo) return;
    this.barTo = bar;
    this.liftTo = lift;
    this.commit({ animate });
  }

  /** How much lower the list sits than it will once the composer and keyboard have stopped moving. */
  private pending() {
    if (!this.stuck) return 0;
    return Math.max(0, this.scroll - Math.max(0, this.content + this.bar.x + this.lift.x - this.view));
  }

  /** A nudge through the rows above, for when something lands. */
  thud(id: string, speed: number) {
    const at = this.byId.get(id);
    if (!at) return;
    for (const row of this.rows) {
      if (row.top < at.top) row.v -= speed * Math.exp(-(at.top - row.top) / 150);
    }
    this.wake();
  }

  /* ----------------------------------------------------------- scrolling */

  toLatest(smooth = true) {
    this.stuck = this.heading = true;
    this.finger = this.view;
    this.scroller.scrollTo({ top: this.limit, behavior: smooth && !prefersCalm() ? "smooth" : "instant" });
  }

  reveal(el: HTMLElement) {
    const top = clamp(el.offsetTop + el.offsetHeight / 2 - this.view * 0.46, 0, this.limit);
    this.finger = this.view / 2;
    this.heading = false;
    this.scroller.scrollTo({ top, behavior: prefersCalm() ? "instant" : "smooth" });
  }

  /** Pull the sent side left to show when each message was sent. */
  setPeek(points: number, held: boolean) {
    this.peekTo = points;
    if (held) {
      this.peek.x = points;
      this.peek.v = 0;
    }
    this.wake();
  }

  /* ---------------------------------------------------------------- loop */

  add(act: Act) {
    this.acts.add(act);
    this.wake();
  }

  wake() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    // A long pause (a hidden tab, a slow frame) is not time that passed in here.
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.frame = 0;

    this.follow();
    let moving = this.swing(dt);

    for (const [m, to, shape] of [
      [this.bar, this.barTo, RELEASE],
      [this.lift, this.liftTo, KEYBOARD],
      [this.peek, this.peekTo, RELEASE],
    ] as const) {
      if (m.x === to && m.v === 0) continue;
      advance(m, to, shape, dt);
      if (Math.abs(m.x - to) < REST && Math.abs(m.v) < 2) {
        m.x = to;
        m.v = 0;
      }
      moving = true;
      if (m === this.lift) this.onLift(m.x);
    }

    this.draw();
    for (const act of this.acts) if (!act(dt)) this.acts.delete(act);
    if (moving || this.acts.size) this.frame = requestAnimationFrame(this.tick);
  };

  /** The browser has scrolled. Rows keep up with it less the further they are from the finger. */
  private follow() {
    const next = this.scroller.scrollTop;
    const by = next - this.scroll;
    if (!by) return;
    this.scroll = next;
    const there = this.limit - next < 24;
    this.stuck = there || this.heading;
    if (there) this.heading = false;
    const away = this.limit - next > 180;
    if (away !== this.away) this.onAway((this.away = away));
    if (Math.abs(by) > this.view || prefersCalm()) return;
    for (const row of this.rows) {
      if (!row.near) continue;
      const from = Math.abs(row.top + row.height / 2 - next - this.finger);
      row.x += by * Math.min(1, from / REACH);
      row.spring = TIGHT;
    }
  }

  private swing(dt: number) {
    let moving = false;
    for (const row of this.rows) {
      if (row.x === 0 && row.v === 0) continue;
      if (!row.near) {
        row.x = 0;
        row.v = 0;
        continue;
      }
      advance(row, 0, row.spring, dt);
      if (Math.abs(row.x) < REST && Math.abs(row.v) < 2) {
        row.x = 0;
        row.v = 0;
      } else moving = true;
    }
    if (moving) this.keepApart();
    return moving;
  }

  /** Working outward from the finger, no row may be pushed into the one before it. */
  private keepApart() {
    const { rows } = this;
    const at = this.finger + this.scroll;
    let mid = rows.findIndex((r) => r.top + r.height > at);
    if (mid < 0) mid = rows.length - 1;
    for (let i = mid - 1; i >= 0 && rows[i].near; i--) {
      const gap = rows[i + 1].top - rows[i].top - rows[i].height;
      const most = rows[i + 1].x + gap - Math.min(gap, CLOSEST);
      if (rows[i].x > most) {
        rows[i].x = most;
        rows[i].v = Math.min(rows[i].v, rows[i + 1].v);
      }
    }
    for (let i = mid + 1; i < rows.length && rows[i].near; i++) {
      const gap = rows[i].top - rows[i - 1].top - rows[i - 1].height;
      const least = rows[i - 1].x - gap + Math.min(gap, CLOSEST);
      if (rows[i].x < least) {
        rows[i].x = least;
        rows[i].v = Math.max(rows[i].v, rows[i - 1].v);
      }
    }
  }

  /**
   * Rows coming into view join the ones already moving, rather than cutting in at
   * rest. Several can come in at once, from either end.
   */
  private admit(fresh: Set<Row>) {
    const { rows } = this;
    const join = (row: Row, beside: Row) => {
      if (!fresh.has(row) || !beside.near || fresh.has(beside)) return;
      row.x = beside.x;
      row.v = beside.v;
      fresh.delete(row);
    };
    for (let i = 1; i < rows.length; i++) join(rows[i], rows[i - 1]);
    for (let i = rows.length - 2; i >= 0; i--) join(rows[i], rows[i + 1]);
  }

  private draw() {
    const { rows, scroll, view, list } = this;
    const shift = this.pending();
    if (shift !== this.shifted) {
      list.style.transform = shift ? `translate3d(0,${shift.toFixed(2)}px,0)` : "";
      this.shifted = shift;
    }

    const peek = this.peek.x;
    const lo = scroll - shift;
    const fresh = new Set<Row>();
    for (const row of rows) {
      const near = row.top + row.height + row.x > lo - MARGIN && row.top + row.x < lo + view + MARGIN;
      if (near === row.near) continue;
      row.near = near;
      row.el.style.willChange = near ? "transform" : "";
      if (near && !row.x) fresh.add(row);
    }
    if (fresh.size) this.admit(fresh);

    for (const row of rows) {
      const drawn = row.near && (row.x || peek) ? `translate3d(${row.mine ? -peek : 0}px,${row.x.toFixed(2)}px,0)` : "";
      if (drawn !== row.drawn) row.el.style.transform = row.drawn = drawn;
      if (!row.near) continue;
      if (peek !== this.peeked && row.time) {
        row.time.style.transform = row.mine || !peek ? "" : `translate3d(${-peek}px,0,0)`;
        row.time.style.opacity = String(clamp(peek / 44, 0, 1));
      }
      for (const blue of row.blues) {
        const top = clamp((row.top + blue.top + row.x - lo) / view, 0, 1);
        const low = clamp((row.top + blue.top + blue.height + row.x - lo) / view, 0, 1);
        const shade = `${top.toFixed(2)} ${low.toFixed(2)}`;
        if (shade === blue.shade) continue;
        blue.shade = shade;
        blue.el.style.setProperty("--t0", top.toFixed(2));
        blue.el.style.setProperty("--t1", low.toFixed(2));
      }
    }
    this.peeked = peek;
  }

  /* -------------------------------------------------------------- shapes */

  /**
   * Opens a bubble or card up from a smaller shape. It is cut out of the real
   * thing, so there is nothing to swap at the end. The spring matches the row's
   * own, which keeps the far edge still while the near one travels.
   */
  unfold(el: HTMLElement, from: Size, to: Size, side: BubbleSide, tail: boolean, spring = LOOSE) {
    const left: Mover = { x: 1, v: 0 };
    let age = 0;
    const act: Act = (dt) => {
      age += dt;
      advance(left, 0, spring, dt);
      const x = clamp(left.x, 0, 1);
      if (x < 0.002 && Math.abs(left.v) < 0.05) {
        el.style.clipPath = "";
        return false;
      }
      const shape = bubblePath(0, 0, mix(to.width, from.width, x), mix(to.height, from.height, x), {
        side,
        tail,
        radius: mix(to.radius, from.radius, x),
        scale: clamp(age / 0.14, 0.01, 1),
      });
      el.style.clipPath = `path("${shape}")`;
      return true;
    };
    act(0);
    this.add(act);
  }

  /** A card that got taller or shorter opens or closes to its new size. */
  private regrow(row: Row, by: number) {
    const card = row.el.querySelector<HTMLElement>("[data-shape]");
    if (!card || by < 0) return;
    const { offsetWidth: width, offsetHeight: height } = card;
    this.unfold(card, { width, height: height - by, radius: CARD_RADIUS }, { width, height, radius: CARD_RADIUS }, "left", card.dataset.tail === "true", row.spring);
  }
}

const blank = (el: HTMLElement, id: string): Row => ({
  el,
  id,
  mine: el.dataset.from === "me" || el.dataset.side === "right",
  top: 0,
  height: 0,
  x: 0,
  v: 0,
  spring: LOOSE,
  blues: [],
  time: el.querySelector<HTMLElement>("[data-time]"),
  near: false,
  drawn: "",
});

/** Offset of a nested element inside its row, by layout rather than by where it is drawn. */
function within(el: HTMLElement, row: HTMLElement) {
  let top = 0;
  for (let at: HTMLElement | null = el; at && at !== row; at = at.offsetParent as HTMLElement | null) top += at.offsetTop;
  return { top, height: el.offsetHeight };
}
