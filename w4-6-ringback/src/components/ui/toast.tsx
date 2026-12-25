"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

export interface ToastOptions {
  /** Adds an Undo button and leaves the note up longer. */
  undo?: () => void;
  /** Any other single follow-up. Ignored when `undo` is set. */
  action?: { label: string; onSelect: () => void };
}

interface ToastNote {
  id: number;
  message: string;
  action: { label: string; onSelect: () => void } | null;
}

const PLAIN_MS = 4500;
const ACTION_MS = 9000;
const MOST_AT_ONCE = 3;

/* The notes live outside React so that any event handler can call toast(). */

const NONE: readonly ToastNote[] = [];
let notes: readonly ToastNote[] = NONE;
/** Mounted outlets, oldest first. The last one shows the notes. */
let outlets: readonly string[] = [];
let lastId = 0;
const listeners = new Set<() => void>();

function publish() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Confirms something that already happened, in the words of the button that did it: "Copy message"
 * then "Message copied". Never the only place a problem is reported.
 */
export function toast(message: string, { undo, action }: ToastOptions = {}): number {
  lastId += 1;
  const note: ToastNote = {
    id: lastId,
    message,
    action: undo ? { label: "Undo", onSelect: undo } : (action ?? null),
  };
  // Pressing the same button twice restarts the note instead of stacking copies.
  notes = [...notes.filter((item) => item.message !== message), note].slice(-MOST_AT_ONCE);
  publish();
  return note.id;
}

export function dismissToast(id: number): void {
  if (!notes.some((note) => note.id === id)) return;
  notes = notes.filter((note) => note.id !== id);
  publish();
}

/**
 * Where notes appear. AppShell mounts one for the page and every open Dialog and Drawer brings its
 * own, because an open dialog covers the page and silences everything behind it.
 */
export function Toaster({ className }: { className?: string }) {
  const id = useId();
  const shown = useSyncExternalStore(
    subscribe,
    () => notes,
    () => NONE,
  );
  const active = useSyncExternalStore(
    subscribe,
    () => outlets.at(-1) === id,
    () => false,
  );

  useEffect(() => {
    outlets = [...outlets, id];
    publish();
    return () => {
      outlets = outlets.filter((outlet) => outlet !== id);
      publish();
    };
  }, [id]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className={cn(
        "pointer-events-none fixed inset-x-3.5 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+14px)] z-50 flex flex-col items-center gap-2 md:bottom-6 print:hidden",
        className,
      )}
    >
      {active && shown.map((note) => <Note key={note.id} note={note} />)}
    </div>
  );
}

function Note({ note }: { note: ToastNote }) {
  const [held, setHeld] = useState(false);
  const left = useRef(note.action ? ACTION_MS : PLAIN_MS);

  // The countdown stops while somebody is reading or reaching for the button.
  useEffect(() => {
    if (held) return;
    const started = Date.now();
    const timer = setTimeout(() => dismissToast(note.id), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(1500, left.current - (Date.now() - started));
    };
  }, [held, note.id]);

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="surface-paper pointer-events-auto flex max-w-full animate-toast items-center gap-1 rounded-md border-2 border-navy-950 py-1 pr-1 pl-3.5"
    >
      <p className="py-1.5 pr-2 font-medium">{note.message}</p>
      {note.action && (
        <button
          type="button"
          onClick={() => {
            note.action?.onSelect();
            dismissToast(note.id);
          }}
          className="tap-target h-8 rounded-sm px-2.5 font-display text-lg leading-none font-bold text-hivis-700 hover:bg-hivis-100"
        >
          {note.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => dismissToast(note.id)}
        className="tap-target grid size-8 shrink-0 place-items-center rounded-sm text-muted hover:bg-steel-100 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
