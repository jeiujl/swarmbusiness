"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SITE } from "@/content/site";
import { sim, useSim } from "@/lib/sim/store";
import { Messages } from "./Messages";
import { prefersCalm } from "./spring";

const close = () => sim().setImmersive(false);

/** Messages without the hardware, because the visitor is already holding some. */
export function FullScreen() {
  const on = useSim((s) => s.immersive);
  // It is still there while it folds away.
  const [shown, setShown] = useState(on);
  if (on && !shown) setShown(true);
  return shown ? <Screenful on={on} onGone={() => setShown(false)} /> : null;
}

type Pose = { transform: string; clipPath: string; joined?: string };
const FLAT: Pose = { transform: "none", clipPath: "inset(0px 0px 0px 0px round 0px)" };
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** How far along the way up the bar has become as wide as the screen. */
const JOINED = 0.3;

/** How far down a screen the newest message stands, in its own points, or null if it is out of sight. */
function newest(app: HTMLElement): number | null {
  const row = [...app.querySelectorAll<HTMLElement>("[data-message-id]")].at(-1);
  const scroller = app.querySelector<HTMLElement>(".phone-scroller");
  if (!row || !scroller) return null;
  const y = row.offsetTop - scroller.scrollTop;
  return y > 0 && y < scroller.offsetHeight ? y : null;
}

/** What frames the thread: the name above it, the field below, and the replies in between. */
const framing = (app: HTMLElement) => [...app.querySelectorAll<HTMLElement>(".phone-contact, .phone-bar, .phone-offers button")];

/**
 * What the screen looks like put away: the phone on the page, if that can be
 * seen, or else no more than the bar along the bottom.
 */
function folded(el: HTMLElement): Pose & { shifts?: number[] } {
  const { offsetWidth: width, offsetHeight: height, offsetTop: top } = el;
  const phone = sim().phoneInView ? document.querySelector<HTMLElement>('[data-testid="phone"] .phone-app') : null;
  if (phone) {
    const box = phone.getBoundingClientRect();
    const s = box.width / width;
    const [theirs, ours] = [phone, el].map((app) => framing(app).map((part) => part.getBoundingClientRect().top - top));
    // The newest message lies on itself, so it is the same thread that grows. If it can't be seen, the faces do.
    const [there, here] = [newest(phone), newest(el)];
    const y = there !== null && here !== null ? box.top - top + (there * box.width) / phone.offsetWidth - here * s : theirs[0] - ours[0] * s;
    const above = (box.top - top - y) / s;
    const below = height - (box.bottom - top - y) / s;
    // The corner of an iPhone's screen, at whatever size it is being drawn.
    const corner = (62 * width) / 402;
    return {
      transform: `translate(${box.left}px, ${y}px) scale(${s})`,
      clipPath: `inset(${above}px 0px ${below}px 0px round ${corner}px)`,
      // That one has a status bar, and more room between the replies.
      shifts: ours.map((at, i) => (theirs[i] === undefined ? 0 : (theirs[i] - y) / s - at)),
    };
  }
  const bar = document.querySelector(".phone-strip")?.getBoundingClientRect();
  const { left, right, y, bottom } = bar ?? { left: 0, right: width, y: top + height, bottom: top + height };
  return {
    transform: "none",
    clipPath: `inset(${y - top}px ${width - right}px ${top + height - bottom}px ${left}px round 22px)`,
    // The bar meets the edges it is close to first and then only grows upward, so no page shows beneath it.
    joined: `inset(${(y - top) * (1 - JOINED)}px 0px 0px 0px round 22px)`,
  };
}

