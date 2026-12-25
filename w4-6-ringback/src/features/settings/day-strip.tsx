import { cn } from "@/lib/cn";
import { opensOn } from "@/lib/hours";
import type { MissedMark } from "@/lib/settings-effects";
import type { DayHours } from "@/lib/types";

const DAY_MINUTES = 24 * 60;
const across = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`;
const minutesOf = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  return hours * 60 + minutes;
};

/** Lane 0 runs through the middle, 1 above it and 2 below. */
const LANE_TOP = ["50%", "24%", "76%"] as const;

const SCALE = [
  { hour: 0, label: "12 AM" },
  { hour: 6, label: "6 AM" },
  { hour: 12, label: "12 PM" },
  { hour: 18, label: "6 PM" },
  { hour: 24, label: "12 AM" },
];

/**
 * One weekday from midnight to midnight: dark while the shop is closed, light while it is open, with a
 * mark for every call missed on that day of the week. The row beside it says the same in words.
 */
export function DayStrip({
  hours,
  marks,
  className,
}: {
  hours: DayHours;
  marks: readonly MissedMark[];
  className?: string;
}) {
  const open = opensOn(hours);
  const from = open ? minutesOf(hours.from) : DAY_MINUTES / 2;
  const to = open ? minutesOf(hours.to) : DAY_MINUTES / 2;
  return (
    <div
      aria-hidden="true"
      className={cn("relative h-8 overflow-hidden rounded-xs bg-navy-900 px-1.5", className)}
    >
      <div className="relative h-full">
        <div
          className="absolute inset-y-0 bg-blue-100 transition-[left,right] duration-150"
          style={{ left: across(from), right: across(DAY_MINUTES - to) }}
        />
        {marks.map((mark) => (
          <span
            key={mark.id}
            className={cn(
              "absolute size-2 -translate-1/2 rounded-full transition-colors duration-150",
              mark.closed ? "bg-hivis-bright" : "bg-series-open",
            )}
            style={{ left: across(mark.minute), top: LANE_TOP[mark.lane] }}
          />
        ))}
      </div>
    </div>
  );
}

/** What the marks on the strips stand for. */
export function StripKey({ className }: { className?: string }) {
  return (
    <p
      className={cn("flex flex-wrap items-center gap-x-3.5 gap-y-1 text-sm text-muted", className)}
    >
      Calls missed in the last 30 days
      <span className="flex items-center gap-3.5">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-series-open" />
          open
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-hivis" />
          closed
        </span>
      </span>
    </p>
  );
}

/** The clock times over the strips. */
export function StripScale({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("@container/scale relative h-4 px-1.5", className)}>
      <div className="relative h-full font-mono text-xs text-muted">
        {SCALE.map(({ hour, label }) => (
          <span
            key={hour}
            className={cn(
              "absolute whitespace-nowrap",
              hour === 24 && "-translate-x-full",
              // On a short strip midnight at both ends would run into its neighbours.
              hour % 24 === 0 ? "@max-xs/scale:hidden" : "-translate-x-1/2",
            )}
            style={{ left: across(hour * 60) }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
