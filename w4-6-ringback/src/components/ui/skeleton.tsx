import { cn } from "@/lib/cn";

/**
 * A blank the size of what is about to be there. It does not shimmer: the wait is one frame, and only
 * four things in the product move by themselves. Give it the width and height of the real content.
 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block rounded-xs bg-blank", className)} />;
}
