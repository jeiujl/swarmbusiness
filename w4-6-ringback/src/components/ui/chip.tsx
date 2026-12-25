import { X } from "lucide-react";
import type { Ref } from "react";
import { cn } from "@/lib/cn";

const TONE = {
  plain: "bg-steel-100 text-navy-950",
  red: "bg-red-100 text-red-700",
  orange: "bg-hivis-100 text-hivis-700",
} as const;

export interface ChipProps {
  label: string;
  /** `red` for emergency words, `orange` for after hours, `plain` for the rest. */
  tone?: keyof typeof TONE;
  /** Adds a remove button named "Remove {label}". */
  onRemove?: () => void;
  removeRef?: Ref<HTMLButtonElement>;
  className?: string;
}

/** A short word or place name on a tag. White panels only. */
export function Chip({ label, tone = "plain", onRemove, removeRef, className }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-full items-center rounded-xs",
        onRemove ? "pl-2.5 pointer-coarse:h-10" : "px-2.5",
        TONE[tone],
        className,
      )}
    >
      <span className="truncate">{label}</span>
      {onRemove && (
        <button
          ref={removeRef}
          type="button"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
          className="tap-target grid h-full w-7 shrink-0 place-items-center rounded-r-xs opacity-70 hover:bg-navy-950/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:-outline-offset-2 pointer-coarse:w-10"
        >
          <X aria-hidden="true" strokeWidth={2.4} className="size-3.5" />
        </button>
      )}
    </span>
  );
}
