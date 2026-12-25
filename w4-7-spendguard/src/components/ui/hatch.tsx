import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * A fill of diagonal lines for spend that is still waiting, so it reads as "not settled yet" without its color.
 * Drawn as an SVG pattern. Give the parent a size and `relative`.
 */
export function Hatch({ tone, className }: { tone: "review" | "deny"; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("absolute inset-0 size-full", className)}>
      <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="2" height="4" className={tone === "deny" ? "fill-deny" : "fill-review"} />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
