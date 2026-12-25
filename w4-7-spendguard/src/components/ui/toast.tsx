"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { DECISION_LOOK } from "@/components/decision/decision-look";
import { cn } from "@/lib/cn";
import type { Decision } from "@/lib/types";
import { announce } from "./announcer";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { useTopLayer } from "./top-layer";

export interface ToastInput {
  /** What just happened, in the same words as the button: "Purchase approved". */
  title: string;
  /** One more fact, if it helps: "Tokenquay, $4,800.00. Recorded in the audit log." */
  detail?: string;
  /** Only when the message is about a decision on a purchase. Adds the decision's icon in its color. */
  decision?: Decision;
  action?: { label: string; onClick: () => void };
}

interface ToastEntry extends ToastInput {
  id: number;
}

const NONE: readonly ToastEntry[] = [];
const MOST_AT_ONCE = 3;
const SHOWN_FOR = 5000;
/** Longer when there is something to press. */
const SHOWN_FOR_WITH_ACTION = 9000;

let entries = NONE;
let lastId = 0;
const listeners = new Set<() => void>();

function change(next: readonly ToastEntry[]) {
  entries = next;
  for (const listener of listeners) listener();
}

/** Confirms something a person just did. Also read out politely. Never the only place a result can be seen. */
export function toast(input: ToastInput) {
  lastId += 1;
  change([...entries, { ...input, id: lastId }].slice(-MOST_AT_ONCE));
  announce(input.detail ? `${input.title}. ${input.detail}` : input.title);
}

function dismiss(id: number) {
  change(entries.filter((entry) => entry.id !== id));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The shell renders this once. */
export function Toaster() {
  const shown = useSyncExternalStore(
    subscribe,
    () => entries,
    () => NONE,
  );
  const layer = useTopLayer();
  if (!layer || shown.length === 0) return null;

  // Below the top bar on a phone, clear of the tabs and of a drawer's buttons. Bottom left on a desktop, clear of
  // the drawer on the right.
  return createPortal(
    <section
      aria-label="Notifications"
      className={cn(
        "fixed inset-x-4 top-[calc(var(--shell-top)+0.5rem)] z-50 flex flex-col gap-2",
        "lg:inset-x-auto lg:top-auto lg:bottom-5 lg:left-[calc(var(--rail-width)+var(--gutter))] lg:w-90",
      )}
    >
      {shown.map((entry) => (
        <ToastItem key={entry.id} entry={entry} />
      ))}
    </section>,
    layer,
  );
}

function ToastItem({ entry }: { entry: ToastEntry }) {
  const [held, setHeld] = useState(false);
  const remaining = useRef(entry.action ? SHOWN_FOR_WITH_ACTION : SHOWN_FOR);

  useEffect(() => {
    if (held) return;
    const startedAt = performance.now();
    const timer = setTimeout(() => dismiss(entry.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= performance.now() - startedAt;
    };
  }, [held, entry.id]);

  const look = entry.decision ? DECISION_LOOK[entry.decision] : null;
  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={cn(
        "sheet appear flex items-start gap-2.5 rounded-lg border border-line-strong shadow-overlay",
        "py-2 pr-1.5 pl-3 max-lg:py-0.5",
      )}
    >
      {/* The first line and the icon are centered on the dismiss button, which is 44px tall on a phone. */}
      {look ? (
        <look.icon
          size={16}
          strokeWidth={2.25}
          aria-hidden
          className={cn("mt-1.5 shrink-0 max-lg:mt-3.5", look.text)}
        />
      ) : null}
      <div className="min-w-0 flex-1 py-1 max-lg:py-3">
        <p className="text-base font-medium">{entry.title}</p>
        {entry.detail ? <p className="mt-0.5 text-sm text-ink-2">{entry.detail}</p> : null}
        {entry.action ? (
          <Button
            size="sm"
            className="mt-2"
            onClick={() => {
              entry.action?.onClick();
              dismiss(entry.id);
            }}
          >
            {entry.action.label}
          </Button>
        ) : null}
      </div>
      <IconButton icon={X} label="Dismiss" size="sm" onClick={() => dismiss(entry.id)} />
    </div>
  );
}
