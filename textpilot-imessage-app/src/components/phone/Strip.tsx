"use client";

import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { sim, useSim } from "@/lib/sim/store";
import { Mic, Up } from "./glyphs";
import { openToType } from "./open";
import { Said } from "./Said";
import { useAway } from "./useAway";

/**
 * The composer on a small screen: always there, along the bottom of the window.
 * It stands exactly where the real one will be, so opening the thread looks like
 * unrolling it from here.
 */
export function Strip() {
  const draft = useSim((s) => s.draft);
  const busy = useSim((s) => s.busy);
  const started = useSim((s) => s.world.turn > 0);
  const immersive = useSim((s) => s.immersive);
  const away = useAway(64);
  const gone = immersive || away.over || away.busy || away.writing;

  // With a conversation going there is something to read first. The keyboard would cover it.
  const open = () => (started && !draft ? sim().setImmersive(true) : openToType());

  return (
    <div className="phone-strip" data-testid="dock" data-gone={gone} data-under={immersive || undefined} inert={gone}>
      <button type="button" onClick={open}>
        <span className="phone-strip-face">
          <PilotMark size={44} busy={busy} />
        </span>
        <span className="phone-strip-field phone-pane">
          {draft ? <span className="phone-said phone-said-line">{draft}</span> : <Said hint={`Text ${SITE.name}`} />}
          {draft ? (
            <span className="phone-strip-send" aria-hidden="true">
              <Up />
            </span>
          ) : (
            <Mic />
          )}
        </span>
      </button>
    </div>
  );
}
