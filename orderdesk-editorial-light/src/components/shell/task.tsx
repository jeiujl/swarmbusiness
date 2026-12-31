"use client";

import clsx from "clsx";
import { useEffect, useRef, type ReactNode } from "react";
import { Button, Stepper } from "@/components/ui";
import { useSettling } from "@/lib/settling";

/**
 * The frame of a task that takes the whole window: where you are in it, one step
 * at a time, and a way out. Used by the morning run and the price file import.
 */
export function TaskWindow({
  title,
  note,
  steps,
  current,
  onGo,
  aside,
  leave,
  onLeave,
  children,
}: {
  title: string;
  /** What this one is about, quietly after the title: "12 requests". */
  note?: ReactNode;
  steps: string[];
  /** steps.length when all are done. */
  current: number;
  onGo?: (step: number) => void;
  aside?: ReactNode;
  /** The word on the way out: "Leave", or "Close" once it is done. */
  leave: string;
  onLeave: () => void;
  children: ReactNode;
}) {
  return (
    <div className="@container flex h-full flex-col print:block">
      <header className="flex h-14 shrink-0 items-center justify-between gap-6 border-b border-line px-6 max-sm:gap-3 max-sm:px-4">
        <h1 className="w-56 shrink-0 truncate font-semibold @max-[60rem]:sr-only">
          {title}
          {note ? <span className="ml-2 font-normal text-ink-3">{note}</span> : null}
        </h1>
        <Stepper
          label={title}
          steps={steps}
          current={current}
          onGo={onGo}
          className="min-w-0 max-w-[36rem] flex-1 max-sm:[&_button]:min-w-10 max-sm:[&_button]:justify-center"
        />
        <div className="flex w-56 shrink-0 items-center justify-end gap-3 @max-[60rem]:w-auto">
          {aside}
          <Button variant="quiet" size="sm" onClick={onLeave} className="max-sm:-mr-2.5">
            {leave}
          </Button>
        </div>
      </header>
      {children}
    </div>
  );
}

/** Heading of a step. Takes focus as it appears, so reading and keys go on from there. */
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
  const settling = useSettling();
  return (
    <>
      <div className={clsx("min-h-0 flex-1 overflow-y-auto", className)} {...settling}>
        {children}
      </div>
      <footer
        {...settling}
        className="page-foot flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-6 py-3 max-sm:px-4 print:hidden"
      >
        <div className="min-w-0 text-ink-2">{status}</div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{actions}</div>
      </footer>
    </>
  );
}

/** The column a step's words and lists stand in. */
export const StepBody = ({ wide = false, children }: { wide?: boolean; children: ReactNode }) => (
  <div
    className={clsx(
      "@container mx-auto w-full px-6 pt-10 pb-12 max-sm:px-4 max-sm:pt-6 print:px-0 print:pt-6 print:pb-0",
      wide ? "max-w-[80rem]" : "max-w-[64rem]",
    )}
  >
    {children}
  </div>
);
