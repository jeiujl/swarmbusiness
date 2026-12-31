"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Figures somebody has typed and not saved yet. A field with a button of its own
 * says so here while it is open. Whatever moves an order on calls saveTyped first,
 * so that what stands on the screen is what goes out.
 */

interface Typed {
  /** Saves it. When it cannot be saved, puts the cursor there, says why, and returns false. */
  save: () => boolean;
  /** Saves what can be saved as the field goes away, without a word. */
  keep?: () => void;
}

const open = new Set<RefObject<Typed>>();

/** False when something typed cannot be saved. The field says why. */
export const saveTyped = (): boolean => [...open].every(({ current }) => current.save());

/** For a page that closes its books as it goes away: what can be saved is saved before that. */
export const keepTyped = () => [...open].forEach(({ current }) => current.keep?.());

/** For the field. Someone who leaves the page, or this tab, takes what was typed along. */
export function useTyped(typed: Typed) {
  const latest = useRef(typed);
  useLayoutEffect(() => {
    latest.current = typed;
  });
  useEffect(() => {
    const keep = () => latest.current.keep?.();
    open.add(latest);
    window.addEventListener("pagehide", keep);
    return () => {
      open.delete(latest);
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, []);
}
