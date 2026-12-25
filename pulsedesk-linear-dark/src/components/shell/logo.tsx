import { cn } from "@/lib/utils";
import { COLORS } from "./brand";

/** Four ticks of the ruler, on a 16 by 16 grid: three seconds pass, the fourth is answered. */
const WAITING = "M1 9h2v5H1zM5 9h2v5H5zM9 9h2v5H9z";
const ANSWERED = "M13 2h2v12h-2z";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={cn("size-4 shrink-0", className)}
    >
      <path d={WAITING} className="fill-ink forced-colors:fill-[CanvasText]" />
      <path d={ANSWERED} className="fill-answered" />
    </svg>
  );
}

/** The same mark for generated images, which have no stylesheet. Give it a multiple of 16. */
export function LogoImage({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      <path d={WAITING} fill={COLORS.ink} />
      <path d={ANSWERED} fill={COLORS.answered} />
    </svg>
  );
}
