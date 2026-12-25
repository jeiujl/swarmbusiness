import { cn } from "@/lib/cn";
import type { CheckStatus } from "@/lib/types";
import { TICK_FILL, TICK_HEIGHT, TICK_WIDTH, tickShape } from "./strip-geometry";

/** `approve` is for spend that went through, in statements and legends. A single passed check stays neutral. */
export type TickStatus = CheckStatus | "approve";

/**
 * One tick of the policy strip, on its own: the key beside a rule name, a statement line or a legend entry. It is
 * exactly as tall as its tick, so in a row with `items-baseline` it stands on the line like a letter.
 */
export function TickKey({ status, className }: { status: TickStatus; className?: string }) {
  const shape = status === "approve" ? "pass" : status;
  const height = TICK_HEIGHT[shape];
  return (
    <svg
      width={TICK_WIDTH}
      height={height}
      aria-hidden
      className={cn("shrink-0", status === "approve" ? "fill-approve" : TICK_FILL[status], className)}
    >
      <rect {...tickShape(shape, 0, height)} />
    </svg>
  );
}
