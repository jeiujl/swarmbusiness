"use client";

import type { RefObject } from "react";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { useSim } from "@/lib/sim/store";
import { Back, Close, Disclose, Video } from "./glyphs";
import type { Surface } from "./screen";

type HeaderProps = {
  surface: Surface;
  /** Shows the details sheet, and gets the focus back when it closes. */
  contact: RefObject<HTMLButtonElement | null>;
  video: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
  onContact: () => void;
  onVideo: () => void;
};

/** Three pieces of glass and a face, with nothing behind them but the thread. */
export function Header({ surface, contact, video, onBack, onContact, onVideo }: HeaderProps) {
  const busy = useSim((s) => s.busy);
  // On the drawn phone it leads nowhere, so only people who can see it give are offered it.
  const idle = surface === "phone";
  return (
    <header className="phone-header">
      <button
        type="button"
        className="phone-round glass"
        data-at="start"
        aria-label={surface === "dock" ? "Close" : "Back"}
        aria-hidden={idle || undefined}
        tabIndex={idle ? -1 : undefined}
        onPointerDown={idle ? (e) => e.preventDefault() : undefined}
        onClick={onBack}
      >
        {surface === "dock" ? <Close /> : <Back style={{ marginLeft: -2.5 }} />}
      </button>
      <button ref={contact} type="button" className="phone-contact" aria-label={`${SITE.name}, contact details`} aria-haspopup="dialog" onClick={onContact}>
        <PilotMark size={surface === "dock" ? 48 : 60} busy={busy} />
        <span className="phone-name glass">
          {SITE.name}
          <Disclose />
        </span>
      </button>
      {surface !== "dock" && (
        <button ref={video} type="button" className="phone-round glass" data-at="end" aria-label="Video call" onClick={onVideo}>
          <Video />
        </button>
      )}
    </header>
  );
}
