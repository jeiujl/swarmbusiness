"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Dot, toast } from "@/components/ui";
import { ROUTES } from "@/lib/routes";
import { type SimOutcome, useSim } from "@/lib/sim";
import { usePulse, verticalOfLead } from "@/lib/store";

/** Text that follows the real clock without rendering React sixty times a second. */
function RunningTime({ startedAt, totalMs }: { startedAt: number; totalMs: number }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let frame = 0;
    const tick = () => {
      const elapsed = Math.min(performance.now() - startedAt, totalMs);
      if (text.current) text.current.textContent = `${(elapsed / 1000).toFixed(1)}s`;
      if (elapsed < totalMs) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [startedAt, totalMs]);
  return <span ref={text} aria-hidden className="num text-ink" />;
}

const inSeconds = (ms: number) => `in ${(ms / 1000).toFixed(1)} seconds`;

/** Answered is when the first text went out. Booked is the whole run. */
const RESULT: Record<SimOutcome, (answeredMs: number, totalMs: number) => string> = {
  booked: (_, totalMs) => `Booked ${inSeconds(totalMs)}`,
  handoff: (answeredMs) => `Answered ${inSeconds(answeredMs)}, now needs you`,
  declined: (answeredMs) => `Answered ${inSeconds(answeredMs)}, nothing to book`,
};

/** A run that finishes while you are on another page says so, with a way to the lead. */
function useResultToast(enabled: boolean): void {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    return useSim.subscribe((sim, before) => {
      if (before.status !== "running" || sim.status !== "done" || !sim.outcome) return;
      const { leadId } = sim;
      const verticalId = leadId && verticalOfLead(leadId);
      const lead = verticalId && usePulse.getState().workspaces[verticalId].leads[leadId];
      const answeredMs = (lead && lead.firstResponseMs) || sim.totalMs;
      toast({
        title: RESULT[sim.outcome](answeredMs, sim.totalMs),
        description: lead ? lead.name : undefined,
        tone: sim.outcome === "handoff" ? "waiting" : "answered",
        action: leadId
          ? { label: "Open", onClick: () => router.push(ROUTES.contact(leadId)) }
          : undefined,
      });
    });
  }, [enabled, router]);
}

/** Runs keep going when you leave the simulator. This is the way back to one. */
export function LiveStatus() {
  /* After a switch of industry the lead still lands where the call came in: no news here. */
  const isHere =
    useSim(({ run }) => run?.scene.verticalId) === usePulse(({ verticalId }) => verticalId);
  const watching = usePathname() !== ROUTES.simulator && isHere;
  const running = useSim((state) => state.status === "running");
  const startedAt = useSim((state) => state.startedAt);
  const totalMs = useSim((state) => state.totalMs);
  const kind = useSim((state) => state.kind);
  useResultToast(watching);
  if (!watching || !running || startedAt === null) return null;
  return (
    <Link
      href={ROUTES.simulator}
      data-live
      className="flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-sm text-ink-2 hover:bg-hover hover:text-ink pointer-coarse:h-10"
    >
      <Dot tone="waiting" />
      <span className="max-xl:sr-only">
        {kind === "missed_call" ? "Answering a missed call" : "Answering a web lead"}
      </span>
      <RunningTime startedAt={startedAt} totalMs={totalMs} />
    </Link>
  );
}
