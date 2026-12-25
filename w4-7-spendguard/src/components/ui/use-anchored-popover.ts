"use client";

import { type RefObject, useLayoutEffect, useRef } from "react";
import { type Align, placePopover, type Side } from "./place-popover";

/**
 * Lifts an element into the browser's top layer beside an anchor, so no scrolling pane can clip it and it shows
 * above an open dialog. Give the returned ref to an element with `popover="manual"` that is rendered only while open.
 */
export function useAnchoredPopover<E extends HTMLElement>(
  anchor: RefObject<Element | null>,
  { open, side = "bottom", align = "start", gap = 4 }: { open: boolean; side?: Side; align?: Align; gap?: number },
): RefObject<E | null> {
  const popover = useRef<E>(null);

  useLayoutEffect(() => {
    const element = popover.current;
    if (!open || !element) return;
    // Browsers without the popover API still show it: it is a fixed element with a high z-index.
    element.showPopover?.();

    const place = () => {
      const target = anchor.current;
      if (!target) return;
      // The height it wants, which is not the one it has when an earlier placement cut it short.
      const height = element.scrollHeight + element.offsetHeight - element.clientHeight;
      const size = { width: element.offsetWidth, height };
      const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
      const position = placePopover(target.getBoundingClientRect(), size, view, { side, align, gap, margin: 8 });
      element.style.left = `${Math.round(position.left)}px`;
      element.style.top = `${Math.round(position.top)}px`;
      element.style.maxHeight = `${Math.floor(position.maxHeight)}px`;
    };
    // The page and any pane may scroll the anchor away. Scrolling a long menu itself moves nothing.
    const onScroll = (event: Event) => {
      if (!element.contains(event.target as Node)) place();
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [anchor, open, side, align, gap]);

  return popover;
}
