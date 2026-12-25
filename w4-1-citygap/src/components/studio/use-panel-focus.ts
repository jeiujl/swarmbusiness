import { useEffect, useRef, type RefObject } from "react";

/**
 * Keeps the keyboard in the panel when the control it was on goes away with the old content.
 * Attach the ref to the element that is mounted again for each `contentKey`.
 */
export function usePanelFocus(contentKey: string): RefObject<HTMLDivElement | null> {
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef(contentKey);
  useEffect(() => {
    if (last.current === contentKey) return;
    last.current = contentKey;
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  }, [contentKey]);
  return panel;
}
