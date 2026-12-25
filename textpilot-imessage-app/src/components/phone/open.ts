import { flushSync } from "react-dom";
import { sim } from "@/lib/sim/store";

/**
 * Open Messages full screen, ready to type. iOS only brings its keyboard up for
 * a focus that happens during the tap itself, so this can't wait for an effect.
 */
export function openToType() {
  flushSync(() => sim().setImmersive(true));
  document.querySelector<HTMLElement>('[data-testid="immersive"] textarea')?.focus({ preventScroll: true });
}
