"use client";

import { useSyncExternalStore } from "react";
import { Button, IconButton } from "./button";

/**
 * Small messages about something that just happened.
 *
 *   announce("Copied");                                    screen readers only
 *   toast("Maya is back to the start.", { label: "Undo", run: undo });
 *
 * One at a time, and a toast with something to press stays until it is closed.
 */
interface ToastAction {
  label: string;
  run: () => void;
}

interface Toast {
  id: number;
  text: string;
  action?: ToastAction;
}

interface Messages {
  spoken: string;
  toast: Toast | null;
}

const NOTHING: Messages = { spoken: "", toast: null };
const SHOWN_MS = 6000;

let messages = NOTHING;
let lastId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function change(next: Partial<Messages>) {
  messages = { ...messages, ...next };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function announce(text: string) {
  // The same words twice in a row are only read out if something changed.
  change({ spoken: messages.spoken === text ? `${text}\u00A0` : text });
}

export function toast(text: string, action?: ToastAction) {
  clearTimeout(timer);
  announce(action ? `${text} ${action.label} is at the end of the page.` : text);
  change({ toast: { id: ++lastId, text, action } });
  if (!action) timer = setTimeout(dismissToast, SHOWN_MS);
}

function dismissToast() {
  clearTimeout(timer);
  change({ toast: null });
}

/** The studio layout has one of these. Nothing else needs to render it. */
export function Toaster() {
  const { spoken, toast: shown } = useSyncExternalStore(
    subscribe,
    () => messages,
    () => NOTHING,
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex px-4 pb-20 lg:pb-6 lg:pl-72">
      <p aria-live="polite" className="sr-only">
        {spoken}
      </p>
      {shown && (
        <div
          key={shown.id}
          className="pointer-events-auto flex min-h-12 max-w-xl items-center gap-4 rounded-md border border-edge bg-sheet py-1 pr-1.5 pl-4 shadow-lift"
        >
          <p className="py-1.5 text-sm font-medium text-ink">{shown.text}</p>
          {shown.action && (
            <Button
              look="quiet"
              size="sm"
              onClick={() => {
                shown.action?.run();
                dismissToast();
              }}
            >
              {shown.action.label}
            </Button>
          )}
          <IconButton icon="close" label="Close this message" look="plain" onClick={dismissToast} />
        </div>
      )}
    </div>
  );
}
