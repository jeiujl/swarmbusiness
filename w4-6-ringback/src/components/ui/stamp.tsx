import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface StampProps {
  /** "Booked 8:30 PM". The rubber sets it in capitals. */
  children: ReactNode;
  /** The small line under it: "Marco D. on call". */
  detail?: ReactNode;
  /** Plays the hit. Set it when the job books, not when an old work order is opened. */
  hit?: boolean;
  className?: string;
}

/**
 * The rubber stamp on a booked work order. The one flourish in the product, so use it nowhere else.
 * Let WorkOrderSheet place it: the sheet keeps a clear bay so the ink never lands on writing.
 */
export function Stamp({ children, detail, hit = false, className }: StampProps) {
  return (
    <span className={cn("inline-block -rotate-5", className)}>
      <span
        className={cn(
          "block rounded-md border-3 border-green-700 px-3 pt-1.5 pb-2 text-green-700",
          hit && "animate-stamp",
        )}
      >
        <span className="block font-display text-2xl leading-none font-bold whitespace-nowrap uppercase">
          {children}
        </span>
        {detail && (
          <span className="mt-1 block font-mono text-xs leading-none font-medium whitespace-nowrap">
            {detail}
          </span>
        )}
      </span>
    </span>
  );
}
