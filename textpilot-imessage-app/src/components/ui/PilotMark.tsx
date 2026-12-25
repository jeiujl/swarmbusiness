import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * TextPilot's face: an attitude indicator. The wings stay level while the
 * horizon banks behind them, exactly like the instrument. Set `busy` while it
 * is working on something and the horizon starts to sway.
 */
export function PilotMark({
  size = 40,
  busy = false,
  className,
  title,
}: {
  size?: number | string;
  busy?: boolean;
  className?: string;
  title?: string;
}) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 60 60"
      width={size}
      height={size}
      className={cn("pilot-mark shrink-0", className)}
      data-busy={busy}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <clipPath id={`${id}c`}>
          <circle cx="30" cy="30" r="30" />
        </clipPath>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7ED3FF" />
          <stop offset="1" stopColor="#2AA2FF" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0A74F0" />
          <stop offset="1" stopColor="#0757C4" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <g className="pilot-horizon">
          <rect x="-30" y="-40" width="120" height="70.5" fill={`url(#${id}s)`} />
          <rect x="-30" y="30" width="120" height="70" fill={`url(#${id}g)`} />
        </g>
      </g>
      <g fill="#fff">
        <rect x="11" y="28" width="13.5" height="4" rx="2" />
        <rect x="35.5" y="28" width="13.5" height="4" rx="2" />
        <circle cx="30" cy="30" r="2.7" />
      </g>
    </svg>
  );
}
