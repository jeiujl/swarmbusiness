import type { CSSProperties } from "react";

/** Where a number sits on a ruler, as a CSS length. */
function at(points: number, max: number): string {
  return `${Math.min(100, Math.max(0, (points / max) * 100))}%`;
}

/** A tick for every point on short scales, for every five on the 0 to 100 one. */
function ticks(max: number, height: number): string {
  const long = max > 40;
  const step = long ? 5 : 1;
  let path = "M0 0.5H100";
  for (let point = 0; point <= max; point += step) {
    const isMajor = point === 0 || point === max || point % (long ? 50 : 5) === 0;
    const isMiddle = long && point % 10 === 0;
    const depth = height * (isMajor ? 1 : isMiddle ? 0.62 : 0.36);
    path += `M${((point / max) * 100).toFixed(3)} 0V${depth.toFixed(1)}`;
  }
  return path;
}

/** The bare scale, for anything that draws its own marks on top. */
export function RulerScale({ max = 100, height = 12 }: { max?: number; height?: number }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="absolute inset-0 size-full overflow-visible text-edge"
    >
      <path d={ticks(max, height)} fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * The one way this product shows a score. A printer's rule with a blue mark for
 * where the score is now and a grey one for where it started.
 */
export function Ruler({
  value,
  before,
  max = 100,
  size = "md",
  label,
  settle = false,
}: {
  value: number;
  /** Where it was before. Draws a second, quieter mark. */
  before?: number;
  max?: number;
  /** `lg` adds the numbers underneath. */
  size?: "md" | "lg";
  /** Read out by screen readers: "Bio score". Leave it out when the same numbers are written next to the ruler. */
  label?: string;
  /** Slides the marks in from zero. Keep it for the moment a voice is locked. */
  settle?: boolean;
}) {
  const height = size === "lg" ? 22 : 12;
  const moved = before !== undefined && before !== value;
  const motion = settle ? "ruler-settle" : "transition-[left,width] duration-500 ease-draw";
  const spoken = `${label}: ${value} out of ${max}${moved ? `, was ${before}` : ""}`;
  const place = (points: number, extra: number): CSSProperties => ({ left: at(points, max), height: height + extra });

  return (
    <div {...(label ? { role: "img", "aria-label": spoken } : { "aria-hidden": true })} className="relative">
      <div className="relative" style={{ height }}>
        <RulerScale max={max} height={height} />
        {moved && (
          <>
            <span
              className={`absolute top-0 h-[3px] bg-ink/30 ${motion}`}
              style={{ left: at(Math.min(before, value), max), width: at(Math.abs(value - before), max) }}
            />
            <span className={`absolute -top-1 w-[3px] -translate-x-1/2 bg-graphite ${motion}`} style={place(before, 4)} />
          </>
        )}
        <span className={`absolute -top-1.5 w-[5px] -translate-x-1/2 rounded-[1px] bg-ink ${motion}`} style={place(value, 10)} />
      </div>
      {size === "lg" && (
        <div aria-hidden className="figures mt-3 grid grid-cols-3 text-xs text-graphite">
          <span>0</span>
          <span className="text-center">{max / 2}</span>
          <span className="text-right">{max}</span>
        </div>
      )}
    </div>
  );
}
