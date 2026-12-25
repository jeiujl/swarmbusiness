"use client";

import clsx from "clsx";
import { Timer } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { spend } from "@/lib/desk";
import { duration } from "@/lib/format";
import { useDesk } from "@/lib/store";
import { DONE, useSession } from "./session";

/** Heading of a step or a question. Takes focus as it appears, so reading and keys go on from there. */
export function Landing({ children, className }: { children: ReactNode; className?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h2 ref={heading} tabIndex={-1} className={clsx("text-title font-semibold text-balance outline-none", className)}>
      {children}
    </h2>
  );
}

/** One step: its content scrolls, and what moves it forward stays in reach. */
export function Step({
  children,
  status,
  actions,
  className,
}: {
  children: ReactNode;
  /** What the step comes to so far, beside the buttons. */
  status?: ReactNode;
  actions: ReactNode;
  className?: string;
}) {
  return (
    <>
      <div className={clsx("min-h-0 flex-1 overflow-y-auto", className)}>{children}</div>
      <footer className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-6 py-3 max-sm:px-4">
        <div className="min-w-0 text-ink-2">{status}</div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>
      </footer>
    </>
  );
}

const everySecond = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};

function secondsNow(): number {
  const { spent, step } = useSession.getState();
  const { run } = useDesk.getState();
  return Math.round(spent + (run && step !== DONE ? spend(run).seconds : 0));
}

/** Time spent on the run so far. Pauses by itself when nothing happens for two minutes. */
export function Elapsed() {
  const seconds = useSyncExternalStore(everySecond, secondsNow, () => 0);
  return (
    <p className="flex items-center gap-1.5 text-small whitespace-nowrap text-ink-2">
      <Timer aria-hidden="true" className="size-4 text-ink-3" />
      <span className="sr-only">Time spent: {duration(seconds)}</span>
      <span aria-hidden="true">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
    </p>
  );
}
