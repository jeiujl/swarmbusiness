import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Says what one mark stands for. */
export function Tip({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="tooltip"
      className={cn(
        "pointer-events-none w-max rounded-md bg-raised px-2.5 py-1.5 text-xs shadow-pop",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A tip next to its mark. It slides from left-aligned to right-aligned across the
 * chart, so it never leaves it, whatever the mark or the width of the screen.
 */
export function ChartTip({
  x,
  y,
  width,
  below = false,
  children,
}: {
  /** The mark, in px from the top left of the chart. */
  x: number;
  y: number;
  /** Width of the chart. */
  width: number;
  below?: boolean;
  children: ReactNode;
}) {
  return (
    <Tip
      className={cn("absolute z-20 max-w-[min(18rem,80%)]", below ? "mt-2" : "-mt-2")}
      style={{
        left: x,
        top: y,
        transform: `translate(${(-100 * x) / width}%, ${below ? 0 : -100}%)`,
      }}
    >
      {children}
    </Tip>
  );
}
