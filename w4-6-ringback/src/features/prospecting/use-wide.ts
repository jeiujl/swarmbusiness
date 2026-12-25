"use client";

import { useSyncExternalStore } from "react";

/** Tailwind's `xl`: from here on the details stand beside the list instead of in a drawer. */
const QUERY = "(width >= 80rem)";

function subscribe(changed: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}

/** True when the list and the details fit side by side. */
export function useWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
