"use client";

import { CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { sentences } from "@/lib/sentences";
import { IconButton } from "./button";

export interface Toast {
  title: string;
  body?: string;
  tone?: "good" | "check" | "neutral";
  /** One thing to do about it: undo, or go and look. */
  action?: { label: string; run: () => void };
  /** For a question: the other answer. It then waits until it is answered or put away. */
  other?: string;
  /** For something nobody may miss. It waits until it is put away. */
  stays?: boolean;
}

interface Queue {
  toasts: (Toast & { key: number })[];
  /** Last thing said to screen readers only. */
  said: string;
}

const useQueue = create<Queue>(() => ({ toasts: [], said: "" }));
let nextKey = 0;

const dismiss = (key: number) =>
  useQueue.setState(({ toasts }) => ({ toasts: toasts.filter((t) => t.key !== key) }));

/**
 * Tells screen readers about a change that sighted people can see for themselves:
 * "Line 3 accepted", "12 requests shown".
 */
export const announce = (words: string) =>
  // The same words twice in a row are still news. A trailing no-break space makes them differ.
  useQueue.setState(({ said }) => ({ said: said === words ? `${words}\u00a0` : words }));

/** Confirms something that just happened. Use it for results, not for warnings about the order. Returns the way to take it off again. */
export const toast = (message: Toast): (() => void) => {
  const key = nextKey++;
  useQueue.setState(({ toasts }) => {
    const passing = toasts.filter((t) => !t.stays).slice(-2);
    // Saying it again takes the place of the one that is still there.
    const kept = toasts.filter((t) => (t.stays ? t.body !== message.body || t.title !== message.title : passing.includes(t)));
    return { toasts: [...kept, { ...message, key }] };
  });
  announce(sentences(message.title, message.body));
  return () => dismiss(key);
};

const ICON = {
  good: <CircleCheck aria-hidden="true" className="size-4 text-good" />,
  check: <TriangleAlert aria-hidden="true" className="size-4 text-check" />,
  neutral: <Info aria-hidden="true" className="size-4 text-ink-2" />,
};

const ANSWER = "rounded-tag text-small font-medium text-carbon hover:underline touch:min-h-10";

/** An answer takes its own button away. The keyboard goes back to where it was, or to the page. */
const giveBack = (from: Element | null) =>
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    const to = from instanceof HTMLElement && from.isConnected ? from : document.querySelector<HTMLElement>("main");
    to?.focus({ preventScroll: true });
  });

function ToastCard({ toast: t }: { toast: Toast & { key: number } }) {
  // Nobody should have to race a clock they are reading or reaching for.
  const [held, setHeld] = useState(false);
  const from = useRef<Element | null>(null);
  const answer = (run?: () => void) => {
    dismiss(t.key);
    run?.();
    giveBack(from.current);
  };
  useEffect(() => {
    if (held || t.other || t.stays) return;
    const timer = window.setTimeout(() => dismiss(t.key), t.action ? 9000 : 5000);
    return () => window.clearTimeout(timer);
  }, [t, held]);

  return (
    <li
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget)) from.current = relatedTarget;
        setHeld(true);
      }}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex w-[360px] max-w-[calc(100vw-2rem)] animate-pop items-start gap-3 rounded-panel bg-paper p-3.5 shadow-pop"
    >
      <span className="mt-0.5 shrink-0">{ICON[t.tone ?? "good"]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium">{t.title}</p>
        {t.body ? <p className="mt-0.5 text-small text-pretty text-ink-2">{t.body}</p> : null}
        {t.action ? (
          <div className="mt-1.5 flex gap-5">
            <button type="button" onClick={() => answer(t.action!.run)} className={ANSWER}>
              {t.action.label}
            </button>
            {t.other ? (
              <button type="button" onClick={() => answer()} className={ANSWER}>
                {t.other}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <IconButton
        label="Dismiss"
        icon={<X className="size-3.5" />}
        onClick={() => answer()}
        className="-mt-1 -mr-1 size-7"
      />
    </li>
  );
}

/** Mounted once, by the shell. */
export function Toaster() {
  const { toasts, said } = useQueue();
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const box = list.current;
    if (!box) return;
    const open = box.matches(":popover-open");
    const covered = document.querySelector("dialog[open]") != null;
    // Closing and opening again lifts the list over a dialog that opened since.
    if (open && (toasts.length === 0 || covered)) box.hidePopover();
    if (toasts.length > 0 && (!open || covered)) box.showPopover();
  }, [toasts]);

  return (
    <>
      <p role="status" className="sr-only">
        {said}
      </p>
      <ol
        ref={list}
        popover="manual"
        aria-label="Notifications"
        className="toasts pointer-events-none fixed m-0 flex-col gap-2 overflow-visible bg-transparent open:flex"
      >
        {toasts.map((t) => (
          <ToastCard key={t.key} toast={t} />
        ))}
      </ol>
    </>
  );
}
