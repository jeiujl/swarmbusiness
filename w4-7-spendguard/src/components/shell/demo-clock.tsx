import { Tooltip } from "@/components/ui/tooltip";
import { formatTime, formatWeekday } from "@/lib/time";
import type { Iso } from "@/lib/types";

/** "Thu, Dec 17, 10:40 AM ET" */
export function formatClock(clock: Iso, zoneLabel: string): string {
  return `${formatWeekday(clock)}, ${formatTime(clock)} ${zoneLabel}`;
}

export function DemoClock({ clock, zoneLabel, className }: { clock: Iso; zoneLabel: string; className?: string }) {
  return (
    <Tooltip content="The demo has its own clock. It moves when a request arrives or someone makes a change." side="bottom">
      <p className={className}>
        <span className="sr-only">Demo clock: </span>
        <time dateTime={clock} className="figure text-sm whitespace-nowrap text-ink-2">
          {formatClock(clock, zoneLabel)}
        </time>
      </p>
    </Tooltip>
  );
}
