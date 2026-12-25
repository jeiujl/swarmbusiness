import type { MouseEvent } from "react";

/** A click that should act in place. With a modifier key or the middle button, a link belongs to the browser. */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}
