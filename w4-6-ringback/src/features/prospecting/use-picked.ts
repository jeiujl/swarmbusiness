"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const PARAM = "prospect";

/** Marks the history entry that opening the drawer made, so that closing it can go back over it. */
const OPENED = "prospectOpened";

/** Somebody holding an arrow key down passes a shop every few milliseconds. */
const SETTLE_MS = 200;

const isOpened = () => {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && OPENED in state;
};

function writeAddress(id: string | null, how: "pushState" | "replaceState"): void {
  const url = new URL(window.location.href);
  if (id === null) url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, id);
  if (url.href === window.location.href) return;
  try {
    window.history[how](how === "pushState" || isOpened() ? { [OPENED]: true } : null, "", url);
  } catch {
    // Safari refuses after too many changes in a row. Only the address falls behind, not the screen.
  }
}

interface Place {
  /** The picked shop, or whatever the address asked for. */
  id: string | null;
  /** What the address said last time. */
  seen: string | null;
  /** What this screen put there itself and has not seen come back yet. */
  wrote?: string | null;
}

/**
 * Which shop is picked. It follows `?prospect=`, so a link opens on a shop, and keeps the address up to
 * date in return. The pick itself is kept here because the address only answers a moment later. Needs a
 * Suspense boundary, because it reads the address.
 */
export function usePicked(wide: boolean) {
  const asked = useSearchParams().get(PARAM);
  const [place, setPlace] = useState<Place>({ id: asked, seen: asked });
  if (asked !== place.seen) {
    // A link or the Back button wins. The echo of our own change must not undo a pick made since.
    setPlace({ id: asked === place.wrote ? place.id : asked, seen: asked });
  }

  const { id, seen } = place;
  useEffect(() => {
    if (!wide || id === null || id === seen) return;
    const timer = setTimeout(() => {
      setPlace((now) => ({ ...now, wrote: id }));
      writeAddress(id, "replaceState");
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [wide, id, seen]);

  /** On a phone the shop opens over the list, so the Back button has to close it again. */
  const pick = useCallback(
    (next: string) => {
      setPlace((now) => ({ ...now, id: next, wrote: wide ? now.wrote : next }));
      if (!wide) writeAddress(next, isOpened() ? "replaceState" : "pushState");
    },
    [wide],
  );

  const close = useCallback(() => {
    setPlace((now) => ({ ...now, id: null, wrote: null }));
    if (isOpened()) window.history.back();
    else writeAddress(null, "replaceState");
  }, []);

  return { id, pick, close };
}
