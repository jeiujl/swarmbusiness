import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-5 text-[0.5625rem]",
  md: "size-7 text-2xs",
  lg: "size-10 text-base",
} as const;

/** Initials only. Decorative: the full name is always next to it. */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border bg-raised font-medium text-ink-2 select-none",
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
