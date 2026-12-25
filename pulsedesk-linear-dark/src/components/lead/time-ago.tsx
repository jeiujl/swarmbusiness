"use client";

import { ago, clock, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";

/** "4m ago", with the exact time behind it. Listens to the clock so its row does not have to. */
export function TimeAgo({ at, className }: { at: number; className?: string }) {
  const now = useNow();
  return (
    <time
      dateTime={new Date(at).toISOString()}
      title={`${dayLabel(at, now)}, ${clock(at)}`}
      className={className}
    >
      {ago(at, now)}
    </time>
  );
}
