import { Hand } from "lucide-react";
import { cn } from "@/lib/utils";

/** The AI stopped and a person has to take it from here. Says why. */
export function NeedsPerson({
  reason,
  isShort = false,
  isMark = false,
  className,
}: {
  reason: string;
  /** Two lines at most, for cards and rows. */
  isShort?: boolean;
  /** Only says that a person is needed, where there is no room for why. */
  isMark?: boolean;
  className?: string;
}) {
  return (
    <span
      title={isMark ? reason : undefined}
      className={cn("flex min-w-0 items-start gap-1.5 text-waiting-ink", className)}
    >
      <Hand aria-hidden className="mt-[0.15em] size-3.5 shrink-0" strokeWidth={1.75} />
      <span className={cn("min-w-0", isShort && "line-clamp-2")}>
        <span className={isMark ? undefined : "sr-only"}>Needs a person</span>
        <span className="sr-only">: </span>
        <span className={isMark ? "sr-only" : undefined}>{reason}</span>
      </span>
    </span>
  );
}
