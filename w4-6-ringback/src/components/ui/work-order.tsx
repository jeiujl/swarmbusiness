import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/time";
import type { ArrivalSlot } from "@/lib/types";

export interface WorkOrderSheetProps {
  /** WorkOrderFields. */
  children: ReactNode;
  /**
   * A Stamp, or null before there is one. Its bay is kept clear either way, so nothing moves when the
   * stamp comes down. Leave it out for a sheet that is never stamped.
   */
  stamp?: ReactNode;
  className?: string;
}

/** The body of a work order: two columns of ruled fields and a clear bay for the stamp. */
export function WorkOrderSheet({ children, stamp, className }: WorkOrderSheetProps) {
  return (
    <div className={cn("flex flex-1 flex-col px-4 pt-0.5", className)}>
      <dl className="grid grid-cols-2 gap-x-4">{children}</dl>
      {stamp !== undefined && (
        <div className="flex min-h-24 flex-1 items-end justify-end pt-2 pr-1 pb-4">{stamp}</div>
      )}
    </div>
  );
}

export interface WorkOrderFieldProps {
  label: string;
  /** What has been written in. Empty leaves the line blank, like a form nobody has filled in yet. */
  children?: ReactNode;
  /** Runs the full width of the sheet. */
  wide?: boolean;
  /** Rules the line in orange: RingBack wrote this just now. */
  fresh?: boolean;
  className?: string;
}

/** One ruled line on a work order. */
export function WorkOrderField({
  label,
  children,
  wide = false,
  fresh = false,
  className,
}: WorkOrderFieldProps) {
  const blank = children === undefined || children === null || children === "";
  return (
    <div
      className={cn(
        "min-w-0 border-b pt-2 pb-1.5",
        wide && "col-span-2",
        fresh ? "border-hivis" : "border-line",
        className,
      )}
    >
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 min-h-5 font-semibold [overflow-wrap:anywhere]">
        {blank ? <span className="sr-only">Not filled in yet</span> : children}
      </dd>
    </div>
  );
}

export interface SlotChoicesProps {
  slots: readonly ArrivalSlot[];
  picked: ArrivalSlot | null;
}

/** The arrival times on offer, with the one the caller took filled in. */
export function SlotChoices({ slots, picked }: SlotChoicesProps) {
  return (
    <span className="flex flex-wrap gap-2 pt-1 pb-0.5">
      {slots.map((slot) => {
        const taken = slot.start === picked?.start;
        return (
          <span
            key={slot.start}
            className={cn(
              "rounded-sm border px-2.5 pt-1 pb-1.5 font-display text-lg leading-none font-semibold",
              taken ? "border-navy-950 bg-navy-950 text-white" : "border-edge text-ink",
            )}
          >
            {formatTime(slot.start)}
            {taken && <span className="sr-only">, picked</span>}
          </span>
        );
      })}
    </span>
  );
}
