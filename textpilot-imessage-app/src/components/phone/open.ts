import { flushSync } from "react-dom";
import { isSmallScreen } from "@/lib/sim/page";
import { sim } from "@/lib/sim/store";

/**
 * Open the thread ready to type: full screen, or in the corner of a big one.
 * iOS only brings its keyboard up for a focus that happens during the tap
 * itself, so this can't wait for an effect.
 */
export function openToType() {
  const small = isSmallScreen();
  flushSync(() => (small ? sim().setImmersive(true) : sim().setDock(true)));
  document.querySelector<HTMLElement>(`[data-testid="${small ? "immersive" : "dock"}"] textarea`)?.focus({ preventScroll: true });
}
