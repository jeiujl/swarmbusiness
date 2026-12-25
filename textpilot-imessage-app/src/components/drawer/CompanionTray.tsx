"use client";

import { useEffect, useId, useRef } from "react";
import { useMedia } from "@/components/phone/media";
import { cn } from "@/lib/cn";
import { WIDE_SCREEN } from "@/lib/sim/page";
import { sim, useSim } from "@/lib/sim/store";
import { useNewCount } from "./companion";
import { CompanionPanel } from "./CompanionPanel";
import { NewCount } from "./Count";
import { isCalm } from "./springs";

/** Remembers that the visitor would rather have it closed. */
const KEY = "tp-tray";

function keepClosed(closed: boolean) {
  try {
    if (closed) localStorage.setItem(KEY, "closed");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is off. It will open by itself again next time.
  }
}

function wasClosed() {
  try {
    return localStorage.getItem(KEY) === "closed";
  } catch {
    return false;
  }
}

/** Time to take in the phone first. */
const SOON = 700;
/** If nobody has texted by now, nobody is about to. */
const LATE = 9000;
/** As long as the page takes to step aside for it. */
const SLIDE = 620;

/**
 * The companion beside the phone in the hero. It lives behind the phone's right
 * edge, and slides out the first time there's something for it to keep track of.
 */
export function CompanionTray({ className }: { className?: string }) {
  const title = useId();
  const wide = useMedia(WIDE_SCREEN);
  const ready = useSim((s) => s.ready);
  const open = useSim((s) => s.tray);
  const inView = useSim((s) => s.phoneInView);
  const covered = useSim((s) => s.drawer.open);
  const answered = useSim((s) => s.world.messages.some((m) => m.from === "pilot" && m.turn > 0));
  const count = useNewCount();
  const body = useRef<HTMLElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const introduced = useRef(false);

  useEffect(() => {
    if (open) introduced.current = true;
    if (!wide || !ready || !inView || introduced.current || wasClosed()) return;
    const quiet = isCalm() || new URLSearchParams(location.search).get("auto") === "0";
    // Answered already means a thread brought back after a reload, or one that just started.
    const wait = answered ? 0 : quiet ? SOON : LATE;
    const timer = setTimeout(() => sim().setTray(true), wait);
    return () => clearTimeout(timer);
  }, [wide, ready, inView, open, answered]);

  const pull = () => {
    keepClosed(false);
    sim().setTray(true);
    // Once it can take it. Until then it's hidden and inert.
    requestAnimationFrame(() => body.current?.focus({ preventScroll: true }));
  };
  const push = () => {
    keepClosed(true);
    sim().setTray(false);
    requestAnimationFrame(() => handle.current?.focus({ preventScroll: true }));
  };

  return (
    <div className={cn("drawer-tray", className)} data-open={open}>
      <div className="drawer-tray-window">
        {wide && ready && (
          <aside
            ref={body}
            className="drawer-tray-body"
            // One companion at a time. While the sheet is out over the page, it's that one.
            data-testid={covered ? undefined : "companion"}
            aria-labelledby={title}
            tabIndex={-1}
            inert={!open}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !e.defaultPrevented) push();
            }}
          >
            <CompanionPanel titleId={title} active={open && inView && !covered} wait={SLIDE} onClose={push} />
          </aside>
        )}
      </div>
      <button ref={handle} type="button" className="drawer-handle" inert={open} aria-label={count ? `What it remembers, ${count} new` : "What it remembers"} onClick={pull}>
        What it remembers
        <NewCount n={count} />
      </button>
    </div>
  );
}
