import { cn } from "@/lib/utils";

const WIDTH = 96;
const HEIGHT = 28;
const PAD = 3;

/** Shape of a trend beside its number. Decorative: the number and change are in text. */
export function Sparkline({
  values,
  since = 0,
  className,
}: {
  values: number[];
  /** Position of the first value that counts. What came before is drawn quieter. */
  since?: number;
  className?: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, i) => [
    PAD + (i / (values.length - 1)) * (WIDTH - PAD * 2),
    HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2),
  ]);
  const line = (part: number[][]) =>
    part.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn(
        "h-7 w-24 overflow-visible *:[polyline]:fill-none *:[polyline]:stroke-[1.5]",
        className,
      )}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {since > 0 && <polyline points={line(points.slice(0, since + 1))} className="stroke-ink-4" />}
      <polyline points={line(points.slice(since))} className="stroke-ink-2" />
      <circle cx={lastX} cy={lastY} r={2.5} className="fill-ink forced-colors:fill-[CanvasText]" />
    </svg>
  );
}
