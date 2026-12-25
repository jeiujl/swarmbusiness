import { SMALL_SCREEN } from "@/lib/sim/page";
import { spring } from "@/lib/motion";
import type { Holder } from "./live";
import { isCalm } from "./springs";

/*
 * Moves the sheet. On a big screen it comes in from the right and goes back the
 * same way. On a small one it comes up from the bottom, rests at two heights,
 * and belongs to whoever has a finger on it: it follows, it resists at the top,
 * and it carries on at the speed it was let go.
 */

type Rest = "full" | "half" | "away";

type Hold = {
  id: number;
  /** Where it started and where it was last, on the screen. */
  from: { x: number; y: number };
  y: number;
  /** On the list, which can scroll, rather than on the grabber. */
  onList: boolean;
  /** Who gets the gesture. Nobody, until it's clear which way it's going. */
  moves: "?" | "sheet" | "list" | "nothing";
  /** Caught while it was still moving. */
  caught: boolean;
  trail: { y: number; t: number }[];
};

/** At half height it floats this far in from the edges of the screen. */
const INSET = 8;
const CORNER = 34;
/** How much of the screen half height is. */
const HALF = 0.56;
/** Shorter than this and there's no room for two heights. */
const SHORT = 480;
/** Less than this is a tap. */
const SLOP = 4;
/** Let go at speed, it goes where it would have coasted to in this many seconds. */
const CARRY = 0.25;
/** Faster than this is a flick, in pixels a second. */
const FLICK = 450;

