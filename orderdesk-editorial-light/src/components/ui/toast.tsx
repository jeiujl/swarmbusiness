"use client";

import { CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { IconButton } from "./button";

export interface Toast {
  title: string;
  body?: string;
  tone?: "good" | "check" | "neutral";
  /** One thing to do about it: undo, or go and look. */
  action?: { label: string; run: () => void };
}

const useToasts = create<{ toasts: (Toast & { key: number })[] }>(() => ({ toasts: [] }));
let nextKey = 0;

const dismiss = (key: number) =>
  useToasts.setState(({ toasts }) => ({ toasts: toasts.filter((t) => t.key !== key) }));

/** Confirms something that just happened. Use it for results, not for warnings about the order. */
export const toast = (message: Toast) =>
  useToasts.setState(({ toasts }) => ({ toasts: [...toasts.slice(-2), { ...message, key: nextKey++ }] }));

const ICON = {
  good: <CircleCheck aria-hidden="true" className="size-4 text-good" />,
  check: <TriangleAlert aria-hidden="true" className="size-4 text-check" />,
  neutral: <Info aria-hidden="true" className="size-4 text-ink-2" />,
};

function ToastCard({ toast: t }: { toast: Toast & { key: number } }) {
  useEffect(() => {
    // Long enough to read and to reach an action by keyboard.
    const timer = window.setTimeout(() => dismiss(t.key), t.action ? 9000 : 5000);
    return () => window.clearTimeout(timer);
  }, [t]);

  return (
    <li className="pointer-events-auto flex w-[360px] max-w-[calc(100vw-2rem)] animate-settle items-start gap-3 rounded-panel bg-paper p-3.5 shadow-pop">
      <span className="mt-0.5 shrink-0">{ICON[t.tone ?? "good"]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium">{t.title}</p>
        {t.body ? <p className="mt-0.5 text-small text-ink-2">{t.body}</p> : null}
        {t.action ? (
          <button
            type="button"
            onClick={() => {
              dismiss(t.key);
              t.action!.run();
            }}
            className="mt-1.5 text-small font-medium text-carbon hover:underline"
          >
            {t.action.label}
          </button>
        ) : null}
      </div>
      <IconButton
        label="Dismiss"
        icon={<X className="size-3.5" />}
        onClick={() => dismiss(t.key)}
        className="-mt-1 -mr-1 size-7"
      />
    </li>
  );
}

/** Mounted once, by the shell. */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <ol
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
    >
      {toasts.map((t) => (
        <ToastCard key={t.key} toast={t} />
      ))}
    </ol>
  );
}
