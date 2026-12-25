"use client";

import { X } from "lucide-react";
import { type FocusEvent, useEffect, useRef, useState } from "react";
import { create } from "zustand";
import type { Tone } from "@/lib/types";
import { uid } from "@/lib/utils";
import { Dot } from "./badge";
import { Button, IconButton } from "./button";

export interface ToastInput {
  /** What happened, in the same words as the button that did it: "Moved to Booked". */
  title: string;
  description?: string;
  tone?: Tone;
  action?: { label: string; onClick: () => void };
  /** Stays longer when there is something to press. */
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
}

const MAX_VISIBLE = 3;
const UNDO = "Undo";

const useToasts = create<{ items: ToastItem[] }>()(() => ({ items: [] }));

function dismiss(id: string): void {
  useToasts.setState((state) => ({ items: state.items.filter((item) => item.id !== id) }));
}

export function toast(input: ToastInput): string {
  const id = uid("toast");
  useToasts.setState((state) => ({
    items: [...state.items, { ...input, id }].slice(-MAX_VISIBLE),
  }));
  return id;
}

/** Presses the newest "Undo" still on screen, for Cmd+Z. */
export function undoLatest(): void {
  const item = useToasts.getState().items.findLast(({ action }) => action?.label === UNDO);
  if (!item) return;
  item.action?.onClick();
  dismiss(item.id);
}

function ToastCard({ item }: { item: ToastItem }) {
  const [held, setHeld] = useState(false);
  const cameFrom = useRef<HTMLElement | null>(null);
  const duration = item.durationMs ?? (item.action ? 8000 : 4500);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss(item.id), duration);
    return () => clearTimeout(timer);
  }, [held, duration, item.id]);

  const onFocus = (event: FocusEvent<HTMLElement>) => {
    setHeld(true);
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !event.currentTarget.contains(from)) cameFrom.current = from;
  };

  /* The pressed button is about to disappear, so put focus back where it came from. */
  const close = () => {
    dismiss(item.id);
    if (cameFrom.current?.isConnected) cameFrom.current.focus({ preventScroll: true });
  };

  return (
    <li
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={onFocus}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex w-full animate-rise-in items-start gap-2.5 rounded-lg bg-raised py-2 pr-2 pl-3 shadow-pop pointer-coarse:items-center"
    >
      {item.tone && <Dot tone={item.tone} className="mt-2.75 pointer-coarse:mt-0" />}
      <div className="min-w-0 flex-1 py-1">
        <p className="text-sm font-medium wrap-break-word">{item.title}</p>
        {item.description && (
          <p className="text-sm wrap-break-word text-ink-2">{item.description}</p>
        )}
      </div>
      {item.action && (
        <Button
          size="sm"
          onClick={() => {
            item.action?.onClick();
            close();
          }}
        >
          {item.action.label}
        </Button>
      )}
      <IconButton icon={X} label="Dismiss" size="sm" onClick={close} />
    </li>
  );
}

/** Mounted once by the shell. Sits above everything docked to the bottom edge. */
export function Toaster() {
  const items = useToasts((state) => state.items);
  return (
    <ol
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-[calc(var(--dock-h)+1rem)] left-4 z-70 flex flex-col gap-2 max-md:right-3 max-md:bottom-[calc(var(--dock-h)+0.75rem)] max-md:left-3 md:left-auto md:w-88"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </ol>
  );
}
