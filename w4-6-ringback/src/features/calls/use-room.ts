"use client";

import { useSyncExternalStore } from "react";

/** Tailwind's `lg` and `xl`. */
const TABLE = "(width >= 64rem)";
const FULL = "(width >= 80rem)";

/** A list of calls, a table with the essentials, or a table with a column for everything. */
export type Room = "list" | "table" | "full";

function subscribe(changed: () => void) {
  const queries = [TABLE, FULL].map((query) => window.matchMedia(query));
  for (const query of queries) query.addEventListener("change", changed);
  return () => {
    for (const query of queries) query.removeEventListener("change", changed);
  };
}

function measure(): Room {
  if (!window.matchMedia(TABLE).matches) return "list";
  return window.matchMedia(FULL).matches ? "full" : "table";
}

/** Only one of the three is drawn. Hiding the others would double a page of several hundred rows. */
export function useRoom(): Room {
  return useSyncExternalStore(subscribe, measure, () => "list" as const);
}
