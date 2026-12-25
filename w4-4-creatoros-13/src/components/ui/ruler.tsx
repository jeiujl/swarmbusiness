import type { CSSProperties } from "react";

/**
 * The one way this product shows a score. A printer's rule with a tick for
 * every point (or every five, on the 0 to 100 one), a blue mark for where the
 * score is now and a grey one for where it started.
 */
export function Ruler({
  value,
  before,
  max = 100,
  size = "md",
  label,
}: {
  value: number;
  /** Where it was before. Draws a second, quieter mark. */
  before?: number;
  max?: number;
  /** `lg` adds the numbers underneath. */
  size?: "md" | "lg";
  /** Read out by screen readers: "Bio score". */
  label: string;
}) {
  const step = max > 40 ? 5 : 1;
  const major = max > 40 ? 50 : 5;
  const height = size === "lg" ? 22 : 12;
  let ticks = "M0 0.5H100";
  for (let point = 0; point <= max; point += step) {
    const isEnd = point === 0 || point === max;
    const depth = isEnd || point % major === 0 ? height : max > 40 && point % 10 === 0 ? height * 0.62 : height * 0.36;
    ticks += `M${((point / max) * 100).toFixed(3)} 0V${depth}`;
  }
  const at = (points: number): CSSProperties => ({ left: `${Math.min(100, Math.max(0, (points / max) * 100))}%` });

  return (
    <div
      role="img"
      aria-label={
        before === undefined ? `${label}: ${value} out of ${max}` : `${label}: ${value} out of ${max}, up from ${before}`
      }
      className="relative"
    >
      <div className="relative" style={{ height }}>
        <svg
          aria-hidden
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible text-edge"
        >
          <path d={ticks} fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
        {before !== undefined && before !== value && (
          <>
            <span
              aria-hidden
              className="absolute top-0 h-[3px] bg-ink/25"
              style={{ left: `${(Math.min(before, value) / max) * 100}%`, width: `${(Math.abs(value - before) / max) * 100}%` }}
            />
            <span
              aria-hidden
              className="absolute -top-1 w-[3px] -translate-x-1/2 bg-graphite"
              style={{ ...at(before), height: height + 4 }}
            />
          </>
        )}
        <span
          aria-hidden
          className="absolute -top-1.5 w-[5px] -translate-x-1/2 rounded-[1px] bg-ink transition-[left] duration-500 ease-draw"
          style={{ ...at(value), height: height + 10 }}
        />
      </div>
      {size === "lg" && (
        <div aria-hidden className="figures mt-3 flex justify-between text-xs text-graphite">
          <span>0</span>
          <span>{max / 2}</span>
          <span>{max}</span>
        </div>
      )}
    </div>
  );
}
