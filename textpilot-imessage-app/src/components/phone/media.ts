"use client";

import { useCallback, useSyncExternalStore } from "react";
import { SMALL_SCREEN } from "@/lib/sim/page";

/** A media query as state. False on the server and for the first paint. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

export const useSmallScreen = () => useMedia(SMALL_SCREEN);

/** A mouse or trackpad, so typing happens on a keyboard of its own. */
export const useFinePointer = () => useMedia("(hover: hover) and (pointer: fine)");
