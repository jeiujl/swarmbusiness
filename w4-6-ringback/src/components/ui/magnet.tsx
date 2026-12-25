import { cn } from "@/lib/cn";

export interface MagnetProps {
  /** The tech as written on the board: "Marco D." Null draws the empty spot. */
  name: string | null;
  className?: string;
}

/** A tech's magnet. Navy on paper, white on the console, so it stands out from either. */
export function Magnet({ name, className }: MagnetProps) {
  if (name === null) {
    return (
      <span
        className={cn(
          "inline-flex rounded-xs border border-dashed border-field-edge px-2 pt-0.5 pb-1 text-xs text-muted",
          className,
        )}
      >
        No tech yet
      </span>
    );
  }
  return (
    <span
      className={cn(
        "magnet inline-flex rounded-xs bg-ink px-2 pt-1 pb-1.5 font-display text-md leading-none font-semibold whitespace-nowrap text-field",
        className,
      )}
    >
      {name}
    </span>
  );
}
