"use client";

import { useMemo, useSyncExternalStore } from "react";

const never = () => () => {};
const currentDay = () => new Date().toDateString();
const noDay = () => null;

/** The current calendar day, or null while the page prerenders, where there is no clock. */
export function useToday(): Date | null {
  const day = useSyncExternalStore(never, currentDay, noDay);
  return useMemo(() => (day === null ? null : new Date(day)), [day]);
}
