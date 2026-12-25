import clsx from "clsx";
import type { ReactNode } from "react";
import type { ConfidenceBand } from "@/lib/types";

export type Tone = "neutral" | "good" | "check" | "stop" | "carbon";

const TONE: Record<Tone, string> = {
  neutral: "border-line bg-desk text-ink-2",
  good: "border-good-line bg-good-wash text-good",
  check: "border-check-line bg-check-wash text-check",
  stop: "border-stop-line bg-stop-wash text-stop",
  carbon: "border-carbon-line bg-carbon-wash text-carbon",
};

/** A short state label. Colour never carries the meaning alone; the words do. */
export function Badge({
  tone = "neutral",
  icon,
  className,
  children,
}: {
  tone?: Tone;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={clsx(
        "inline-flex h-5.5 shrink-0 items-center gap-1 rounded-tag border px-1.5 text-micro font-medium whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

const BAND: Record<ConfidenceBand, { tone: Tone; bars: number; label: string }> = {
  high: { tone: "good", bars: 3, label: "High confidence" },
  check: { tone: "check", bars: 2, label: "Worth a check" },
  low: { tone: "stop", bars: 1, label: "Low confidence" },
  none: { tone: "stop", bars: 0, label: "No match" },
};

export const confidenceLabel = (band: ConfidenceBand) => BAND[band].label;

/** Three bars like signal strength, so the level reads without colour. */
function SignalBars({ filled }: { filled: number }) {
  return (
    <svg width="11" height="10" viewBox="0 0 11 10" aria-hidden="true" className="shrink-0">
      {[4, 7, 10].map((height, i) => (
        <rect
          key={height}
          x={i * 4}
          y={10 - height}
          width="3"
          height={height}
          rx="0.75"
          fill="currentColor"
          opacity={i < filled ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

export function ConfidenceBadge({
  confidence,
  band,
  className,
}: {
  /** 0 to 100 */
  confidence: number;
  band: ConfidenceBand;
  className?: string;
}) {
  const { tone, bars, label } = BAND[band];
  return (
    <span title={label} className={className}>
      <Badge tone={tone} icon={<SignalBars filled={bars} />} className="gap-1.5">
        {band === "none" ? "No match" : `${Math.round(confidence)}%`}
        {band === "none" ? null : <span className="sr-only"> match, {label.toLowerCase()}</span>}
      </Badge>
    </span>
  );
}
