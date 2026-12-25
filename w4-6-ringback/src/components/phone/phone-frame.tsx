import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/time";
import type { LocalIso } from "@/lib/types";
import { SimulationNote } from "./simulation-note";

export interface PhoneFrameProps {
  /** The clock in the status bar. */
  time: LocalIso;
  /** Who the texts are from: the shop's full name. */
  title: string;
  subtitle?: string;
  /** Usually a Thread. It gets the space between the header and the label and scrolls inside it. */
  children: ReactNode;
  className?: string;
}

/**
 * The homeowner's phone. Give it a height through `className` or let a grid stretch it. It fills a
 * narrow column and stays phone-sized in a wide one. The simulation label is part of the frame, so a
 * conversation cannot be shown without it.
 */
export function PhoneFrame({
  time,
  title,
  subtitle = "Text message",
  children,
  className,
}: PhoneFrameProps) {
  return (
    <section
      aria-label="The caller's phone"
      className={cn(
        "mx-auto flex min-h-0 w-full max-w-md min-w-0 rounded-phone border border-navy-700 bg-handset p-2",
        className,
      )}
    >
      <div className="surface-paper flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-screen bg-steel-50">
        <div
          aria-hidden="true"
          className="flex items-center justify-between px-5 pt-2.5 font-mono text-xs font-semibold"
        >
          {/* A phone shows the time without AM or PM. */}
          <span>{formatTime(time).replace(/ [AP]M$/, "")}</span>
          <StatusIcons />
        </div>
        <header className="border-b border-line px-4 pt-1.5 pb-2.5 text-center">
          <h2 className="truncate text-lg font-semibold">{title}</h2>
          <p className="text-xs text-muted">{subtitle}</p>
        </header>
        {children}
        <SimulationNote />
      </div>
    </section>
  );
}

function StatusIcons() {
  return (
    <svg viewBox="0 0 46 12" className="h-3 w-[2.875rem]" fill="currentColor">
      <rect x="0" y="8" width="3" height="4" rx=".6" />
      <rect x="4.5" y="5.5" width="3" height="6.5" rx=".6" />
      <rect x="9" y="3" width="3" height="9" rx=".6" />
      <rect x="13.5" y=".5" width="3" height="11.5" rx=".6" />
      <rect x="22.5" y="1.5" width="20" height="9.5" rx="2.5" fill="none" stroke="currentColor" />
      <rect x="24.3" y="3.3" width="12.5" height="5.9" rx="1.1" />
      <path d="M43.9 4.3v4a2 2 0 0 0 0-4z" />
    </svg>
  );
}
