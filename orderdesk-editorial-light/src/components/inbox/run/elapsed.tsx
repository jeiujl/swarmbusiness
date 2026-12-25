"use client";

import clsx from "clsx";
import { Timer } from "lucide-react";
import { useSyncExternalStore } from "react";
import { spend } from "@/lib/desk";
import { duration } from "@/lib/format";
import { useDesk } from "@/lib/store";
import { DONE, useSession } from "./session";

const everySecond = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};

function secondsNow(): number {
  const { spent, step } = useSession.getState();
  const { run } = useDesk.getState();
  return Math.round(spent + (run && step !== DONE ? spend(run).seconds : 0));
}

/** Time spent on the run so far. Pauses by itself when nothing happens for two minutes. */
export function Elapsed({ className }: { className?: string }) {
  const seconds = useSyncExternalStore(everySecond, secondsNow, () => 0);
  return (
    <p className={clsx("flex items-center gap-1.5 text-small whitespace-nowrap text-ink-2", className)}>
      <Timer aria-hidden="true" className="size-4 text-ink-3" />
      <span className="sr-only">Time spent: {duration(seconds)}</span>
      <span aria-hidden="true">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
    </p>
  );
}
