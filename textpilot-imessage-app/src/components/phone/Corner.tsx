"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { sim, useSim } from "@/lib/sim/store";
import { Messages } from "./Messages";
import { openToType } from "./open";
import { Said } from "./Said";
import { prefersCalm } from "./spring";
import { useAway } from "./useAway";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const close = () => sim().setDock(false);

/** The thread once the phone has scrolled away: a line in the corner, and all of it when that is tapped. */
export function Corner() {
  const open = useSim((s) => s.dock);
  const inView = useSim((s) => s.phoneInView);
  const started = useSim((s) => s.world.turn > 0);
  const busy = useSim((s) => s.busy);
  const { over } = useAway(76);
  const pill = useRef<HTMLButtonElement>(null);
  const on = started && !inView && !open && !over;
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  // As wide as what it says. It only grows and shrinks when that changes, not for the dots in between.
  useEffect(() => {
    const el = pill.current!;
    const fit = () => {
      const line = el.querySelector<HTMLElement>(".phone-fresh-now > .phone-said-line");
      if (line) el.style.setProperty("--said", `${Math.ceil(line.scrollWidth)}px`);
    };
    fit();
    const changed = new MutationObserver(fit);
    changed.observe(el, { childList: true, subtree: true, characterData: true });
    return () => changed.disconnect();
  }, []);

  return (
    <div className="phone-corner" data-testid="dock">
      <button ref={pill} type="button" className="phone-pill phone-pane" data-on={on} inert={!on} aria-expanded={open} onClick={openToType}>
        <PilotMark size={36} busy={busy} />
        <span className="sr-only">Open the thread:</span>
        <Said />
      </button>
      {shown && <Panel open={open} pill={pill} onGone={() => setShown(false)} />}
    </div>
  );
}

function Panel({ open, pill, onGone }: { open: boolean; pill: RefObject<HTMLButtonElement | null>; onGone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  const move = useRef<Animation | null>(null);

  // Opens out of the pill and folds back into it. Changing your mind halfway turns it round where it is.
  useLayoutEffect(() => {
    const el = sheet.current!;
    const { offsetWidth: width, offsetHeight: height } = el;
    const calm = prefersCalm();
    const whole = "inset(0px 0px 0px 0px round 28px)";
    const small = calm ? whole : `inset(${height - 52}px 0px 0px ${width - Math.max(52, pill.current!.offsetWidth)}px round 26px)`;
    const { clipPath, opacity } = getComputedStyle(el);
    const midway = move.current?.playState === "running" ? { clipPath, opacity } : null;
    move.current?.cancel();
    const next = open
      ? el.animate([midway ?? { clipPath: small, opacity: 0 }, { opacity: 1, offset: calm ? 0.99 : 0.2 }, { clipPath: whole, opacity: 1 }], { duration: calm ? 160 : 440, easing: EASE })
      : el.animate([midway ?? { clipPath: whole, opacity: 1 }, { opacity: 1, offset: calm ? 0.01 : 0.55 }, { clipPath: small, opacity: 0 }], { duration: calm ? 160 : 320, easing: EASE, fill: "forwards" });
    move.current = next;
    if (open) return;
    if (box.current!.contains(document.activeElement)) pill.current!.focus({ preventScroll: true });
    next.finished.then(gone.current, () => {});
  }, [open, pill]);
  useLayoutEffect(() => () => move.current?.cancel(), []);

  useEffect(() => {
    if (!open) return;
    const press = (e: KeyboardEvent) => {
      const here = e.target === document.body || box.current!.contains(e.target as Node);
      if (e.key !== "Escape" || e.defaultPrevented || !here) return;
      e.preventDefault();
      close();
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [open]);

  return (
    <div ref={box} className="phone-panel" role="dialog" aria-label={`Messages, ${SITE.name}`} data-open={open} inert={!open}>
      <div ref={sheet} className="phone-panel-sheet">
        <Messages surface="dock" live={open} onBack={close} />
      </div>
    </div>
  );
}
