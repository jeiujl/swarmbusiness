"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The address that led nowhere. The server renders one page for all of them, so it can't know which. */
export function Address() {
  const path = useSyncExternalStore(
    never,
    () => decode(location.pathname),
    () => null,
  );
  return path ? `take me to ${path}` : "take me to that page";
}

/** Long enough to recognise a typo, short enough to still look like a text. */
function decode(path: string): string {
  let clean = path;
  try {
    clean = decodeURIComponent(path);
  } catch {
    // Not valid encoding. Show it the way it came.
  }
  return clean.length > 60 ? `${clean.slice(0, 60)}…` : clean;
}
