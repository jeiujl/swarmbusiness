import { cn } from "@/lib/cn";
import { URGENCY_LABEL } from "@/lib/labels";
import type { Urgency } from "@/lib/types";
import { FlagIcon } from "./flag-icon";

export interface UrgencyFlagProps {
  urgency: Urgency;
  /**
   * `inline` for tickets and tables. `block` for the work order: the only solid red block in the
   * product. `icon` for tight rows: draws the pennant for emergencies and nothing for the rest.
   */
  variant?: "inline" | "block" | "icon";
  className?: string;
}

export function UrgencyFlag({ urgency, variant = "inline", className }: UrgencyFlagProps) {
  const label = URGENCY_LABEL[urgency];
  const emergency = urgency === "emergency";

  if (variant === "icon") {
    if (!emergency) return null;
    return (
      <span className={cn("inline-flex text-red-700", className)}>
        <FlagIcon className="size-3" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  if (variant === "block") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-sm px-2.5 pt-1 pb-1.5 font-display text-lg leading-none font-bold",
          emergency ? "bg-emergency text-white" : "bg-steel-100 text-navy-950",
          className,
        )}
      >
        {emergency && <FlagIcon className="size-3 translate-y-px" />}
        {label}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs whitespace-nowrap",
        emergency ? "font-semibold text-red-700" : "font-medium text-steel-500",
        className,
      )}
    >
      {emergency && <FlagIcon className="size-3" />}
      {label}
    </span>
  );
}
