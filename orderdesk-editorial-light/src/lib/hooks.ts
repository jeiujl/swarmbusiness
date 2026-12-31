"use client";

import { useSearchParams } from "next/navigation";
import {
  startTransition,
  useCallback,
  useMemo,
  useOptimistic,
  useSyncExternalStore,
} from "react";
import { today, watchDay } from "@/lib/session";

const never = () => () => {};

/**
 * Now, to the day: the moment this browser session started, or a moment of the
 * day it has become since. Null while the page is still the server's HTML.
 * Anything showing a date must handle null and let the real value arrive after
 * hydration.
 */
export const useNow = (): Date | null => useSyncExternalStore(watchDay, today, () => null);

/** False in server HTML and on the first client render, true after. */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    watchMotion,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );

/** Decides between the Command and Ctrl labels. Assumes Ctrl until hydrated. */
export const useIsMac = (): boolean =>
  useSyncExternalStore(
    never,
    () => /mac|iphone|ipad/i.test(navigator.platform),
    () => false,
  );

/**
 * Filters kept in the address bar, so a filtered list can be linked to and
 * survives a reload and the back button. Values equal to the default stay out
 * of the URL. The page has to render the component inside <Suspense>.
 */
export function useFilters<T extends Record<string, string>>(
  defaults: T,
): [filters: T, change: (next: Partial<T>) => void] {
  const params = useSearchParams();
  // Next follows the address in a transition, a beat behind. Without showing the new
  // value at once, a search field bound to it would drop letters.
  const [query, show] = useOptimistic(params.toString());
  const filters = useMemo(() => {
    const current = new URLSearchParams(query);
    return Object.fromEntries(
      Object.entries(defaults).map(([key, fallback]) => [key, current.get(key) ?? fallback]),
    ) as T;
  }, [query, defaults]);
  const change = useCallback(
    (next: Partial<T>) => {
      const current = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(next)) {
        if (value === undefined || value === defaults[key]) current.delete(key);
        else current.set(key, value);
      }
      const search = current.toString();
      startTransition(() => {
        show(search);
        // Next keeps useSearchParams in step with this without a server round trip.
        window.history.replaceState(null, "", window.location.pathname + (search && `?${search}`));
      });
    },
    [defaults, show],
  );
  return [filters, change];
}