const PULL = (2 * Math.PI) / (spring.smooth.visualDuration * 1.2);

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export class Sheet implements Holder {
  private box!: HTMLElement;
  private scrim!: HTMLElement;
  private scroller!: HTMLElement;
  private foot!: HTMLElement;
  private cross!: HTMLElement;
  private small!: MediaQueryList;
  private onAway!: () => void;

  /** How far it is from all the way out, in pixels. */
  private at = 0;
  /** Pixels a second. */
  private speed = 0;
  private rest: Rest = "away";
  private half = 0;
  private gone = 0;
  /** The gap above it at full height. */
  private give = 0;
  private frame = 0;
  private fades: Animation[] = [];
  private hold: Hold | null = null;
  /** Where the finger has it. Past the top that's further than it will actually go. */
  private pulled = 0;
  private dragged = false;

  constructor(private readonly onRest: (full: boolean) => void) {}

  /** `onAway` is asked for when it's thrown off the screen. */
  attach(dialog: HTMLElement, onAway: () => void): () => void {
    const find = (name: string) => dialog.querySelector<HTMLElement>(name)!;
    this.box = find(".drawer-sheet");
    this.scrim = find(".drawer-scrim");
    this.scroller = find(".drawer-scroll");
    this.foot = find(".drawer-foot");
    this.cross = find(".drawer-close");
    this.small = matchMedia(SMALL_SCREEN);
    this.onAway = onAway;
    this.measure();
    this.place(this.gone);

    const grip = find(".drawer-grip");
    const off = new AbortController();
    const { signal } = off;
    const calmly = { passive: true, signal };
    this.box.addEventListener("touchstart", this.touched, calmly);
    // Not passive: once it's the sheet that moves, the list mustn't.
    this.box.addEventListener("touchmove", this.moved, { passive: false, signal });
    this.box.addEventListener("touchend", this.lifted, calmly);
    this.box.addEventListener("touchcancel", this.lifted, calmly);
    grip.addEventListener("pointerdown", this.pressed, { signal });
    grip.addEventListener("pointermove", this.dragging, { signal });
    grip.addEventListener("pointerup", this.released, { signal });
    grip.addEventListener("pointercancel", this.released, { signal });
    grip.addEventListener("click", this.tapped, { signal });
    this.box.addEventListener("wheel", this.wheeled, calmly);
    this.box.addEventListener("focusin", this.focused, { signal });

    const watch = new ResizeObserver(() => {
      this.measure();
      if (!this.frame && !this.hold && this.rest !== "away") this.place(this.stop(this.rest));
    });
    watch.observe(this.box);
    return () => {
      off.abort();
      watch.disconnect();
      this.halt();
    };
  }

  enter() {
    if (isCalm()) this.fade(1);
    this.go(this.small.matches ? "half" : "full");
  }

  leave(then: () => void) {
    this.hold = null;
    if (!isCalm()) return this.go("away", then);
    this.halt();
    this.rest = "away";
    this.fade(0, then);
  }

  /** For people who would rather nothing moved. It can turn round half way. */
  private fade(to: 0 | 1, then?: () => void) {
    const from = this.fades.length ? getComputedStyle(this.box).opacity : `${1 - to}`;
    for (const f of this.fades) f.cancel();
    this.fades = [this.box, this.scrim].map((el) => el.animate([{ opacity: from }, { opacity: to }], { duration: 160, fill: to ? "none" : "forwards" }));
    this.fades[0].onfinish = () => {
      if (to) this.fades = [];
      then?.();
    };
  }

  reach() {
    return this.small.matches ? this.box.offsetHeight - this.hidden(this.stop(this.rest)) : Infinity;
  }

  makeRoom() {
    if (this.rest === "half") this.go("full");
  }

  /* ----------------------------------------------------------- positions */

  private measure() {
    const { offsetWidth: width, offsetHeight: height, offsetTop: above } = this.box;
    this.give = above;
    this.half = this.small.matches && height > SHORT ? height - Math.round(innerHeight * HALF) : 0;
    this.gone = this.small.matches ? height : width + 64;
  }

  private stop(rest: Rest) {
    return rest === "full" ? 0 : rest === "half" ? this.half : this.gone;
  }

  /** From 0 at half height to 1 at full. */
  private risen(at: number) {
    return this.half ? clamp(1 - at / this.half, 0, 1) : 1;
  }

  /** How much of its height is cut off at the bottom. */
  private hidden(at: number) {
    return Math.min(at, this.half) + INSET * (1 - this.risen(at));
  }

  private place(at: number) {
    this.at = at;
    const { box, foot, cross, scrim } = this;
    scrim.style.opacity = `${clamp((this.gone - at) / (this.gone - this.half), 0, 1)}`;
    if (!this.small.matches) {
      box.style.transform = `translateX(${at}px)`;
      box.style.clipPath = "";
      foot.style.translate = cross.style.translate = "";
      return;
    }
    const lower = 1 - this.risen(at);
    const under = this.hidden(at);
    box.style.transform = `translateY(${at}px)`;
    box.style.clipPath = `inset(0 ${INSET * lower}px ${under}px round ${CORNER}px ${CORNER}px ${CORNER * lower}px ${CORNER * lower}px)`;
    // What's pinned to an edge stays with the edge you can see.
    foot.style.translate = `0 ${-under}px`;
    cross.style.translate = `${-INSET * lower}px 0`;
  }

  /* -------------------------------------------------------------- moving */

  private halt() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private go(rest: Rest, then?: () => void) {
    this.halt();
    this.rest = rest;
    this.box.dataset.rest = rest;
    if (rest !== "away") this.onRest(rest === "full" || !this.half);
    const to = this.stop(rest);
    if (isCalm()) {
      this.speed = 0;
      this.place(to);
      return then?.();
    }
    const [away, speed] = [this.at - to, this.speed];
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const t = (now - start) / 1000;
      const fade = Math.exp(-PULL * t);
      const lean = speed + PULL * away;
      const left = (away + lean * t) * fade;
      this.speed = (speed - PULL * lean * t) * fade;
      if (Math.abs(left) < 0.3 && Math.abs(this.speed) < 6) {
        this.frame = 0;
        this.speed = 0;
        this.place(to);
        return then?.();
      }
      this.place(to + left);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Let go: it comes to rest wherever it was heading. A flick always gets as far as the next stop. */
  private settle() {
    const { at, speed } = this;
    const aim = at + speed * CARRY;
    const stops: Rest[] = this.half ? ["full", "half", "away"] : ["full", "away"];
    const ahead = Math.abs(speed) > FLICK ? stops.filter((r) => (this.stop(r) - at) * speed > 0) : [];
    const near = (ahead.length ? ahead : stops).reduce((a, b) => (Math.abs(this.stop(b) - aim) < Math.abs(this.stop(a) - aim) ? b : a));
    if (near === "away") this.onAway();
    else this.go(near);
  }

  /** The list carries on by itself after being pushed by hand. */
  private coast(speed: number) {
    let v = -speed;
    let top = this.scroller.scrollTop;
    let last: number | undefined;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - (last ?? now)) / 1000);
      last = now;
      top += v * dt;
      v *= Math.exp(-dt / 0.4);
      this.scroller.scrollTop = top;
      this.frame = Math.abs(v) > 12 ? requestAnimationFrame(step) : 0;
    };
    this.frame = requestAnimationFrame(step);
  }

  /* ----------------------------------------------------------- by finger */

  private take(id: number, x: number, y: number, t: number, onList: boolean) {
    const caught = this.frame !== 0;
    this.halt();
    this.pulled = this.at;
    this.hold = { id, from: { x, y }, y, onList, moves: caught ? "sheet" : "?", caught, trail: [{ y, t }] };
  }

  /** True when the movement belongs to the sheet. */
  private follow(x: number, y: number, t: number): boolean {
    const hold = this.hold!;
    const by = y - hold.y;
    if (hold.moves === "?") {
      const [across, down] = [x - hold.from.x, y - hold.from.y];
      if (Math.hypot(across, down) < SLOP) return false;
      const scrolls = hold.onList && this.rest === "full" && (down < 0 || this.scroller.scrollTop > 0);
      hold.moves = Math.abs(across) > Math.abs(down) ? "nothing" : scrolls ? "list" : "sheet";
    } else if (hold.moves === "list" && by > 0 && this.scroller.scrollTop <= 0) {
      // The list has run out and the finger is still going, so the sheet goes with it.
      hold.moves = "sheet";
      this.scroller.style.overflowY = "hidden";
    }
    hold.y = y;
    hold.trail = [...hold.trail.filter((p) => t - p.t < 90), { y, t }];
    if (hold.moves !== "sheet") return false;
    this.pull(by, hold.onList);
    return true;
  }

  private pull(by: number, onList: boolean) {
    const { scroller } = this;
    if (onList && this.pulled <= 0 && scroller.scrollTop > 0) {
      const top = scroller.scrollTop - by;
      scroller.scrollTop = top;
      if (top >= 0) return;
      by = -top;
    }
    this.pulled += by;
    // At full height the rest of the push goes to the list.
    if (onList && this.pulled < 0) {
      scroller.scrollTop = -this.pulled;
      this.pulled = 0;
    }
    // Pulled past the top it gives a little, but it never leaves the screen.
    const over = -this.pulled;
    this.place(over > 0 ? this.give * (1 / (over / 90 + 1) - 1) : this.pulled);
  }

  private drop(t: number) {
    const hold = this.hold;
    this.hold = null;
    if (!hold) return;
    this.scroller.style.overflowY = "";
    if (hold.moves !== "sheet") return;
    const trail = hold.trail.filter((p) => t - p.t < 90);
    const [first, last] = [trail[0], trail.at(-1)];
    this.speed = first && last && last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
    if (hold.onList && this.pulled <= 0 && this.scroller.scrollTop > 0) {
      const speed = this.speed;
      this.speed = 0;
      this.go("full", () => this.coast(speed));
    } else this.settle();
  }

  private readonly touched = (e: TouchEvent) => {
    if (this.hold || !this.small.matches || this.rest === "away") return;
    const { identifier, clientX, clientY, target } = e.changedTouches[0];
    this.take(identifier, clientX, clientY, e.timeStamp, this.scroller.contains(target as Node));
  };

  private readonly moved = (e: TouchEvent) => {
    const touch = [...e.changedTouches].find((t) => t.identifier === this.hold?.id);
    if (touch && this.follow(touch.clientX, touch.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
  };

  private readonly lifted = (e: TouchEvent) => {
    if ([...e.changedTouches].some((t) => t.identifier === this.hold?.id)) this.drop(e.timeStamp);
  };

  /* A mouse can only take it by the grabber. */

  private readonly pressed = (e: PointerEvent) => {
    this.dragged = false;
    if (e.pointerType !== "mouse" || e.button !== 0 || this.hold) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.take(e.pointerId, e.clientX, e.clientY, e.timeStamp, false);
  };

  private readonly dragging = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && this.hold?.id === e.pointerId && this.follow(e.clientX, e.clientY, e.timeStamp)) this.dragged = true;
  };

  private readonly released = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && this.hold?.id === e.pointerId) this.drop(e.timeStamp);
  };

  private readonly tapped = () => {
    if (!this.dragged) this.go(this.rest === "full" && this.half ? "half" : "full");
  };

  private readonly wheeled = (e: WheelEvent) => {
    if (e.deltaY > 0) this.makeRoom();
  };

  /** The keyboard has reached something that's still below the edge of the screen. */
  private readonly focused = (e: FocusEvent) => {
    const { bottom } = (e.target as Element).getBoundingClientRect();
    if (this.rest === "half" && !this.hold && bottom > this.box.getBoundingClientRect().top + this.reach()) this.makeRoom();
  };
}
