"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { sessionStart } from "@/lib/session";

const never = () => () => {};

/**
 * The moment this browser session started, or null while the page is still the
 * server's HTML. Anything showing a date must handle null and let the real
 * value arrive after hydration.
 */
export const useNow = (): Date | null => useSyncExternalStore(never, sessionStart, () => null);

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
  const filters = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(defaults).map(([key, fallback]) => [key, params.get(key) ?? fallback]),
      ) as T,
    [params, defaults],
  );
  const change = useCallback(
    (next: Partial<T>) => {
      const query = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(next)) {
        if (value === undefined || value === defaults[key]) query.delete(key);
        else query.set(key, value);
      }
      const search = query.size ? `?${query}` : "";
      // Next keeps useSearchParams in step with this without a server round trip.
      window.history.replaceState(null, "", window.location.pathname + search);
    },
    [defaults],
  );
  return [filters, change];
}
