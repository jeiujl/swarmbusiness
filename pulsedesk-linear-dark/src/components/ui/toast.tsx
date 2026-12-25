"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { create } from "zustand";
import type { Tone } from "@/lib/types";
import { uid } from "@/lib/utils";
import { Dot } from "./badge";
import { IconButton } from "./button";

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

function ToastCard({ item }: { item: ToastItem }) {
  const [held, setHeld] = useState(false);
  const duration = item.durationMs ?? (item.action ? 8000 : 4500);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss(item.id), duration);
    return () => clearTimeout(timer);
  }, [held, duration, item.id]);

  return (
    <li
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex w-full animate-rise-in items-start gap-2.5 rounded-lg bg-raised py-2 pr-2 pl-3 shadow-pop"
    >
      {item.tone && <Dot tone={item.tone} className="mt-2.5" />}
      <div className="min-w-0 flex-1 py-1">
        <p className="text-sm font-medium">{item.title}</p>
        {item.description && <p className="text-sm text-ink-2">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            dismiss(item.id);
          }}
          className="h-7 shrink-0 rounded-md border px-2 text-xs font-medium hover:border-line-strong pointer-coarse:h-10 pointer-coarse:px-3"
        >
          {item.action.label}
        </button>
      )}
      <IconButton icon={X} label="Dismiss" size="sm" onClick={() => dismiss(item.id)} />
    </li>
  );
}

/** Mounted once by the shell. Sits above the phone tab bar and the presenter overlay. */
export function Toaster() {
  const items = useToasts((state) => state.items);
  return (
    <ol
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-[calc(var(--presenter-h)+1rem)] left-4 z-70 flex flex-col gap-2 max-md:bottom-[calc(var(--presenter-h)+4.5rem)] md:left-auto md:w-88"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </ol>
  );
}
