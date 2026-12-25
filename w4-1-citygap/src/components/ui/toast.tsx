"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { IconButton } from "./button";
import { cn } from "./cn";

export type ToastTone = "neutral" | "error";

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
}

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let nextId = 1;

function dismiss(id: number) {
  useToasts.setState((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
}

/** Short confirmation of something the person just did, such as "Exported 236 rows". */
export function toast(
  message: string,
  options: { tone?: ToastTone; action?: Toast["action"] } = {},
): void {
  const id = nextId++;
  useToasts.setState((state) => ({
    toasts: [
      ...state.toasts.slice(-2),
      { id, message, tone: options.tone ?? "neutral", action: options.action },
    ],
  }));
}

function ToastItem({ item }: { item: Toast }) {
  useEffect(() => {
    if (item.tone === "error") return;
    const timer = setTimeout(() => dismiss(item.id), item.action ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [item]);

  return (
    <li
      className={cn(
        "pointer-events-auto flex items-center gap-3 rounded-md border bg-raised py-1.5 pr-1.5 pl-4 text-body shadow-lift",
        item.tone === "error" ? "border-danger text-danger" : "border-rule-strong",
      )}
    >
      <span className="py-1">{item.message}</span>
      {item.action ? (
        <button
          type="button"
          className="rounded-xs px-1.5 py-1 font-medium underline underline-offset-3 hover:bg-hover"
          onClick={() => {
            item.action?.run();
            dismiss(item.id);
          }}
        >
          {item.action.label}
        </button>
      ) : null}
      <IconButton label="Dismiss" size="sm" onClick={() => dismiss(item.id)}>
        <X size={14} aria-hidden="true" />
      </IconButton>
    </li>
  );
}

export function Toaster() {
  const toasts = useToasts((state) => state.toasts);
  return (
    <ol
      aria-live="polite"
      /* The bottom of the map belongs to the title block and the phone's panel, so messages drop from the top. On small screens they stay clear of the search field, which floats there. */
      className="pointer-events-none fixed inset-x-0 top-[calc(var(--header)+4.25rem)] z-50 flex flex-col items-center gap-2 px-4 md:top-[calc(var(--header)+5.5rem)] lg:top-[calc(var(--header)+0.5rem)] print:hidden"
    >
      {toasts.map((item) => (
        <ToastItem key={item.id} item={item} />
      ))}
    </ol>
  );
}
