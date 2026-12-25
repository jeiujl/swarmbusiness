"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { isSmallScreen } from "@/lib/sim/page";
import { sim, useSim } from "@/lib/sim/store";
import { CompanionPanel } from "./CompanionPanel";
import { Sheet } from "./sheet";

const close = () => sim().setDrawer(false);

/** Everything it knows, over whatever page you're on: from the side on a big screen, from the bottom on a small one. */
export function CompanionSheet() {
  const open = useSim((s) => s.drawer.open);
  // It's still there while it leaves.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  return shown ? <Dialog onGone={() => setShown(false)} /> : null;
}

/** About how long it takes to come to rest. */
const COMING = 420;

function Dialog({ onGone }: { onGone: () => void }) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  const { open, section } = useSim((s) => s.drawer);
  const [full, setFull] = useState(false);
  const [sheet] = useState(() => new Sheet(setFull));

  // Before the panel inside it starts looking around: it asks how much of itself can be seen.
  useLayoutEffect(() => {
    const el = dialog.current!;
    const detach = sheet.attach(el, close);

    const show = () => {
      const page = document.documentElement;
      el.inert = false;
      if (!el.open) {
        page.style.setProperty("--drawer-bar", `${innerWidth - page.clientWidth}px`);
        el.showModal();
      }
      box.current!.focus({ preventScroll: true });
      sheet.enter();
    };
    /** The page gets its keyboard and its clicks back at once. What's left is only the sheet going. */
    const hide = () => {
      if (el.open) el.close();
      el.inert = true;
      sheet.leave(() => gone.current());
    };

    if (sim().drawer.open) show();
    // Straight from the store, so the dialog has let go before whatever closed it moves the focus somewhere new.
    const unsubscribe = useSim.subscribe((s, p) => {
      if (s.drawer.open !== p.drawer.open) return s.drawer.open ? show() : hide();
      if (!s.drawer.open || !isSmallScreen()) return;
      // On a small screen the thread is behind this, so a text sent from here gets it out of the way.
      const texted = s.world.log.length > p.world.log.length && s.world.log.at(-1)!.t === "text";
      if (texted || (s.immersive && !p.immersive)) close();
    });
    return () => {
      unsubscribe();
      detach();
    };
  }, [sheet]);

  return (
    <dialog
      ref={dialog}
      className="drawer-dialog"
      aria-labelledby={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={close}
    >
      <div className="drawer-scrim" onClick={close} />
      <div ref={box} className="drawer-sheet" data-testid="companion" tabIndex={-1}>
        <CompanionPanel titleId={title} active={open} section={section} wait={COMING} holder={sheet} onClose={close} />
        <button type="button" className="drawer-grip" aria-label={full ? "Make it shorter" : "Make it taller"} />
      </div>
    </dialog>
  );
}