function Screenful({ on, onGone }: { on: boolean; onGone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  const moves = useRef<Animation[]>([]);
  /** Where the focus was on the page, to give it back. */
  const before = useRef<HTMLElement | null>(null);

  // Only what can really be seen, so the keyboard never covers the field.
  useLayoutEffect(() => {
    const el = box.current!;
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      // Zoomed in, the viewport is a window onto the page rather than the size of the screen.
      // On the way out it keeps its size, even though the keyboard is leaving too.
      if (view.scale > 1.01 || el.dataset.open === "false") return;
      el.style.height = `${view.height}px`;
      el.style.top = `${view.offsetTop}px`;
      el.toggleAttribute("data-typing", window.innerHeight - view.height > 120);
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, []);

  // The page behind stands still and is out of reach for as long as this is open.
  useLayoutEffect(() => {
    if (!on) return;
    const el = box.current!;
    if (!el.contains(document.activeElement)) {
      before.current = document.activeElement as HTMLElement | null;
      el.focus({ preventScroll: true });
    }
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const others = [...document.body.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== el && !x.inert && !x.matches("script, style, dialog"));
    for (const x of others) x.inert = true;
    return () => {
      root.style.overflow = overflow;
      for (const x of others) x.inert = false;
    };
  }, [on]);

  useLayoutEffect(() => {
    if (on) return;
    const last = before.current;
    const lost = !document.activeElement || document.activeElement === document.body || box.current!.contains(document.activeElement);
    // The small phone opens this again as soon as it's focused.
    if (lost && last?.isConnected && !last.closest("[data-glance]")) last.focus({ preventScroll: true });
  }, [on]);

  useLayoutEffect(() => {
    const el = sheet.current!;
    const parts = framing(el).map((part) => part.closest(".phone-header, .phone-foot") ?? part);
    const calm = prefersCalm();
    // Changing your mind halfway turns it round where it is.
    const { transform, clipPath, opacity } = getComputedStyle(el);
    const midway = moves.current[0]?.playState === "running" ? { shape: { transform, clipPath }, opacity, parts: parts.map((part) => getComputedStyle(part).transform) } : null;
    for (const m of moves.current) m.cancel();
    const { joined, shifts = [], ...away }: ReturnType<typeof folded> = calm ? FLAT : folded(box.current!);
    const join = (offset: number) => (joined && !midway ? [{ clipPath: joined, offset }] : []);

    const time: KeyframeAnimationOptions = on ? { duration: calm ? 160 : 480 } : { duration: calm ? 160 : 360, fill: "forwards" };
    const shape = on ? [midway?.shape ?? away, ...join(JOINED), FLAT] : [midway?.shape ?? FLAT, ...join(1 - JOINED), away];
    const slide = (i: number) => {
      const far = shifts[i] ? `translateY(${shifts[i]}px)` : "none";
      return [{ transform: midway?.parts[i] ?? (on ? far : "none") }, { transform: on ? "none" : far }];
    };
    // Out of the phone it starts as the very same picture. On the way out it only gives way when it is that again.
    const seen = on
      ? [{ opacity: midway?.opacity ?? (shifts.length ? 1 : 0) }, { opacity: 1, offset: calm ? 0.99 : 0.12 }, { opacity: 1 }]
      : [{ opacity: midway?.opacity ?? 1 }, { opacity: 1, offset: calm ? 0.01 : 0.8 }, { opacity: 0 }];
    moves.current = [el.animate(shape, { ...time, easing: EASE }), ...parts.map((part, i) => part.animate(slide(i), { ...time, easing: EASE })), el.animate(seen, time)];
    box.current!.removeAttribute("data-rest");
    moves.current[0].finished.then(
      () => (on ? box.current?.setAttribute("data-rest", "") : gone.current()),
      () => {},
    );
  }, [on]);
  useLayoutEffect(
    () => () => {
      for (const m of moves.current) m.cancel();
    },
    [],
  );

  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      close();
    };
    document.addEventListener("keydown", press);
    // Where the browser offers it, this is also the back gesture on Android.
    const { CloseWatcher } = window as { CloseWatcher?: new () => { onclose: (() => void) | null; destroy: () => void } };
    const watcher = CloseWatcher && new CloseWatcher();
    if (watcher) watcher.onclose = close;
    return () => {
      document.removeEventListener("keydown", press);
      watcher?.destroy();
    };
  }, [on]);

  return (
    <div ref={box} className="phone-full" data-testid="immersive" role="dialog" aria-modal="true" aria-label={`Messages, ${SITE.name}`} data-open={on} tabIndex={-1}>
      <div ref={sheet} className="phone-full-sheet">
        <Messages surface="immersive" live={on} onBack={close} />
      </div>
    </div>
  );
}
