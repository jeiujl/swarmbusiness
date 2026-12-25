import { cn } from "@/lib/utils";

const WIDTH = 96;
const HEIGHT = 28;
const PAD = 3;

/** Shape of a trend beside its number. Decorative: the number and change are in text. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, i) => [
    PAD + (i / (values.length - 1)) * (WIDTH - PAD * 2),
    HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2),
  ]);
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn("h-7 w-24 overflow-visible", className)}
    >
      <polyline
        points={points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="var(--color-ink-3)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={lastX} cy={lastY} r={2.5} fill="var(--color-ink)" />
    </svg>
  );
}
