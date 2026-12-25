"use client";

import { useSyncExternalStore } from "react";

interface Announcement {
  id: number;
  text: string;
}

const SILENCE: Announcement = { id: 0, text: "" };
let latest = SILENCE;
const listeners = new Set<() => void>();

/** Reads a message out politely, without showing it. For changes a sighted person sees happen: "Purchase approved". */
export function announce(text: string) {
  latest = { id: latest.id + 1, text };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The shell renders one of these, and so does every dialog, because a screen reader ignores the page behind an open
 * dialog. Screens call `announce` and never render their own.
 */
export function LiveRegion() {
  const message = useSyncExternalStore(
    subscribe,
    () => latest,
    () => SILENCE,
  );
  return (
    <div role="status" aria-live="polite" className="sr-only">
      {/* The key makes a repeated message a new node, so it is read again. */}
      <span key={message.id}>{message.text}</span>
    </div>
  );
}
